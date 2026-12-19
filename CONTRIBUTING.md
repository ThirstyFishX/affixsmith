# Contributing

Bug reports with the copied item text are the most useful thing you can send. Pull requests are welcome too.

## What won't be merged

- Anything that clicks in the game, sends it messages or presses a key. There are two exceptions, both once per press of the player and both in `src/main/game-keys.ts`: the game's own copy key, and the chat command `/hideout`.
- Anything that reads the game's memory or touches its files.
- Anything that needs a Path of Exile login, cookie or session id.
- Searches that start, refresh or retry on their own, or looser request limits.
- Collecting data about users.

`test/rules.test.ts` and `test/flood.test.ts` check most of this against the source code. If one of them fails, change the code, not the test.

## Before you open a pull request

```powershell
npm run typecheck
npm test
npm start
```

- Every text in the window exists in English and Turkish: `T('English', 'Türkçe')`, see `src/core/lang.ts`. If you don't speak Turkish, put the English text in both places and say so, somebody will fill it in.
- Tests run in Turkish, `test/lang.test.ts` checks the English side.
- Comments are in English and say why, not what.

## Releases

1. Raise the version in `package.json` and add an entry at the top of `src/ui/changelog.ts`.
2. If the release deserves more than that list, write its text in `docs/releases/<version>.md`. It replaces the list on the release page.
3. Push a tag with the same version: `git tag v0.13.0` and `git push origin v0.13.0`.

The Release workflow tests, builds and publishes. It stops if the three versions differ. A tag like `v0.13.0-beta.1` makes a pre-release.

## Craft data

The *Craft data* workflow builds the data every few hours and commits it to the `data` branch if something changed. If a patch removes so much that the result looks broken, the run fails and the old data stays. Check it, then start the workflow by hand with **force**. When the format changes, raise `SCHEMA` in `src/data/build.ts`: older versions of the app keep their own folder.
