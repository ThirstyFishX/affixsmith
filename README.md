<p align="center"><img src="docs/logo.png" alt="Affixsmith" width="420"></p>

<p align="center">A crafting helper and price checker for <b>Path of Exile 2</b>.<br>Copy an item in the game. Affixsmith tells you what it can become, how to get there and what it costs.</p>

<p align="center">
  <a href="https://github.com/ThirstyFishX/affixsmith/releases/latest"><img src="https://img.shields.io/github/v/release/ThirstyFishX/affixsmith?label=download&color=c8963e" alt="Latest version"></a>
  <a href="https://github.com/ThirstyFishX/affixsmith/actions/workflows/ci.yml"><img src="https://github.com/ThirstyFishX/affixsmith/actions/workflows/ci.yml/badge.svg" alt="Checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-c8963e" alt="MIT license"></a>
</p>

<p align="center"><a href="#download">Download</a> · <a href="#first-steps">First steps</a> · <a href="#what-it-does">What it does</a> · <a href="#is-it-allowed">Is it allowed?</a> · <a href="#your-data">Your data</a> · <a href="#questions">Questions</a> · <a href="README.tr.md">Türkçe</a></p>

<p align="center"><img src="docs/advice.png" alt="The Advice tab: what is good on the item, what is wasted, and the next step" width="720"></p>

## Download

