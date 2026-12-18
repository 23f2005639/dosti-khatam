#!/usr/bin/env python3
"""Pack src/ into one index.html. Sandboxed browsers (Flatpak, Snap) can only see the single file you open."""
import base64, hashlib, json, pathlib, re
here = pathlib.Path(__file__).parent
src = here / 'src'
MIME = {'.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary'}
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
uri = lambda m: f'data:{MIME[(src / m).suffix]};base64,{b64(src / m)}'

html = (src / 'index.html').read_text()
css = re.sub(r'url\((.+?)\)', lambda m: f'url({uri(m[1])})', (src / 'style.css').read_text())
files = {str(p.relative_to(src)): [MIME[p.suffix], b64(p)] for d in ('img', 'audio', 'models') for p in sorted((src / 'assets' / d).iterdir())}
unpack = f'''window.FILES = {json.dumps(files)};
for (const k in FILES) {{ const [type, data] = FILES[k]; FILES[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], {{ type }})); }}'''

def script(m):
    code = (src / m[1]).read_text()
    assert '</script' not in code, m[1]
    return f'<script>\n{code}</script>'
html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>\n{css}</style>')
html = html.replace('href="assets/img/auto.svg"', f'href="{uri("assets/img/auto.svg")}"')
html = re.sub(r'<script src="(.+?)"></script>', script, html)
version = hashlib.sha256(html.encode()).hexdigest()[:8]  # online rooms refuse a friend with a different build
html = html.replace('<script>', f'<script>window.BUILD = "{version}";\n{unpack}</script>\n<script>', 1)
left = re.findall(r'(?:src|href)="(?!data:|https:)[^"]+"', html.split('<script>')[0])
assert not left, left
(here / 'index.html.tmp').write_text(html)
(here / 'index.html.tmp').replace(here / 'index.html')  # in one step: the server never reads a half-written page
print(f'index.html {len(html) / 1e6:.1f} MB, {len(files)} files packed')
