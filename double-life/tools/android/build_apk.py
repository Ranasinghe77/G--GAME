#!/usr/bin/env python3
"""Builds the installable APK without Gradle, from the same sources a Gradle build would use.

  python3 tools/android/build_apk.py [--out release/Folio-1.0.0.apk] [--version 1.0.0] [--code 1]

Needs dist/ (npm run build) and the parts from fetch-deps.py. The signing key is created once in
~/.double-life-signing and never enters the repository.
"""
import argparse, glob, os, re, secrets, shutil, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
B = os.path.join(ROOT, '.android-build')
DEPS = os.path.join(B, 'deps')
W = os.path.join(B, 'work')
CACHE = os.path.join(B, 'cache')
APP = os.path.join(ROOT, 'android', 'app', 'src', 'main')
CAP = os.path.join(ROOT, 'node_modules', '@capacitor', 'android', 'capacitor')
SDK = os.path.join(DEPS, 'android-all.jar')
AAPT2 = os.path.join(DEPS, 'aapt2')
PKG = 'app.folio.pages'
MIN, TARGET = 26, 37
KEYDIR = os.path.expanduser('~/.double-life-signing')

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=os.path.join(ROOT, 'release', 'Folio.apk'))
ap.add_argument('--version', default='1.0.0')
ap.add_argument('--code', default='1')
ap.add_argument('--debug', action='store_true', help='test build: the web view can be inspected over adb. Never goes into release/')
args = ap.parse_args()
if args.debug and os.path.abspath(args.out).startswith(os.path.join(ROOT, 'release')):
    raise SystemExit('a debug build does not belong into release/')

env = {k: v for k, v in os.environ.items() if k not in ('JAVA_TOOL_OPTIONS', '_JAVA_OPTIONS')}

def run(cmd, **kw):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env, **kw)
    if r.returncode:
        print(r.stdout[-6000:])
        raise SystemExit(f'failed: {" ".join(cmd[:4])} ...')
    return r.stdout

shutil.rmtree(W, ignore_errors=True)
for d in ('res', 'gen', 'classes', 'dex', 'assets/public'):
    os.makedirs(os.path.join(W, d))
os.makedirs(CACHE, exist_ok=True)

# 1. unpack the libraries once
libs = os.path.join(CACHE, 'libs')
if not os.path.exists(os.path.join(libs, '.done')):
    shutil.rmtree(libs, ignore_errors=True)
    os.makedirs(libs)
    for f in sorted(glob.glob(os.path.join(DEPS, 'libs', '*'))):
        name = os.path.basename(f)
        if f.endswith('.jar'):
            shutil.copy(f, os.path.join(libs, name))
            continue
        d = os.path.join(libs, name[:-4])
        with zipfile.ZipFile(f) as z:
            for n in z.namelist():
                if n.startswith('res/') or n == 'classes.jar' or n == 'AndroidManifest.xml' or n.startswith('libs/'):
                    z.extract(n, d)
    open(os.path.join(libs, '.done'), 'w').close()
jars = [j for j in glob.glob(os.path.join(libs, '**', '*.jar'), recursive=True) if os.path.getsize(j) > 400]

# 2. resources: libraries first, then Capacitor, then the app
flats, packages = [], []
def compile_res(src, name):
    out = os.path.join(CACHE if src.startswith(libs) else os.path.join(W, 'res'), name + '.zip')
    if not (src.startswith(libs) and os.path.exists(out)):
        run([AAPT2, 'compile', '--dir', src, '-o', out])
    return out
for d in sorted(glob.glob(os.path.join(libs, '*', 'res'))):
    if not any(files for _, _, files in os.walk(d)):
        continue
    flats.append(compile_res(d, os.path.basename(os.path.dirname(d))))
for m in sorted(glob.glob(os.path.join(libs, '*', 'AndroidManifest.xml'))):
    g = re.search(r'package="([^"]+)"', open(m, encoding='utf8', errors='replace').read())
    if g:
        packages.append(g.group(1))
packages.append('com.getcapacitor.android')
flats.append(compile_res(os.path.join(CAP, 'src', 'main', 'res'), 'capacitor'))
flats.append(compile_res(os.path.join(APP, 'res'), 'app'))

manifest = open(os.path.join(APP, 'AndroidManifest.xml'), encoding='utf8').read()
manifest = manifest.replace('<manifest ', f'<manifest package="{PKG}" ', 1)
# what the manifest merger would add from androidx.core
manifest = manifest.replace('<application', f'''<permission android:name="{PKG}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" android:protectionLevel="signature" />
    <uses-permission android:name="{PKG}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" />

    <application''', 1).replace('".MainActivity"', f'"{PKG}.MainActivity"')
mf = os.path.join(W, 'AndroidManifest.xml')
open(mf, 'w', encoding='utf8').write(manifest)

