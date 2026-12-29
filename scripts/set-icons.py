"""Set the iOS AppIcon sizes from resources/icon-1024.png using macOS sips."""
import json
import os
import subprocess

BASE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'resources', 'icon-1024.png')
DIR = 'ios/App/App/Assets.xcassets/AppIcon.appiconset'

if not os.path.exists(BASE):
    raise SystemExit('missing ' + BASE)

with open(os.path.join(DIR, 'Contents.json')) as f:
    contents = json.load(f)

count = 0
for img in contents.get('images', []):
    fn = img.get('filename')
    if not fn:
        continue
    size_field = img.get('size', '1024x1024')
    size = float(size_field.split('x')[0])
    scale_field = img.get('scale', '1x')
    scale = int(str(scale_field).rstrip('x'))
    px = int(round(size * scale))
    out = os.path.join(DIR, fn)
    subprocess.run(['sips', '-z', str(px), str(px), BASE, '--out', out],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    count += 1

print('app icon sizes written:', count)
