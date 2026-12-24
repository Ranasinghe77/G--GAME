"""Camera and lights, shared by heads, bodies and masks so that all layers fit together."""
from render import *
FRAME = dict(cx=0., y0=2.55, h=6.0, aspect=.8)

def camera(s, h):
    s.render.resolution_y = h; s.render.resolution_x = round(h * FRAME['aspect'])
    c = s.camera; c.data.type = 'PERSP'; c.data.sensor_fit = 'VERTICAL'; d = 17.; c.data.angle_y = 2 * np.arctan(FRAME['h'] / 2 / d)
    c.location = (FRAME['cx'], -d, FRAME['y0'] + FRAME['h'] / 2); c.rotation_euler = (np.pi / 2, 0, 0)

def lights():
    t = (0, 0, 6.2)
    light('key', 'key', (-6.5, -7.5, 11.5), t, 1.7, 900)
    light('rimR', 'rim', (6.5, 6.0, 9.0), t, 2.4, 1100)
    light('rimL', 'rim', (-7.0, 6.5, 8.0), t, 1.6, 420)
    light('fill', 'fill', (5.5, -9.0, 5.0), t, 7., 420)
    light('fill2', 'fill', (0, -9.0, 1.0), t, 5., 90)
