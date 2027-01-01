# Does Affixsmith collect anything about you?

No. There's no login, no account and no server of ours. You don't have to take my word for it, this page shows how to check. [Türkçe](privacy.tr.md)

<p align="center"><img src="privacy.png" alt="The six addresses the app can reach, what it asks each of them for and when, and what is never sent or saved" width="820"></p>

## Check it yourself

**On GitHub.** With every change to the code, GitHub opens the app on a clean computer and writes down every address it connects to. The run fails if there's one that isn't on the list, or if the app sends a cookie or a login. [See the results](https://github.com/ThirstyFishX/affixsmith/actions/workflows/privacy.yml): open a run and look at its summary.

**On your PC.** Open Windows' own Resource Monitor (`resmon`), go to **Network** and tick `Affixsmith.exe`. You see every address it talks to. For the full record, close the app and start it like this. It writes every request into the file, and you can open it in the [NetLog viewer](https://netlog-viewer.appspot.com/):

```powershell
& "$env:LOCALAPPDATA\Programs\Affixsmith\Affixsmith.exe" --log-net-log="$env:USERPROFILE\Desktop\net.json"
```

That file also has your network settings in it. Don't share it.

**In the code.** Every request goes through [src/main/wire.ts](../src/main/wire.ts). The list of addresses is at the top, and anything else is refused there. No request carries cookies. [Tests](../test/rules.test.ts) make sure that no other file opens a connection.

**Is the download really made from this code?** GitHub builds every release itself and signs it. With [GitHub's command line tool](https://cli.github.com/) you can check your file:

```powershell
gh attestation verify Affixsmith-Setup.exe -R ThirstyFishX/affixsmith
```

## What a price check sends

This is everything the trade site gets for a pair of Rare boots, together with the league and the version of the app. The long numbers are the site's own names for movement speed, life, rarity and resistance.

```json
{ "query": {
    "status": { "option": "securable" },
    "stats": [ { "type": "count", "value": { "min": 3 }, "filters": [
      { "id": "explicit.stat_2250533757", "value": { "min": 32 } },
      { "id": "explicit.stat_3299347043", "value": { "min": 99 } },
      { "id": "explicit.stat_3917489142", "value": { "min": 16 } },
      { "id": "pseudo.pseudo_total_elemental_resistance", "value": { "min": 55 } } ] } ],
    "filters": {
      "type_filters": { "filters": { "category": { "option": "armour.boots" }, "rarity": { "option": "nonunique" } } },
      "misc_filters": { "filters": { "mirrored": { "option": "false" }, "corrupted": { "option": "false" } } } } },
  "sort": { "price": "asc" } }
```

It's sent only when you check a price. Your account and your character aren't in it, because the app doesn't know them.

## What is on your PC

Press <kbd>Win</kbd>+<kbd>R</kbd> and open `%APPDATA%\affixsmith`. The files with words in them open in Notepad:

| File | What's in it |
|---|---|
| `config.json` | your settings, your shortcuts, where the windows stand, and if you picked them, where your own loot filter and its sounds are |
| `trade-limit.json` | the times of your searches and when the trade site turned one down, so that its limit still counts after a restart. Not what you searched for |
| `craft-data.json`, `data-check.json`, `market-prices.json`, `prices`, `art` | game data, public prices and pictures of items |
| `update` | a new version of the app, until it's installed |
| `Local Storage` and the other folders | the app's window is a small browser, and this is where it keeps things: your search settings, which mods you always switch on or off for a kind of item, what you picked for the stash search, your limits, looks, sounds and changes for the loot filter, prices you typed in, and how far your characters are in the campaign guide, without their names |

Delete the folder and all of it is gone.

There's one file outside that folder, and only if you press **Save the filter**: `Affixsmith.filter` in the game's folder for loot filters, `Documents\My Games\Path of Exile 2`. It holds a copy of the filter you picked, with the changes you made in the app. Your own filter and the sound files are only read, never changed. Filters you follow on the site of the game are read from its folder `OnlineFilters`, to list them and to see when there is a new version. The button **Remove** moves its own file to the Recycle Bin. None of this is sent anywhere. [One file](../src/main/loot-file.ts) in the code does all of it, and a test makes sure that nothing else writes outside the app's own folder.

There's no log of what you do. To notice its shortcuts, the app listens to the keyboard and the mouse while it runs. It checks whether a press was Ctrl+C or one of its own keys, and whether a click went into the game. Any other press only makes a message over the game go away. What you type is never saved and never sent.

What you searched for, the listings and the names of sellers are only in memory until you close the app.

## Why there's no login

A login would let the app use your account, and the key for that would have to be on your PC. GGG says such a key gives [almost complete access to your account on the website](https://www.pathofexile.com/forum/view-thread/3328601). A price checker doesn't need that. GGG's [terms of use](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) don't let you give somebody else access to your account without written permission either, and we read that as covering an app like this one. In the app, **Settings > General > Account > Why?** says what you miss without a login and how to get it on the official site. Don't give your login to any program that asks for it.

[Affixsmith Plus+](https://github.com/ThirstyFishX/affixsmith-plus) is another program, for players who want to use their account anyway and take that risk themselves. It has [a privacy page of its own](https://github.com/ThirstyFishX/affixsmith-plus/blob/main/docs/privacy.md). This app only downloads its Setup, and only if you tick three boxes and press the button for it.

## What I can't promise

- Every address on the list sees your IP address, as with any website you open.
- GitHub shows me how often a release was downloaded. Not by whom.
- If you press **Open on the site**, your own browser opens the page, with whatever you're logged in to there. The same goes for the **Wiki** and **PoE2DB** buttons: the app itself asks those two sites for nothing.
- **Report a problem** opens a form on GitHub in your browser, with the version, the languages and, if you leave it switched on, the text of your last item. You see all of it before the form opens. GitHub gets that text with the address of the page, and it becomes public only if you submit the form.
