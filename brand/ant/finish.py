"""Last step: the first drawing of every clip, the strip of the walking ant and the sheet that follows the cursor.

python finish.py <folder with the renders of ant.py> <folder with the .webp files>
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageFilter

renders, ants = Path(sys.argv[1]), Path(sys.argv[2])
here = Path(__file__).parent
(ants / 'still').mkdir(exist_ok=True)
for clip in ants.glob('*-*.webp'):
    Image.open(clip).convert('RGBA').save(ants / 'still' / clip.name, quality=72, method=6)


def frames(path):
    image = Image.open(path)
    for i in range(image.n_frames):
        image.seek(i)
        yield image.convert('RGBA')


# Seen from above they are tiny on the screen, so shading only makes them dirty: a solid silhouette, thick legs.
march = sorted((renders / 'march-mascot').glob('*-flat.png'))
strip = Image.new('RGBA', (96 * len(march), 96))
for i, path in enumerate(march):
    shape = Image.open(path).convert('RGBA').getchannel('A').filter(ImageFilter.MaxFilter(7))
    # a little narrower than the model: a long body reads as an ant, a wide one as a spider
    narrow = Image.new('L', (96, 96), 0)
    narrow.paste(shape.resize((78, 96), Image.LANCZOS), (9, 0))
    shape = narrow
    ant = Image.new('RGBA', (96, 96), '#26262e')
    ant.putalpha(shape)
    strip.paste(ant, (i * 96, 0))
strip.save(ants / 'march.webp', lossless=True, method=6)
(ants / 'mascot-march.webp').unlink(missing_ok=True)

look = renders / 'look-mascot'
if look.exists():
    subprocess.run([sys.executable, here / 'pencil.py', look, renders / 'look.webp', '400', '1', 'all'], check=True)
    poses = list(frames(renders / 'look.webp'))
    sheet = Image.new('RGBA', (400 * 5, 400 * 3))
    for i, pose in enumerate(poses):
        sheet.paste(pose, (i % 5 * 400, i // 5 * 400))
    sheet.save(ants / 'look.webp', quality=66, alpha_quality=75, method=6)
print('finished', sum(f.stat().st_size for f in ants.rglob('*.webp')) // 1024, 'KB')
