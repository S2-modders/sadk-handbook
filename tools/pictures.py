#!/usr/bin/env python3
r"""The handbook's pictures: one run of the game per language takes all of them.

  tools/pictures.py flow <folder> <example>        the --script file of the run: the game saves its pictures into <folder> and takes
                                                   the files of its map's own mod from <example> (tools/example/, both ending in a / or \)
  tools/pictures.py take <language> <folder>       the PNGs of <folder> into content/pictures/<language>/ (1600 and 800 wide)

The run: a build of S2-modders/sadk-remake at 1600x900 with an empty user folder of its own (it saves a map there), for example
  godot --path src/Sadk.Game --resolution 1600x900 -- --install=<the original game> --no-border-scroll --language=de --script=flow.txt --quit
"""
import pathlib
import sys

M = 'core.mapeditor'
LAKE, HARBOUR = 'MP_4P_luscious_green', 'MP_2P_thick_grove'

# the chapters on the first page: the picture each is shown by and the part of it (left, top and width; 16:10)
THUMBS = {
    'getting-started': ('screen', 0, 0, 760), 'first-map': ('mode-add', 520, 330, 640), 'menus': ('statistics', 270, 10, 860),
    'modes': ('mode-brushes', 0, 30, 800), 'dialogs': ('environment', 480, 0, 700), 'overlays': ('overlay-buildingspots', 480, 180, 640),
    'check-map': ('check', 330, 90, 680), 'saving': ('format', 500, 150, 620), 'keys': ('keys', 340, 70, 620),
    'tips': ('mode-harbours', 560, 200, 640),
}


