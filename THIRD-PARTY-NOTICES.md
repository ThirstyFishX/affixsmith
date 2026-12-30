# Third-party notices

The code of Affixsmith is under the [MIT License](LICENSE). It stands on the work of others, listed here.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games. Item names, item texts and item art belong to them.

## Data

| Source | What we use | When | Terms |
|---|---|---|---|
| [PoE2DB](https://poe2db.tw/us/) | mod weights, guaranteed mods, Runeshape combinations, the base of each Unique, permanent bonuses and bosses of the campaign areas, numbers and Turkish names of the troops in Conquerors, very small versions of their portraits that the app only uses to recognize them, names, numbers and connections of the rooms in Atziri's Temple, and the small icons of those rooms | built into the data file by this repository, once a day at most; the app itself never visits the site | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/), see [data/README.md](data/README.md) |
| [RePoE-fork](https://github.com/repoe-fork/poe2) | game data (mods, bases, currency texts, campaign areas) and item pictures | data: like above. Pictures: loaded by the app when an item is shown, or all at once when you pick a key for stash prices, and kept on your disk. Not shipped with the app | game content belongs to Grinding Gear Games |
| [Path of Exile developer API](https://www.pathofexile.com/developer/docs) | hourly Currency Exchange summary | loaded by the app while it runs | Grinding Gear Games |
| [poe2scout](https://github.com/poe2scout/poe2scout) | lowest listed price and daily price history of uniques and other items | loaded by the app while it runs, from its public API | code under MIT |
| [Path of Exile trade site](https://www.pathofexile.com/trade2) | listings for a search you start yourself | only when you check a price | Grinding Gear Games |

## Code and methods from other projects

- [Path of Building](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) (MIT, Copyright (c) 2016 David Gowor): how the number of a trade stat is calculated (`src/data/trade-hash.ts`) and the extra stat name of Time-Lost jewels (`src/data/build.ts`).
- [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) (MIT, Copyright (c) 2020 Alexander Drozdov): the list of stat numbers that can be searched on the trade site and the kinds each one has there (`src/data/trade-kinds.ts`), the filters for runes, implicits, enchants and granted skills (`src/data/trade-lines.ts`), and which filter belongs to which item class when several share the same words (in `src/core/market.ts`).
- [Sidekick](https://github.com/Sidekick-Poe/Sidekick) (MIT, Copyright (c) 2020 Dominique Alexandre): the list of filters on the trade site that come with a choice, like the one for each Legacy of a Mageblood (`src/data/trade-choices.ts`), and the numbers of the totals over a whole item (`src/core/totals.ts`).
- [poe2-synergy-finder](https://github.com/fabioyagui/poe2-synergy-finder) (MIT, Copyright (c) 2026 fabioyagui): the trade site's list of filters after patch 1.0.1, used to bring the three files above up to date (`src/data/trade-choices.ts`, `src/data/trade-lines.ts` and `src/data/trade-kinds.ts`).
- [portlek](https://github.com/portlek) (MIT, Copyright (c) 2026 portlek): finding the reward rows of the Runeshape list by color (`src/core/plates.ts`) and matching their names (`src/core/rewards.ts`); finding the cells of a stash tab, recognizing the items in them and reading their stack sizes, with the shapes of the digits (`src/core/stash/`, except for `number.ts`, `shape.ts` and `scan.ts`).
- [Exile UI](https://github.com/Lailloken/Exile-UI) (MIT, Copyright (c) 2022 Lailloken): the order of the areas in the campaign guide and what is done in each of them (`src/data/guide-text.ts`). The words are our own.
- [PoE2 leveling guide](https://github.com/domistae/poe2-leveling) (MIT, Copyright (c) 2026 domistae): hints for finding the way in acts 1 to 4 of the campaign guide (the same file).
- [mrw-overlay-poe2](https://github.com/kadircelebi/mrw-overlay-poe2) (MIT, Copyright (c) 2026 kadircelebi): the list of what a Turkish game calls its items, gems and stats, used to read items copied from it (`data/game-turkish.json`).

## Software shipped with the app

| Package | License |
|---|---|
| [Electron](https://github.com/electron/electron) with Chromium, Node.js and FFmpeg | MIT, Copyright (c) Electron contributors, Copyright (c) 2013-2020 GitHub Inc. The licenses of everything inside are in `LICENSES.chromium.html` next to the program |
| [Preact](https://github.com/preactjs/preact) | MIT, Copyright (c) 2015-present Jason Miller |
| [koffi](https://github.com/Koromix/koffi) | MIT, Copyright (C) 2026 Niels Martignène; built with [node-addon-api](https://github.com/nodejs/node-addon-api), MIT, Copyright (c) 2017 Node.js API collaborators |
| [uiohook-napi](https://github.com/SnosMe/uiohook-napi) | MIT, Copyright (c) 2020 Alexander Drozdov |
| [node-gyp-build](https://github.com/prebuild/node-gyp-build) | MIT, Copyright (c) 2017 Mathias Buus |
| [libuiohook](https://github.com/kwhat/libuiohook), part of uiohook-napi | LGPL-3.0-or-later, Copyright (C) 2006-2023 Alexander Barker, see below |
| [tesseract.js-core](https://github.com/naptha/tesseract.js-core) with [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) | Apache-2.0, text in [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt). Leptonica, libjpeg, libpng, LibTIFF, libwebp, GIFLIB, zlib, OpenLibm and the Emscripten runtime are built into it; their notices are in [licenses/text-reader.txt](licenses/text-reader.txt). This software is based in part on the work of the Independent JPEG Group |
| [@tesseract.js-data/eng and @tesseract.js-data/tur](https://github.com/naptha/tessdata) | MIT; trained data from [tessdata_best](https://github.com/tesseract-ocr/tessdata_best), Apache-2.0 |

**libuiohook** is used unmodified, as a separate file: `resources/app.asar.unpacked/node_modules/uiohook-napi/prebuilds/win32-x64/uiohook-napi.node`. You can replace it with your own build. The source is part of the `uiohook-napi` package and of the projects linked above. Texts: [licenses/LGPL-3.0.txt](licenses/LGPL-3.0.txt) and [licenses/GPL-3.0.txt](licenses/GPL-3.0.txt).

Only needed to build the app, not shipped: esbuild (MIT), electron-builder (MIT), TypeScript (Apache-2.0), @types/node (MIT).

The logo, the icons and the ornaments of the window were drawn for this project. The only exceptions are the 31 small room icons of the Temple page in `data/temple-icons.json`: they are art from the game's interface and belong to Grinding Gear Games.

## MIT License

The text below applies to every package and project marked MIT above, each with the copyright line given there.

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
