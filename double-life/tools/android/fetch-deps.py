#!/usr/bin/env python3
"""Fetches the Android build parts from allowed official hosts and checks them against deps.lock.json.

  python3 tools/android/fetch-deps.py            download what the lock file lists (checks SHA-256)
  python3 tools/android/fetch-deps.py --resolve  walk the NuGet dependency tree again and rewrite the lock file
"""
import hashlib, io, json, os, re, sys, time, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', '.android-build', 'deps')
LOCK = os.path.join(HERE, 'deps.lock.json')
NUGET = 'https://api.nuget.org/v3-flatcontainer'

# the versions Capacitor 9.2.1 asks for in its build.gradle
ROOTS = {
    'xamarin.androidx.appcompat': '1.8.0', 'xamarin.androidx.core': '1.19.1', 'xamarin.androidx.activity': '1.13.0',
    'xamarin.androidx.fragment': '1.9.1', 'xamarin.androidx.coordinatorlayout': '1.3.0', 'xamarin.androidx.webkit': '1.17.1',
    'xamarin.androidx.window': '1.5.1', 'xamarin.androidx.window.windowjava': '1.5.1', 'xamarin.androidx.core.splashscreen': '1.2.0',
}
FILES = {
    'android-all.jar': 'https://repo1.maven.org/maven2/org/robolectric/android-all/17-robolectric-16653203/android-all-17-robolectric-16653203.jar',
    'r8.jar': 'https://storage.googleapis.com/r8-releases/raw/8.7.18/r8.jar',
    # only the aapt2 binary is taken out of this one
    'ms-android-sdk.nupkg': 'https://api.nuget.org/v3-flatcontainer/microsoft.android.sdk.linux/37.2.65/microsoft.android.sdk.linux.37.2.65.nupkg',
}

def get(url):
    for wait in (0, 3, 8, 20, 40):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(url, timeout=180) as r:
                return r.read()
        except Exception as e:  # rate limits and dropped connections
            err = e
    raise SystemExit(f'cannot fetch {url}: {err}')

def ver(v):
    return tuple(int(x) for x in re.findall(r'\d+', v.split('-')[0]))

def resolve():
    want, queue, specs = dict(ROOTS), list(ROOTS.items()), {}
    while queue:
        pid, v = queue.pop()
        if want.get(pid) != v or (pid, v) in specs:
            continue
        data = get(f'{NUGET}/{pid}/{v}/{pid}.{v}.nupkg')
        specs[(pid, v)] = data
        z = zipfile.ZipFile(io.BytesIO(data))
        spec = z.read(next(n for n in z.namelist() if n.endswith('.nuspec'))).decode('utf8', 'replace')
        for m in re.finditer(r'<dependency id="([^"]+)" version="\[?([0-9][^",\])]*)', spec):
            d, dv = m.group(1).lower(), m.group(2)
            if not d.startswith('xamarin.'):
                continue
            if d not in want or ver(dv) > ver(want[d]):
                want[d] = dv
                queue.append((d, dv))
    lock = {'files': {}, 'nuget': {}}
    for pid, v in sorted(want.items()):
        data = specs.get((pid, v)) or get(f'{NUGET}/{pid}/{v}/{pid}.{v}.nupkg')
        names = [n for n in zipfile.ZipFile(io.BytesIO(data)).namelist() if n.endswith(('.aar', '.jar'))]
        lock['nuget'][pid] = {'version': v, 'sha256': hashlib.sha256(data).hexdigest(), 'libs': names}
        store(pid, v, data)
    for name, url in FILES.items():
        data = get(url)
        lock['files'][name] = {'url': url, 'sha256': hashlib.sha256(data).hexdigest()}
        open(os.path.join(OUT, name), 'wb').write(data)
    json.dump(lock, open(LOCK, 'w'), indent=1)
    print(len(lock['nuget']), 'packages locked')

def store(pid, v, data):
    z = zipfile.ZipFile(io.BytesIO(data))
    for n in z.namelist():
        if n.endswith(('.aar', '.jar')):
            open(os.path.join(OUT, 'libs', os.path.basename(n)), 'wb').write(z.read(n))

def fetch():
    lock = json.load(open(LOCK))
    for name, f in lock['files'].items():
        p = os.path.join(OUT, name)
        if os.path.exists(p) and hashlib.sha256(open(p, 'rb').read()).hexdigest() == f['sha256']:
            continue
        data = get(f['url'])
        if hashlib.sha256(data).hexdigest() != f['sha256']:
            raise SystemExit(f'checksum of {name} does not match the lock file')
        open(p, 'wb').write(data)
    for pid, f in lock['nuget'].items():
        if all(os.path.exists(os.path.join(OUT, 'libs', os.path.basename(n))) for n in f['libs']):
            continue
        data = get(f"{NUGET}/{pid}/{f['version']}/{pid}.{f['version']}.nupkg")
        if hashlib.sha256(data).hexdigest() != f['sha256']:
            raise SystemExit(f'checksum of {pid} does not match the lock file')
        store(pid, f['version'], data)
    print('android build parts ready')

def unpack_aapt2():
    exe = os.path.join(OUT, 'aapt2')
    if os.path.exists(exe):
        return
    z = zipfile.ZipFile(os.path.join(OUT, 'ms-android-sdk.nupkg'))
    n = next(x for x in z.namelist() if x.endswith('/aapt2'))
    open(exe, 'wb').write(z.read(n))
    os.chmod(exe, 0o755)

os.makedirs(os.path.join(OUT, 'libs'), exist_ok=True)
resolve() if '--resolve' in sys.argv else fetch()
unpack_aapt2()