def flow(folder, example):
    lines, now = [], [3.0]

    def do(step, after=0.0):
        now[0] += after
        lines.append(f'{now[0]:g} {step}')

    def shot(name, after=2.0):
        do(f'shot {folder}{name}.png', after)
        now[0] += 0.4

    def open_map(name, player=1, view='distance=150'):
        do(f'{M}.open?map={name}&{view}', 1)
        now[0] += 13
        if player:
            do(f'{M}.moveto?player={player}')
        now[0] += 1

    def mode(name, *steps, after=2.0):
        do(f'{M}.mode?id={M}.{name}', .3)
        for step in steps:
            do(step, .5)
        shot(f'mode-{name}', after)

    def dialog(picture, name, *steps, after=2.0):
        do(f'{M}.dialog?id={M}.{name}', .3)
        for step in steps:
            do(step, .8)
        shot(picture, after)
        do(f'{M}.dialog.close?id={M}.{name}')

    def choose(section, entry):
        return f'{M}.objects.choose?section={M}.objects.{section}&entry={entry}'

    open_map(LAKE)
    # the modes, each with something chosen and the pointer over the land
    mode('add', choose('buildings', 'castle'), 'move 860 700')
    do(choose('deposits', 'tree_02'))
    do('move 720 640', .5)
    shot('screen')
    mode('remove', 'move 640 300')
    mode('heights', 'move 640 640')
    mode('cliffs', 'move 640 640')
    do('click 120 120', .3)
    mode('brushes', f'{M}.brushes.choose?id={M}.forest_mixed', 'move 640 640')
    dialog('brush-editor', 'brusheditor')
    do('click 48 120', .3)
    mode('copy', 'move 780 320', 'click 780 320', 'move 660 700')
    mode('fill', choose('textures', 'pattern_meadow'), 'move 640 640')
    mode('select', 'drag 420 170 860 560 left 12')
    do('key Escape', .2)
    mode('starts', 'move 800 440', 'click 800 440', 'move 700 660')
    mode('rotate', 'move 800 440', 'click 800 440', 'move 640 640')
    mode('mirror', 'move 640 640')
    do(f'{M}.mode?id={M}.heights')
    # the looks
    do(f'{M}.look?look=plain')
    shot('look-plain', 3)
    do(f'{M}.look?look=game')
    do(f'{M}.toolbar?place=before', 1)
    shot('toolbar-upright', 3)
    do(f'{M}.toolbar?place=horizontal')
    # the overlays
    do(f'{M}.overlay?id={M}.overlay.buildingspots', 1)
    shot('overlay-buildingspots', 4)
    do(f'{M}.overlay?id={M}.overlay.buildingspots')
    do(f'{M}.overlay?id={M}.overlay.resources')
    shot('overlay-resources', 3)
    do(f'{M}.overlay?id={M}.overlay.resources')
    do(f'{M}.overlay?id={M}.overlay.deposits')
    shot('overlay-deposits', 3)
    do(f'{M}.overlay?id={M}.overlay.deposits')
    do(f'{M}.overlay?id={M}.overlay.logicalgrid')
    shot('overlay-starts', 3)
    do(f'{M}.overlay?id={M}.overlay.logicalgrid')
    # the dialogs
    for picture, name in [('environment', 'environment'), ('water', 'water'), ('tribes', 'tribes'), ('resize', 'resize'),
                          ('generate-settings', 'generate.settings'), ('generate-map', 'generate.map'), ('heightmap', 'heightmap'),
                          ('format', 'format')]:
        dialog(picture, name, after=2.5)
    for picture, preset in [('logic', 'logic.preset.dng.removetreesandstones'), ('swap', 'swap.preset.thaw')]:
        dialog(picture, picture, f'{M}.dialog.preset?id={M}.{picture}&preset={M}.{preset}', f'{M}.dialog.collect?id={M}.{picture}', after=2.5)
    do(f'{M}.format.set?format=remake')
    for picture, name in [('mods', 'mods'), ('texture', 'content.texture')]:
        dialog(picture, name, after=2.5)
    # the map's own mod: a saved map with a script, definitions, a picture and texts
    do(f'{M}.saveas?name=Steinbruch', 1)
    do(f'{M}.scripts.new?name=Start', 3)
    do(f'{M}.scripts.new?name=sacrifices.xml', 1)
    do(f'{M}.scripts.add?file={example}blast.png', 1)
    do(f'{M}.scripts.add?file={example}thismap.txt', 1)
    dialog('scripts', 'scripts', after=8)
    # windows that only opening a map closes
    open_map(LAKE)
    do('drag 620 620 720 640 right 60')  # land under some trees lowered below the water: what Check map finds
    do('drag 1000 470 900 560 right 60', 4)
    do(f'{M}.check', 4)
    shot('check', 3)
    open_map(LAKE)
    do(f'{M}.statistics')
    shot('statistics', 4)
    open_map(LAKE, view='distance=150&overlay=data.resources,data.animals,data.ranges')
    do(f'{M}.mapdata')
    shot('map-data', 4)
    for picture, step, after in [('keys', 'help.keys', 3), ('new-map', 'new', 3), ('test-play-setup', 'testplay.setup', 10)]:
        open_map(LAKE)
        do('move 700 700')
        do(f'{M}.{step}')
        shot(picture, after)
    open_map(HARBOUR, player=None, view='distance=140&x=-14&z=-44')
    mode('harbours', 'move 1100 560', after=3)
    mode('routes', 'move 1100 560', after=3)
    do('quit', 1)
    return '\n'.join(lines) + '\n'


def take(language, folder):
    from PIL import Image
    out = pathlib.Path(__file__).parent.parent / 'content/pictures' / language
    out.mkdir(parents=True, exist_ok=True)
    pictures = sorted(pathlib.Path(folder).glob('*.png'))
    for file in pictures:
        picture = Image.open(file).convert('RGB')
        picture.save(out / f'{file.stem}.webp', quality=82, method=6)
        picture.resize((800, round(800 * picture.height / picture.width)), Image.LANCZOS).save(out / f'{file.stem}-800.webp', quality=78, method=6)
    for chapter, (name, x, y, width) in THUMBS.items():
        if (file := pathlib.Path(folder) / f'{name}.png').exists():
            part = Image.open(file).convert('RGB').crop((x, y, x + width, y + width * 10 // 16))
            part.resize((480, 300), Image.LANCZOS).save(out / f'chapter-{chapter}.webp', quality=82, method=6)
    size = sum(f.stat().st_size for f in out.glob('*.webp'))
    print(f'{language}: {len(pictures)} pictures, {size / 1e6:.1f} MB')


if __name__ == '__main__' and len(sys.argv) == 4 and sys.argv[1] == 'flow':
    print(flow(sys.argv[2], sys.argv[3]), end='')
elif __name__ == '__main__' and len(sys.argv) == 4 and sys.argv[1] == 'take':
    take(sys.argv[2], sys.argv[3])
elif __name__ == '__main__':
    sys.exit(__doc__)
