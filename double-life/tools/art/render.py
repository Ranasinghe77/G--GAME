"""Blender side: builds a figure, lights it, writes light and region passes. blender -b --factory-startup -P render.py -- jobs.json"""
import bpy, json, os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import human as H, cast as C

AOV = ('idA', 'idB', 'idC', 'tex', 'nor')
bl = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).astype(np.float32)

def setup(w, h, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.adaptive_min_samples = 8
    c.max_bounces = 2; c.diffuse_bounces = 1; c.glossy_bounces = 1; c.transparent_max_bounces = 24; c.caustics_reflective = c.caustics_refractive = False
    c.use_denoising = False
    s.render.film_transparent = True; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    s.render.use_persistent_data = True; s.view_settings.view_transform = 'Raw'
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    vl = s.view_layers[0]; vl.use_pass_normal = True; vl.use_pass_z = True
    for a in AOV: vl.aovs.add().name = a
    for g in ('key', 'rim', 'fill'): vl.lightgroups.add(name=g)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    return s

def light(name, group, loc, target, size, energy, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, 'AREA'); d.size = size; d.energy = energy; d.color = color
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o)
    from mathutils import Vector
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = group
    return o

def mesh(name, v, f, mat, uv=None, fuv=None, attrs=None, subsurf=0, smooth=True):
    m = bpy.data.meshes.new(name); f = np.asarray(f)
    tri = f[:, 2] == f[:, 3] if f.shape[1] == 4 else np.zeros(len(f), bool)
    n = np.where(tri, 3, f.shape[1]); loops = np.concatenate([[0], np.cumsum(n)]).astype(np.int32)
    keep = np.ones(f.shape, bool); keep[tri, 3:] = False
    m.vertices.add(len(v)); m.vertices.foreach_set('co', bl(v).ravel())
    m.loops.add(int(loops[-1])); m.loops.foreach_set('vertex_index', f[keep].astype(np.int32))
    m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', loops[:-1]); m.polygons.foreach_set('loop_total', n.astype(np.int32))
    m.polygons.foreach_set('use_smooth', np.full(len(f), smooth))
    if uv is not None: m.uv_layers.new(name='uv').data.foreach_set('uv', uv[np.asarray(fuv)[keep]].astype(np.float32).ravel())
    for k, a in (attrs or {}).items():
        m.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(a, np.float32))
    m.update(calc_edges=True); m.validate()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); m.materials.append(mat)
    if subsurf:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = 0; s.render_levels = subsurf
    return o

def move(o, v): o.data.vertices.foreach_set('co', bl(v).ravel()); o.data.update()

def material(name, ids, gloss=(.5, .3), base=.7, alpha=None, tex=None, coat=0., holdout=False, bump=None):
    """ids = {'idA': (r, g, b)} region colours. tex(nt) returns sockets for the 'tex' output"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if holdout:
        nt.links.new(nt.nodes.new('ShaderNodeHoldout').outputs[0], out.inputs[0]); return m
    p = nt.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (base, base, base, 1)
    p.inputs['Roughness'].default_value = gloss[0]
    p.inputs['Specular IOR Level'].default_value = gloss[1]
    if coat: p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .06
    sh = p.outputs[0]; al = None
    if alpha:
        al = alpha(nt); mix = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        nt.links.new(al, mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(sh, mix.inputs[2]); sh = mix.outputs[0]
    nt.links.new(sh, out.inputs[0])
    for k in AOV:
        n = nt.nodes.new('ShaderNodeOutputAOV'); setattr(n, 'aov_name' if hasattr(n, 'aov_name') else 'name', k)
        if k == 'nor':  # facing, moved into 0..1
            g = nt.nodes.new('ShaderNodeNewGeometry'); q = nt.nodes.new('ShaderNodeVectorMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = q.inputs[2].default_value = (.5, .5, .5); nt.links.new(g.outputs['Normal'], q.inputs[0]); x = q.outputs[0]
        elif k == 'tex' and tex: x = tex(nt, p)
        else: x = ids.get(k, (0, 0, 0)); x = x(nt) if callable(x) else x
        if al is None:
            if isinstance(x, tuple): n.inputs[0].default_value = (*x, 1)
            else: nt.links.new(x, n.inputs[0])
        else:  # what is see-through leaves no mark in the region passes
            c = nt.nodes.new('ShaderNodeMixRGB'); c.inputs[1].default_value = (0, 0, 0, 1); nt.links.new(al, c.inputs[0]); nt.links.new(c.outputs[0], n.inputs[0])
            if isinstance(x, tuple): c.inputs[2].default_value = (*x, 1)
            else: nt.links.new(x, c.inputs[2])
    return m

def image(path):
    i = bpy.data.images.load(path, check_existing=True); i.colorspace_settings.name = 'Non-Color'; return i
def img_node(nt, path):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = image(path); n.interpolation = 'Cubic'; return n
def attr(nt, name):
    n = nt.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n.outputs['Fac']
def combine(nt, r=None, g=None, b=None):
    n = nt.nodes.new('ShaderNodeCombineColor')
    for s, k in ((r, 0), (g, 1), (b, 2)):
        if s is None: continue
        if isinstance(s, (int, float)): n.inputs[k].default_value = s
        else: nt.links.new(s, n.inputs[k])
    return n.outputs[0]
def math(nt, op, a, b=0.):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    for s, k in ((a, 0), (b, 1)):
        if isinstance(s, (int, float)): n.inputs[k].default_value = s
        else: nt.links.new(s, n.inputs[k])
    return n.outputs[0]

def outputs(s, folder):
    """every pass goes to its own small EXR file"""
    s.use_nodes = True; nt = s.node_tree; nt.nodes.clear()
    rl = nt.nodes.new('CompositorNodeRLayers'); fo = nt.nodes.new('CompositorNodeOutputFile')
    fo.base_path = folder; fo.format.file_format = 'OPEN_EXR'; fo.format.color_mode = 'RGBA'; fo.format.color_depth = '16'; fo.format.exr_codec = 'ZIP'
    fo.file_slots.clear()
    for name, sock in [('rgba', 'Image'), ('key', 'Combined_key'), ('rim', 'Combined_rim'), ('fill', 'Combined_fill')] + [(a, a) for a in AOV]:
        fo.file_slots.new(name); nt.links.new(rl.outputs[sock], fo.inputs[name])
    return fo

def shoot(s, fo, name):
    for sl in fo.file_slots: sl.path = f'{name}.{sl.path.split(".")[-1].rstrip("#")}#'
    s.frame_set(1); t = time.time(); bpy.ops.render.render(); print('SHOT', name, round(time.time() - t, 1), flush=True)