Get the newest version from the **[Releases page](https://github.com/ThirstyFishX/affixsmith/releases/latest)**. Windows 10 or 11, 64-bit.

| File | For whom |
|---|---|
| `Affixsmith-Setup-x.y.z.exe` | Most people. Installs for your Windows user, no admin rights needed. |
| `Affixsmith-x.y.z-win-x64.zip` | If you'd rather not install anything. Unpack it and start `Affixsmith.exe`. |

**Windows will probably warn you on the first start.** The files aren't signed, because a certificate costs money every year. Click **More info**, then **Run anyway**. If you want to be sure that nobody changed the file, compare it with `SHA256SUMS.txt` on the release page. Every release is built by GitHub from the code in this repository, not on somebody's PC.

## First steps

1. Set the game to **Windowed Fullscreen** or **Windowed**, with the game language set to **English**.
2. Hover an item in the game and press **Ctrl+Alt+C**. The game copies the item and Affixsmith opens with it.
3. Press **Alt+C** to hide the window and to bring it back.

You can keep playing while the window is open. Clicking in it doesn't take the keyboard away from the game, only typing in a text box does.

The app starts in English. You can switch to Turkish under **Settings > General > Language**.

## What it does

### Advice: is this item worth it?

The first tab tells you which mods are wanted, which ones waste a slot, and what to do next. Pick one of three goals or put your own together. It then shows one step at a time: which currency to use, what you're hoping for, and what to do if you miss. It also checks whether a fresh white base would be cheaper than fixing the item you have.

### Methods: every way to craft, explained

<p align="center"><img src="docs/methods.png" alt="The Methods tab with a guide opened" width="620"></p>

Basic orbs, essences, alloys, Delirium emotions, Abyss bones and omens, Forgemarks, runes and sockets, catalysts, Vaal, the Reforging Bench and the Verisium Anvil. Each guide says what it's good for, when to use it, the steps and the risk. Abyss, Vaal and sockets have their own planners.

You can also **try things out** on a copy of your item, undo, and try again. Nothing happens to the real one.

### How to: how was this item made?

Found something nice on the market? Copy it, and the app guesses how it was most likely made and compares what each route costs on average.

### Possible mods: what can still land on it?

<p align="center"><img src="docs/mods.png" alt="All mods that can come on the item, with the cheapest way to each" width="620"></p>

Every mod the item can get, from every source, with the most wanted ones on top. Next to each you see the cheapest way to get it, the odds and the price. If something can't come, it says why.

### Price: what is it going for?

<p align="center"><img src="docs/price.png" alt="Price check with filters on the item card and a table of listings" width="720"></p>

The item card is the filter. Click the mods that matter, set a minimum or a maximum, and press **Search**. Hover the eye next to a listing to see the whole item, side by side with yours.

Orbs, omens, runes and other stacks show what your stack is worth, with a seven day chart of price and volume.

The app doesn't buy anything and doesn't message anyone. **Open on site** takes you to the same search on the official trade site.

### Runeshape rewards

<p align="center"><img src="docs/runeshape.png" alt="Runeshape rewards listed with their prices" width="480"></p>

Choose a key under **Settings > Shortcuts > Runeshape**. Then press it while the Runeshape Combinations list is open in an Expedition, and you get the price of every reward you can see.

### Shortcuts

<p align="center"><img src="docs/shortcuts.png" alt="The shortcut settings" width="480"></p>

| Key | What it does |
|---|---|
| **Ctrl+Alt+C** on an item | Copies the item (that's the game's own shortcut) and shows it |
| **Alt+C** | Opens or hides the window |
| **Ctrl+C** on an item | Switches to that item if the window is open already |

Everything except Ctrl+Alt+C can be changed, and you can add keys for the price check, the price list and single tabs.

## Is it allowed?

Read this part before you install any tool for the game, this one included.

Affixsmith never plays for you. It **doesn't send a single key press or click to the game**, doesn't read the game's memory, doesn't touch its files and never asks for your login. It works with the text the game itself puts on your clipboard when you press copy.

This is how it lines up with [GGG's rules for third-party tools](https://www.pathofexile.com/developer/docs):

| GGG's rule | What the app does |
|---|---|
| The clipboard may be read once per key press | One read when you press copy or Alt+C, and only while the game is in front |
| The screen may be read once per key press, and the user has to know | One picture of the game window, only when you press the Runeshape key. It's read on your PC, then thrown away |
| One key press, one action in the game | It does no action in the game at all |
| No changes to the game and its files | None. It only looks at the title of the window in front, to know whether that's the game |
| Must not look like a GGG product | The notice stands at the bottom of the window |
| Only documented APIs are supported | **The list of listings doesn't meet this one.** See below |

### The one thing you should know about: listings inside the app

To show listings, the app asks the same address the trade site uses in your browser. GGG hasn't documented that address for other programs. Other well-known price checkers use it too, but that doesn't make it officially allowed. I'd call the risk low. I can't call it zero, and nobody else honestly can.

That's why the app asks you once before the first search, and why it's strict about it:

- A request goes out only when **you** press Search. Nothing searches, refreshes or retries on its own.
- You have **10 searches**. One comes back every 30 seconds. When they're used up, or the site asks for a break, searching is locked for at least 10 minutes. Closing the app doesn't reset the counter.
- It stops well before the limits the site itself sends with every answer.
- No login, no cookies. The site sees your IP address, as it does with any visitor.
- If the site wants to check that you're human, the app stops. It doesn't try to get around it.

If you don't want any of this, choose **Open on site**. It only opens the official page in your browser, and the rest of the app works the same.

Please don't send changes that press keys in the game, automate trades, read memory or loosen these limits. They won't be merged.

## Your data

There's no account, no tracking and no server of ours. The app never asks for your Path of Exile login, and you shouldn't give it to any program that does.

**What stays on your PC** (in `%APPDATA%\affixsmith`): your settings, the game data, prices, pictures of items you've looked at, prices you typed in yourself, the times of your searches for the limit, and a short log that starts over with every launch. Searches, listings and seller names are only kept in memory and are gone when you close the app.

**Where it connects:**

| Address | Why | When |
|---|---|---|
| `raw.githubusercontent.com` | new craft data from this repository | every hour, a tiny file. The data itself only if it changed |
| `repoe-fork.github.io` | item pictures | the first time an item is shown |
| `web.poecdn.com` | GGG's public hourly summary of the Currency Exchange | every hour |
| `api.poe2scout.com` | prices and price history of uniques and other items | while you use the window, every 10 minutes at most |
| `www.pathofexile.com` | listings | only when you press Search |

You can turn prices off in the settings. Then the app asks for none.

## Where the numbers come from

- **Mods, tiers, item levels, item texts:** the game's own data, published by [RePoE-fork](https://github.com/repoe-fork/poe2).
- **Odds:** mod weights from [PoE2DB](https://poe2db.tw/us/). The game doesn't publish the real ones, so **every percentage is an estimate**. For jewels, flasks and charms no weights are known, and the app treats all mods as equally likely.
- **Currency prices:** trades that really happened on the Currency Exchange in the last hour, published by [GGG](https://www.pathofexile.com/developer/docs/reference).
- **Uniques and the rest:** the cheapest listing found by [poe2scout](https://poe2scout.com/).
- **Which mods are wanted:** a guide written by hand, not sales data. Check the price before you spend a lot.

Craft costs are averages. A single try can cost half as much, or three times as much.

A workflow in this repository looks for a new game version every three hours and builds the data once for everybody. So a patch reaches your app without a new version, and the source sites get one visit a day instead of one from every user. If a patch brings a completely new kind of currency, the app tells you its name, but it needs an update before it can recommend it.

## Questions

**Can I get banned for this?** Nobody can promise you that you won't, because GGG doesn't approve any third-party tool. What the app does and doesn't do is written above, and the code is open. If you want to stay away from any doubt, use *Open on site* instead of the listings.

**Nothing happens when I press the key.** Set the game to Windowed Fullscreen. If the game runs as administrator, start Affixsmith as administrator too. If it still doesn't react, `%APPDATA%\affixsmith\log.txt` says what happened at each key press. It never contains the copied text.

**It says the item isn't in English.** Only the English game client works for now.

**A price looks wrong.** Listings show what sellers ask, not what they get. The age of each price is written next to it.

**How do I update?** When there's a new version, the line at the bottom of the window tells you. Download it and run the setup again, your settings stay.

**How do I remove it?** Uninstall it like any other program. If you want the settings gone too, delete `%APPDATA%\affixsmith`.

**Does it work for Path of Exile 1?** No.

## Build it yourself

You need [Node.js](https://nodejs.org/) 24 or newer.

```powershell
git clone https://github.com/ThirstyFishX/affixsmith.git
cd affixsmith
npm install
npm start
```

| Command | What it does |
|---|---|
| `npm run demo` | starts with an example item, no game needed |
| `npm test` | all tests, including the ones that guard the rules above |
| `npm run typecheck` | type check |
| `npm run dist` | builds the setup and the zip into `release/` |
| `npm run data` | builds the craft data from the sources |

`src/core` is the craft engine and knows nothing about windows, `src/main` is the Electron part, `src/ui` the window, `src/data` the data builder. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest.

Found a bug or have an idea? [Open an issue](https://github.com/ThirstyFishX/affixsmith/issues/new/choose). The copied item text helps a lot.

## License

The code is under the [MIT License](LICENSE). The file `data/craft-data.json` is not: it contains material from PoE2DB and is shared under [CC BY-NC-SA 3.0](data/README.md), so it can't be used commercially.

Everything Affixsmith builds on is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Thanks to the people behind RePoE-fork, PoE2DB, poe2scout, Path of Building and Exiled Exchange 2.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games. Item names, texts and pictures belong to them.
