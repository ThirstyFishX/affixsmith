<p align="center"><img src="docs/logo.png" alt="Affixsmith" width="420"></p>

<p align="center"><b>Crafting helper and price checker for Path of Exile 2.</b><br>Hover an item in the game and press a key. See what it's worth, what it can become and how to get there.</p>

<p align="center">
  <a href="https://github.com/ThirstyFishX/affixsmith/releases/latest"><img src="https://img.shields.io/badge/Download-latest_version-c8963e?style=for-the-badge" alt="Download the latest version"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10_%7C_11-4a4234" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/Language-English_%7C_T%C3%BCrk%C3%A7e-4a4234" alt="English and Turkish">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-4a4234" alt="MIT license"></a>
</p>

<p align="center"><a href="https://thirstyfishx.github.io/affixsmith/">Website</a> · <a href="#features">Features</a> · <a href="#download">Download</a> · <a href="#first-steps">First steps</a> · <a href="#is-it-allowed">Is it allowed?</a> · <a href="#your-data">Your data</a> · <a href="#questions">Questions</a> · <a href="README.tr.md">Türkçe</a></p>

<p align="center"><img src="docs/hero.png" alt="A listing opened in Affixsmith, with your own item next to it" width="820"><br><sub>A listing, opened inside the app. Your own item stands next to it, with the difference on every line.</sub></p>

<p align="center"><b>Oyunu Türkçe mi oynuyorsun?</b> Modlar, itemler ve currencyler oyundaki Türkçe adlarıyla yazar. <a href="README.tr.md">Türkçe sayfaya geç</a></p>

## Features

### Price check

![Three screens: the mods of an item with a box to tick for each, an opened listing next to your own values, and the price list](docs/price.png)

Press **Ctrl+G** on an item. The app picks the mods that matter, finds the cheapest listings and puts their values next to yours. Tick another mod or drag a number, and it sorts the listings it already has without using a search. It remembers what you always switch on or off.

### Crafting help

![Three screens: how the item was made and the ways to make one like it, the mods that can still land on it, and a crafting method with its steps](docs/craft.png)

Press **Ctrl+Alt+C** on an item. You see how it was most likely made, every way to make one like it with the cheapest first, and what each step costs, how likely it is and what to do if it goes wrong. All methods are in there, from orbs and essences to Abyss, runes, the Forgemaster's Bench and the Verisium Anvil.

### Craft it yourself

![Three screens: the item with the buttons Remove and Replace on a mod, the list of new mods, and the steps that get there](docs/make.png)

Change the item on its own card, and the app tells you whether that can be done, how, and what it costs on average. Try every step on a copy first. It works for gear, jewels, flasks, charms, Tablets, Waystones and Relics.

> [!NOTE]
> The crafting help is made for beginners. It can have gaps, and its chances and costs are estimates. Check a step in the game before you spend something valuable, and for expensive crafts ask players who know the game very well.

### Loot filter

![Three screens: currency hidden and highlighted by price, a Divine Orb with its own colors and sound, and the groups of a filter with one of them opened](docs/loot.png)

Take the filter you play with and change any group in it: sound, colors, size, beam and map icon, or whether it shows at all. Add your own sounds as mp3, wav or ogg. If you like, cheap currency disappears in maps and valuable drops stand out, by the prices of your league. Your own filter file is never changed, the app saves a copy.

### In your stash