base = os.path.join(W, 'base.apk')
cmd = [AAPT2, 'link', '-o', base, '-I', SDK, '--manifest', mf, '--java', os.path.join(W, 'gen'), '--auto-add-overlay',
       '--min-sdk-version', str(MIN), '--target-sdk-version', str(TARGET), '--version-code', args.code, '--version-name', args.version,
       '--extra-packages', ':'.join(sorted(set(packages) - {PKG})), '--no-version-vectors']
for f in flats:
    cmd += ['-R', f]
run(cmd)

# 3. Java: Capacitor, our activity, the generated R classes
src = glob.glob(os.path.join(CAP, 'src', 'main', 'java', '**', '*.java'), recursive=True) \
    + glob.glob(os.path.join(APP, 'java', '**', '*.java'), recursive=True) \
    + glob.glob(os.path.join(W, 'gen', '**', '*.java'), recursive=True)
lst = os.path.join(W, 'sources.txt')
open(lst, 'w').write('\n'.join(f'"{s}"' for s in src))
run(['javac', '-nowarn', '-Xlint:none', '-encoding', 'UTF-8', '--release', '17', '-classpath', ':'.join([SDK] + jars), '-d', os.path.join(W, 'classes'), f'@{lst}'])
app_jar = os.path.join(W, 'app.jar')
with zipfile.ZipFile(app_jar, 'w') as z:
    for d, _, fs in os.walk(os.path.join(W, 'classes')):
        for f in fs:
            p = os.path.join(d, f)
            z.write(p, os.path.relpath(p, os.path.join(W, 'classes')))

# 4. dex. The libraries never change, so their dex is cached as intermediates
mode = ['--release', '--min-api', str(MIN), '--lib', SDK]
run(['java', '-Xmx3g', '-cp', os.path.join(DEPS, 'r8.jar'), 'com.android.tools.r8.D8', *mode, '--output', os.path.join(W, 'dex'), app_jar, *jars])

# 5. assets
shutil.copytree(os.path.join(ROOT, 'dist'), os.path.join(W, 'assets', 'public'), dirs_exist_ok=True)
for n in ('native-bridge.js', 'display-features.js'):
    shutil.copy(os.path.join(CAP, 'src', 'main', 'assets', n), os.path.join(W, 'assets', n))
config = open(os.path.join(ROOT, 'capacitor.config.json'), encoding='utf8').read()
if args.debug:
    config = config.replace('"webContentsDebuggingEnabled": false', '"webContentsDebuggingEnabled": true')
open(os.path.join(W, 'assets', 'capacitor.config.json'), 'w', encoding='utf8').write(config)
open(os.path.join(W, 'assets', 'capacitor.plugins.json'), 'w').write('[]\n')

# 6. put it together, align, sign
raw = os.path.join(W, 'unaligned.apk')
shutil.copy(base, raw)
with zipfile.ZipFile(raw, 'a') as z:
    for f in sorted(glob.glob(os.path.join(W, 'dex', '*.dex'))):
        z.write(f, os.path.basename(f), zipfile.ZIP_DEFLATED, 9)
    for d, _, fs in os.walk(os.path.join(W, 'assets')):
        for f in sorted(fs):
            p = os.path.join(d, f)
            z.write(p, os.path.relpath(p, W), zipfile.ZIP_STORED if f.endswith('.bin') else zipfile.ZIP_DEFLATED, None if f.endswith('.bin') else 9)
aligned = os.path.join(W, 'aligned.apk')
run(['zipalign', '-f', '-p', '4', raw, aligned])

ks, pw = os.path.join(KEYDIR, 'folio.keystore'), os.path.join(KEYDIR, 'password')
if not os.path.exists(ks):
    os.makedirs(KEYDIR, mode=0o700, exist_ok=True)
    open(pw, 'w').write(secrets.token_urlsafe(24))
    os.chmod(pw, 0o600)
    run(['keytool', '-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-alias', 'folio', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '14000',
         '-storepass:file', pw, '-dname', 'CN=Folio'])
os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
run(['apksigner', 'sign', '--ks', ks, '--ks-pass', f'file:{pw}', '--ks-key-alias', 'folio', '--min-sdk-version', str(MIN), '--out', args.out, aligned])
if os.path.exists(args.out + '.idsig'):
    os.remove(args.out + '.idsig')
print(run(['apksigner', 'verify', '--verbose', '--min-sdk-version', str(MIN), args.out]).split('\n')[0])
size = os.path.getsize(args.out) / 1024 / 1024
badge = run(['aapt', 'dump', 'badging', args.out])
if 'android.permission.INTERNET' in badge:
    raise SystemExit('the APK asks for the internet permission')
print('\n'.join(l for l in badge.split('\n') if re.match(r"package:|application-label:|launchable|uses-permission|sdkVersion|targetSdk", l)))
print(f'{args.out}  {size:.1f} MB')
if size > 95:
    raise SystemExit('the APK is larger than 95 MB')
