# Craft data

`craft-data.json` is built by `npm run data` (see `src/data/build.ts`). It is **not** covered by the MIT license of the code.

- Mod weights, the mods guaranteed by essences, alloys and liquids, the base of each Unique, the permanent bonuses of the campaign the numbers of the troops in Conquerors and the rooms of Atziri's Temple come from [PoE2DB](https://poe2db.tw/us/), whose content is available under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Changes made: pages were read by a script, matched with the game data below and turned into one JSON file.
- The steps of the campaign guide are written by hand in `src/data/guide-text.ts`. The order of the areas follows [Exile UI](https://github.com/Lailloken/Exile-UI) (MIT, Copyright (c) 2022 Lailloken), and some hints come from the [PoE2 leveling guide](https://github.com/domistae/poe2-leveling) (MIT, Copyright (c) 2026 domistae).
- Everything else comes from the game data published by [RePoE-fork](https://github.com/repoe-fork/poe2). Game content belongs to Grinding Gear Games.

`game-turkish.json` is built by `node scripts/game-turkish.mjs`: the Turkish words of the game next to the English ones, taken from the Turkish and English pages of PoE2DB (as above) and from [mrw-overlay-poe2](https://github.com/kadircelebi/mrw-overlay-poe2) (MIT, Copyright (c) 2026 kadircelebi).

`troop-looks.json` is built by `npm run troops`: how each troop of Conquerors looks at a size of 28 by 16 and 28 by 28 pixels, made from the portraits on PoE2DB, and its Turkish name. The app compares them with what stands on the screen to tell the troops apart and never shows them. The portraits belong to Grinding Gear Games.

`temple-icons.json` is built by `npm run temple`: the icons of the rooms in Atziri's Temple, 59 pixels wide, unchanged from PoE2DB. The app shows them on its Temple page, and compares them with what stands on the screen to tell the rooms and cards apart when the Temple key is pressed. They belong to Grinding Gear Games.

Each file as a whole is therefore shared under **CC BY-NC-SA 3.0**: keep this notice, don't use them commercially, and share changed versions under the same license. The same goes for the copies on the `data` branch.
