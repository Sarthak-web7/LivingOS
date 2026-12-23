# Builds the boss fight's art: renders every fighter's frames in Blender, packs them into one WebP
# sheet each, and writes the frame table the game reads. Needs Blender and Python with Pillow.
#   python scripts/boss-art/build.py [--blender path] [--frames folder] [--pack-only] [fighter ...]
import argparse
import glob
import json
import os
import subprocess
import tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))
ART = os.path.join(APP, 'public', 'boss')
TABLE = os.path.join(APP, 'src', 'boss', 'sheets.js')
PARTS = dict(duelist=1, ram=2, stag=2, twinhorn=3)  # renders split across this many Blenders
WIDTH = 4096
PAD = 2


def blender():
    found = sorted(glob.glob(r'C:\Program Files\Blender Foundation\Blender *\blender.exe'))
    return found[-1] if found else 'blender'


def render(exe, who, out):
    runs = []
    for who, n in ((w, PARTS[w]) for w in who):
        os.makedirs(os.path.join(out, who), exist_ok=True)
        for old in glob.glob(os.path.join(out, who, '*.png')):
            os.remove(old)
        for i in range(n):
            cmd = [exe, '-b', '--factory-startup', '--python-exit-code', '1', '--python', os.path.join(HERE, 'fighters.py'), '--', who, os.path.join(out, who), '--part', f'{i}/{n}']
            runs.append((who, subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')))
    for who, run in runs:
        log = run.communicate()[0]
        if run.returncode:
            raise SystemExit(f'{who} failed:\n{log[-3000:]}')


def pack(who, frames):
    """One sheet of the cropped frames. Each is [x, y, w, h, left, top], left and top in world units from its feet."""
    info = json.load(open(os.path.join(frames, who, 'clips.json')))
    v = info['view']
    k, ground = v['scale'], round((v['height'] - v['ground']) * v['scale'])
    crops = []
    for clip, c in info['clips'].items():
        for i in range(c['n']):
            im = Image.open(os.path.join(frames, who, f'{clip}-{i:02d}.png')).convert('RGBA')
            im.paste((0, 0, 0, 0), (0, ground + round(1.5 * k), im.width, im.height))  # nothing below the floor
            box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
            edge = box[0] == 0 or box[1] == 0 or box[2] == im.width
            if edge:
                print(f'  {who} {clip}-{i:02d} touches the edge of its frame')
            crops.append((clip, i, im.crop(box), round((box[0] - im.width / 2) / k, 2), round((box[1] - ground) / k, 2)))
    x = y = row = 0
    spots = {}
    for clip, i, im, left, top in sorted(crops, key=lambda c: -c[2].height):
        if x + im.width > WIDTH:
            x, y, row = 0, y + row + PAD, 0
        spots[clip, i] = (x, y, im, left, top)
        x += im.width + PAD
        row = max(row, im.height)
    sheet = Image.new('RGBA', (WIDTH if y else x, y + row))
    for sx, sy, im, *_ in spots.values():
        sheet.paste(im, (sx, sy))
    os.makedirs(ART, exist_ok=True)
    sheet.save(os.path.join(ART, f'{who}.webp'), quality=84, alpha_quality=90, method=6)
    if who != 'duelist':
        Image.open(os.path.join(frames, who, 'bust.png')).convert('RGBA').save(os.path.join(ART, f'{who}-bust.webp'), quality=86, method=6)
    print(f'{who}: {len(crops)} frames, {sheet.width} x {sheet.height}, {os.path.getsize(os.path.join(ART, who + ".webp")) // 1024} KB')
    clips = {clip: dict(loop=c['loop'], frames=[[*spots[clip, i][:2], spots[clip, i][2].width, spots[clip, i][2].height, *spots[clip, i][3:]] for i in range(c['n'])]) for clip, c in info['clips'].items()}
    return dict(src=f'/boss/{who}.webp', scale=k, clips=clips)


def write(table):
    lines = ['// Written by scripts/boss-art/build.py; do not edit by hand.', '// Each frame is [x, y, w, h, left, top]: its box on the sheet in pixels, then where its top-left',
             "// corner sits from the fighter's feet, in world units. scale: sheet pixels to a world unit.", 'export const SHEETS = {']
    for who, s in table.items():
        lines += [f'  {who}: {{', f"    src: '{s['src']}',", f"    scale: {s['scale']},", '    clips: {']
        for clip, c in s['clips'].items():
            lines.append(f"      {clip}: {{ loop: {str(c['loop']).lower()}, frames: {json.dumps(c['frames'], separators=(', ', ': '))} }},")
        lines += ['    },', '  },']
    open(TABLE, 'w', encoding='utf8', newline='\n').write('\n'.join(lines + ['}', '']))


def main():
    a = argparse.ArgumentParser()
    a.add_argument('fighters', nargs='*', default=[])
    a.add_argument('--blender', default=blender())
    a.add_argument('--frames', default=os.path.join(tempfile.gettempdir(), 'livingos-boss-frames'))
    a.add_argument('--pack-only', action='store_true')
    o = a.parse_args()
    if not o.pack_only:
        render(o.blender, o.fighters or list(PARTS), o.frames)
    write({who: pack(who, o.frames) for who in PARTS})


main()