![Four pictures: a text for the game's search box made from picked mods, the Uniques an unidentified item could be, a stash tab with the value of each stack, and Runeshape rewards with their prices](docs/find.png)

- **Stash search:** pick the mods you want and the ones you don't, and copy the short text into the search box of your stash or a shop.
- **Prices on the items:** press your key with a stash tab, your inventory or the Favours of a Ritual open. The Runeshape list has a key of its own. Each stack shows what it's worth, and the totals of the tab and the inventory stand at the top left. It works for everything with a list price. Uniques are recognised by their picture and get a total of their own, marked with a ~ because their rolls change the price. What has no list price gets a **?**, like tablets, waystones, rare and magic gear: hover it and press your price key.
- **Unidentified Uniques:** press the price key on one, and you see every Unique it could be.

![An inventory with a price on each Unique and each stack of currency, and above it the total of the stacks and the total of the Uniques](docs/uniques.jpg)

<sub>An example inventory, drawn for this page. The app read it and put the prices on it. The gloves with the ? are rare, so they are priced one by one.</sub>

### Your army in Conquerors (prototype)

> [!WARNING]
> **This part is new and doesn't work perfectly yet.** The plan isn't always the best one, and a troop can be read wrong. Take it as advice, check it before you fight, and press **Report a problem** in the app if something is off.

Pick a key for it, and press that key once in your army window, so that the app knows your troops. After that it helps in three places:

**1. On the map.** Click a mission and press the key. Your army stands next to that enemy: the Power of both, the chance to win and to lose, how many troops you would lose, whom to kill first, and whether somebody from the reserve should come along.

![The card of a mission, and next to it a box with both armies' Power, the chance to win as a bar, the eight troops to take and two changes to make](docs/army-mission.jpg)

**2. In your army window.** Press it again to see the enemies of that mission next to your own troops. Frames and arrows on the cards show who comes in from the reserve and who goes out.

![An army window with a number in its own color on every card, two arrows from the reserve to the places they belong to, and the enemy, the chances and the plan in a box on the right](docs/army-window.jpg)

**3. On the battlefield.** Press it before you place anyone. Every place on the ground has a number and a color, and the card that belongs there has the same two.

![A battlefield with eight colored places, each with a number, a picture and the name of a troop, and the same numbers and colors on the cards in the corner](docs/army.jpg)

<sub>Three examples. The screens are drawn for this page, the labels are the ones the app puts over the game.</sub>

- Everything stays while you click, move cards and place troops. It goes when you close that screen or start the battle, or when you press the key again. If another screen is open by then, you get the plan for that one instead.
- If the box with the plan is in your way, drag it by its head. It opens there the next time. The × takes the plan away.
- Some missions need a siege weapon. The plan leaves a place free for it and uses seven troops. Put the weapon down first, then press the key again.
- You place the troops yourself. The app doesn't click or move anything in the game.

> [!NOTE]
> The chance is an estimate and never says 100%. The game doesn't tell how fast troops strike or whom they go for, so the app plays the battle 160 times with different guesses for that and counts how often your troops win on their own. What you do in the battle comes on top.

### Campaign guide

![The campaign guide in three areas: one with a permanent bonus, one to skip and a town in act 4, each with the next stops on the way](docs/guide.png)

A small window shows what to do in each area of acts 1 to 6, in order, and the next three stops. Passive points, Spirit and other permanent bonuses are marked **Important**, and a stop you walked past stays on top until you go there or the act ends. Every character has its own progress. Turn it on in **Settings > General**.

### English or Turkish, or both

![The same item three times: English app with Turkish game terms, Turkish app with English game terms, and everything in Turkish](docs/languages.png)

The app and the game's terms each have a language of their own, under **Settings > General**. Point at a Turkish name to see the English one. It reads the game in both.

## Download

| File | For whom |
|---|---|
| [**Affixsmith-Setup.exe**](https://github.com/ThirstyFishX/affixsmith/releases/latest/download/Affixsmith-Setup.exe) | Most people. No admin rights needed, and it keeps itself up to date. |
| [**Affixsmith-win-x64.zip**](https://github.com/ThirstyFishX/affixsmith/releases/latest/download/Affixsmith-win-x64.zip) | If you'd rather not install anything. Unpack it and start `Affixsmith.exe`. |

> [!NOTE]
> **Windows will probably warn you on the first start.** The files aren't signed, because a certificate costs money every year. Click **More info**, then **Run anyway**. Every release is built by GitHub from the code in this repository, not on somebody's PC. To be sure that nobody changed a file, compare it with `SHA256SUMS.txt` on the [release page](https://github.com/ThirstyFishX/affixsmith/releases/latest).

## First steps

Set the game to **Windowed Fullscreen** or **Windowed**, and its language to **English** or **Turkish**. Then:

| You want to | Do this |
|---|---|
| see what an item is worth | hover it and press **Ctrl+G** |
| see how to craft it | hover it and press **Ctrl+Alt+C**, the game's own copy key |
| hide the window or bring it back | press **Alt+H** |
| price a stash tab, your inventory or Favours | open them and press *a key you pick* |
| price the Runeshape rewards | open the list and press *another key you pick* |
| see where to put your army in a Conquerors battle (prototype) | open a mission, your army or the battlefield and press *a key you pick* |
| go to your hideout | press *a key you pick* |
| change your loot filter, or find something in your stash | click the funnel or the magnifier at the top of the window |

You pick and change the keys in **Settings > Shortcuts**. If one is taken or belongs to the game, the app tries it with Ctrl instead of Alt, or the other way round, and tells you if neither works. For the price key it never picks Alt by itself. You can keep playing while the window is open: only typing in a text box takes the keyboard away from the game.

A click back into the game hides the window, and your key brings it back as it was. What you follow in the game stays open: a crafting plan, your army, Runeshape rewards and the stash search. **Settings > General** changes that: always hide it, or never.

> [!IMPORTANT]
> In a shop or a reward window, the game takes **Ctrl+click** as buying, and in the stash it moves the item. Let go of Ctrl before you click. If that worries you, pick a price key with Alt instead, like Alt+E: Alt+click doesn't buy.

## Is it allowed?

Read this part before you install any tool for the game, this one included.

Affixsmith never plays for you. It doesn't read the game's memory, doesn't change the game's own files and never asks for your login. It works with the text the game itself puts on your clipboard when an item is copied.

**There are two things it can press in the game**, each once per press of yours, never on a timer and never a click:

1. **It finishes the copy.** You hold Ctrl for the price check, the app adds Alt+C, and the game copies the item under the mouse. With a price key that has Alt in it, the app has to add Ctrl+C instead, because the game has no copy key without Ctrl. It does that only while you hold Alt and no mouse button is down, and lets go of Ctrl after less than a tenth of a second. If you don't want any of this, switch off **The price key copies the item itself** in Settings > Shortcuts and copy with Ctrl+Alt+C yourself.
2. **It writes `/hideout` in the chat**, if you picked a key for that. It can't write anything else. GGG allows one chat command per key press, but says it doesn't encourage tools like that. The key presses Enter, which also sends what you have half typed and can say yes to a question on the screen, so finish those first.

This is how it lines up with [GGG's rules for third-party tools](https://www.pathofexile.com/developer/docs):

| GGG's rule | What the app does |
|---|---|
| Key presses sent to the game have to be started by hand, do one thing, and be one action in the game | One copy of the item under the mouse, or one `/hideout`, per press of your shortcut. No timers, no chains, no repeats |
| The clipboard may be read once per key press | One read per press, and only while the game is in front |
| The screen may be read once per key press, and the user has to know | One picture of the game window, only when you press the stash, the Runeshape or the army key. It's read on your PC, then thrown away; only small pictures of the Conquerors troops and of the mission's name stay in memory until you close the app. Prices and plans drawn over the game stay until you press the same key again, and are hidden while another program is in front. Click an item, and its own price goes; open another stash tab, and those of the old one go. Move an item with Ctrl+click, and the prices of the side it lands in go too. A plan for your army also goes when you close the mission or the army window, or start the battle. The names on the battlefield only tell you where to put someone: nothing is placed for you |
| The game's log may be read if the user knows what is done with it | Off until you turn on the campaign guide. Then the app reads three kinds of lines: the area you entered, the passive points you got, and that the game logged in, which is how it notices another character. Chat, names and everything else are ignored, and nothing is sent. It only changes what the guide shows. It never leads to a key press, a picture or a search |
| No changes to the game and its files | The app changes none of the game's files. If you save a loot filter, it adds one of its own, `Affixsmith.filter`, to the folder the game has for filters. Your own filter stays as it is. Apart from that it only asks Windows for window titles: whether the one in front or the one you clicked is the game, and before an update whether the game is open at all |
| Must not look like a GGG product | The notice stands at the bottom of the window |
| Only documented APIs are supported | **The list of listings doesn't meet this one.** See below |

> [!IMPORTANT]
> **The one thing you should know about: listings inside the app.** To show them, the app sends GGG's trade service the same kind of request the trade site sends. GGG hasn't documented that service for other programs. Other well-known price checkers use it too, but that doesn't make it officially allowed. I'd call the risk low. I can't call it zero, and nobody else honestly can.

That's why the app asks you once before the first search. A request goes out only when **you** ask for it, one press is one search at most, and nothing searches, refreshes or retries on its own. No login, no cookies. The site sees your IP address, as it does with any visitor.

<details>
<summary><b>How many searches you have, and what happens if the site says no</b></summary>

- You have **12 searches**. One comes back every 15 seconds, up to 26 searches in five minutes. After 150 searches in six hours they come back more slowly, so that you stay below the site's own limit of 600. There's no limit per hour or per day. Closing the app doesn't reset the counter. A search that finds nothing is free, but it still counts toward those limits, because the site counts it.
- The app only asks for as many mods as you'll find together on one item. Asking for more after that sorts the listings you already have and sends nothing. The button says when it would use a search.
- In the settings you can stop the price key from searching, or let Ctrl+Alt+C search too.
- If the limit of the site is full, the site says how long to wait. The app sends nothing for that long, plus five seconds.
- If the site can't read a search or finds it too complex, the app waits about ten seconds, and ten minutes at most if that keeps happening.
- If the site blocks a request, or its limit is full three times in an hour, the app sends nothing for at least 5 minutes, and longer if it happens again the same day: 10 minutes the second time, then up to 6 hours. If the site asks for a longer break, the app keeps to that.
- It stops before the limits the site itself sends with every answer: at nine tenths, or at three quarters if somebody else is searching, too. The site counts everybody on your internet connection together. If your browser or another program is searching too, the app notices, leaves room for it and tells you why you have to wait.
- If the site wants to check that you're human, the app stops. It doesn't try to get around it.
</details>

If you don't want any of this, choose **Open on the site**. It only opens the [official trade site](https://pathofexile2.com/trade) in your browser, and the rest of the app works the same. The app never buys anything and never messages anyone.

## Your data

There's no account, no tracking and no server of ours. The app never asks for your Path of Exile login, and you shouldn't give it to any program that does.

<p align="center"><a href="docs/privacy.md"><img src="docs/privacy.png" alt="The six addresses the app can reach, what it asks each of them for and when, and what is never sent or saved" width="720"></a></p>

**[Check it yourself](docs/privacy.md):** what a price check sends, what's on your disk, and a [public check on GitHub](https://github.com/ThirstyFishX/affixsmith/actions/workflows/privacy.yml) that opens the app and writes down every address it connects to.

**What stays on your PC** (in `%APPDATA%\affixsmith`): your settings, the game data, prices, pictures of items, prices you typed in yourself, the times of your searches for the limit, how far each of your characters is in the campaign guide, without their names, the mods you always switch on or off, and your choices for the loot filter and the stash search. There's no log of what you do. Searches, listings and seller names are only kept in memory and are gone when you close the app.

**Keys and mouse.** To notice its shortcuts, the app listens to the keyboard and the mouse while it runs. It checks whether a press was Ctrl+C or one of its own keys, and whether a click went into the game. Any other press only makes a message over the game go away. What you type is never saved and never sent.

<details>
<summary><b>Every address the app connects to, and when</b></summary>

| Address | Why | When |
|---|---|---|
| `raw.githubusercontent.com` | new craft data from this repository, and whether there's a new version | every hour, two tiny files, and sooner if there was no answer. The data itself only if it changed |
| `github.com`, `release-assets.githubusercontent.com` | a new version of the app, only from this project's releases | once per version, while the game is closed. Only if you used the setup |
| `repoe-fork.github.io` | item pictures | the first time an item is shown. If you pick a key for stash prices, the pictures of everything with a list price, uniques included, once (about 12 MB) |
| `web.poecdn.com` | GGG's public hourly summary of the Currency Exchange | every hour |
| `api.poe2scout.com` | prices and price history of uniques and other items | while you use the window, every 10 minutes at most |
| `www.pathofexile.com` | listings | only when you check a price |

You can turn prices off in the settings. Then the app asks for none.
</details>

<details>
<summary><b>Where the numbers come from</b></summary>

- **Mods, tiers, item levels, item texts:** the game's own data, published by [RePoE-fork](https://github.com/repoe-fork/poe2).
- **Odds:** mod weights from [PoE2DB](https://poe2db.tw/us/). The game doesn't publish the real ones, so **every percentage is an estimate**. For jewels, flasks, charms, Waystones, Tablets and Relics PoE2DB has no weights, so there the app treats all mods as equally likely and says so.
- **Currency prices:** trades that really happened on the Currency Exchange in the last hour, published by [GGG](https://www.pathofexile.com/developer/docs/reference).
- **Uniques and the rest:** the cheapest listing found by [poe2scout](https://poe2scout.com/).
- **Which mods are wanted:** a guide written by hand, not sales data. Check the price before you spend a lot.

Craft costs are averages. A single try can cost half as much, or three times as much.

The campaign guide follows the same data. Names, levels and the numbers of the bonuses come from the game data and PoE2DB. The steps are written by hand for version 1.0 of the game. When a patch changes an area, the guide says so there until somebody has looked at the steps.

A workflow in this repository looks for a new game version several times a day and builds the data once for everybody. So a patch reaches your app without a new version, and the source sites get one visit a day instead of one from every user. If a patch brings a completely new kind of currency, the app tells you its name, but it needs an update before it can recommend it.
</details>

## Questions

<details>
<summary><b>Can I get banned for this?</b></summary>

Nobody can promise you that you won't. GGG hasn't approved this app. What the app does and doesn't do is written above, and the code is open. If you want to stay away from any doubt, use *Open on the site* instead of the listings and switch off *The price key copies the item itself*.
</details>

<details>
<summary><b>My loot filter doesn't change in the game</b></summary>

The app saves a filter of its own next to yours, called **Affixsmith**. Pick it in the game under **Options**, and load it again there after every change. If you changed your own filter or got a new version of it, press **Save the filter** once more, so the copy has it too. **Remove** in the app moves that copy to the Recycle Bin.
</details>

<details>
<summary><b>The campaign guide doesn't show up</b></summary>

It only opens in areas of the campaign, and only while the game is in front. If the app can't find the game's log, **Settings > General** says so and lets you pick it: `Client.txt` in the `logs` folder of Path of Exile 2. With the game in another language the areas still work, but you have to tick the passive points yourself.

</details>

<details>
<summary><b>The campaign guide shows the wrong progress</b></summary>

The log doesn't say which boss you killed or which bonus you took. So everything in the areas you passed while the guide was off counts as done. If you left something out there, click it and it's open again.

The log doesn't say which character you're playing either. The app goes by where each one was last, so it can pick the wrong one, for example when two of them were in the same town. The guide shows **Character 1**, **Character 2** and so on at the bottom: click it to switch. What you did since you logged in moves over to the right one. **Start over** in Settings > General clears only the character you're playing.
</details>

<details>
<summary><b>Nothing happens when I press the key</b></summary>

Set the game to Windowed Fullscreen and its language to English or Turkish, and keep the mouse on the item while you press. If you changed the game's copy key, the app can't copy for you: it always uses Ctrl+Alt+C. If the game runs as administrator, start Affixsmith as administrator too. If it still doesn't react, press **Report a problem** at the bottom of the window and write which key it is and what was open in the game.
</details>

<details>
<summary><b>It says the language of the game can't be read</b></summary>

It reads the game in English and in Turkish. The other languages don't work yet.

Reading a Turkish game is new and was checked against the game's texts, not in long play sessions. If an item or a Runeshape row comes out wrong, please report it. The trade site is always searched in English.
</details>

<details>
<summary><b>The listings don't load</b></summary>

In December 2026 the PoE2 trade site moved to its own address, pathofexile2.com. The app still asks the old one, and now and then that one turns searches down. The app then says so, waits 5 minutes and offers you the same search on the site. It's nothing you did, and your account isn't involved.
</details>

<details>
<summary><b>A price looks wrong</b></summary>

Listings show what sellers ask, not what they get. The age of each price is written next to it.
</details>

<details>
<summary><b>How do I update or remove it?</b></summary>

**If you used the setup, it updates itself** from version 0.18.0 on. It downloads a new version while the game is closed, and installs it when the app starts or when its window has been hidden for five minutes. That takes about 15 seconds and your settings stay. It never does this while the game is open, unless you press the button. As long as a new version waits, the window shows only that button, so nobody stays on an old one by accident. You can switch off installing by itself under **Settings > General**, then you can also skip a version for now. An older version needs the new setup once, by hand.

The app only starts a file that has exactly the size and checksum announced in this repository. Before they're announced, a workflow checks that the file was built by this repository's own release workflow.

**If you use the zip**, the window tells you about a new version and opens the download page, or you go on with the one you have. Download it and unpack it over the old one.

Uninstall it like any other program. If you want the settings gone too, delete `%APPDATA%\affixsmith`.
</details>

<details>
<summary><b>Does it work for Path of Exile 1?</b></summary>

No.
</details>

Found a bug? Click **Report a problem** at the bottom of the app. It shows you the version and the text of your last item, and opens a form on GitHub with both filled in. You write what happened and send it yourself, the app sends nothing. For an idea, [open an issue](https://github.com/ThirstyFishX/affixsmith/issues/new/choose).

## Build it yourself

You need [Node.js](https://nodejs.org/) 24 or newer.

```powershell
git clone https://github.com/ThirstyFishX/affixsmith.git
cd affixsmith
npm install
npm start
```

`npm run demo` starts with an example item, no game needed. `npm test` runs all tests, including the ones that guard the rules above. `npm run dist` builds the setup and the zip into `release/`. The rest is in [CONTRIBUTING.md](CONTRIBUTING.md).

## License and thanks

The code is under the [MIT License](LICENSE). The data files in `data/` are not: they contain material from PoE2DB and are shared under [CC BY-NC-SA 3.0](data/README.md), so they can't be used commercially.

Everything Affixsmith builds on is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Thanks to the people behind RePoE-fork, PoE2DB, poe2scout, Path of Building and Exiled Exchange 2.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games. Item names, texts and pictures belong to them.
