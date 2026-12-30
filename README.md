# The map editor's handbook

The website of the handbook to the map editor in the [SAdK Remake](https://github.com/S2-modders/sadk-remake), the remake of
*Die Siedler: Aufbruch der Kulturen* (*The Settlers: Rise of Cultures*), in German and English:
<https://s2-modders.github.io/sadk-handbook/>

## Changing a text

The texts are `content/de/handbook.md` and `content/en/handbook.md`, plain Markdown. A push to `main` builds and publishes the site.

* Each second-level heading is a page, each third-level heading a section on it. Both languages have the same headings in the same
  order; a section's address comes from the English one. The build stops when they differ, when a picture is missing or when a link
  leads nowhere.
* The same files are the handbook inside the game (`src/Base/core.mapeditor/assets/mapeditor/handbook/` in the game's repository):
  bring a change there as well.
* The website's own words are in `site/text.json`, its address and the game version it describes in `site.json`.

## Trying it

```bash
npm install
npm run dev
```

serves the site on <http://localhost:4173> and builds it again on every change; `npm run build` writes it to `dist/`.

## The pictures

`tools/pictures.py` holds what each picture shows as one script for the game: a run per language takes all of them, a second command
turns them into the site's files. `python3 tools/pictures.py` explains both. `tools/example/` holds the picture and
the texts that the run puts into its map's own mod.

## Rights

A project of fans, not affiliated with Ubisoft. *The Settlers*, *Die Siedler* and *Aufbruch der Kulturen* are trademarks of Ubisoft
Entertainment. The pictures of the game (`content/pictures/`) and the art in `site/art/` belong to their owners and are shown here
only to explain the editor; no licence to them is given. The fonts Instrument Serif and Alegreya Sans are under the SIL Open Font
License (`site/fonts/`).
