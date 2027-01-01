import { contextBridge, ipcRenderer } from 'electron'
import type { Ends } from '../core/army/ends.ts'
import type { PlanKind, Rect } from '../core/army/panel.ts'
import type { ClickAway, CopyThen, Go, KeyAction, Keys, Moved, Picked, PictureKey } from '../core/keys.ts'
import type { GameNames } from '../core/game-names.ts'
import type { Line } from '../core/gem-line.ts'
import type { Event } from '../core/guide.ts'
import type { Order } from '../core/loot-filter.ts'
import type { Lang } from '../core/lang.ts'
import type { TextSize } from '../core/text-size.ts'
import type { Answer, BulkAnswer, TradeState } from '../core/listings.ts'
import type { Picture } from '../core/plates.ts'
import type { Missed } from './copy-listener.ts'
import type { DataState } from './data.ts'
import type { GuideState } from './guide.ts'
import type { GameLang, Reading } from './reader.ts'
import type { Switched } from './plus-setup.ts'
import type { UpgradeState } from './upgrade.ts'

contextBridge.exposeInMainWorld('helper', {
  lang: ipcRenderer.sendSync('lang') as Lang,
  /** What the keys for signs write on this keyboard. */
  signs: ipcRenderer.sendSync('signs') as Record<number, string>,
  /** Show the names and lines of the game in Turkish. */
  turkish: ipcRenderer.sendSync('turkish') as boolean,
  data: () => ipcRenderer.invoke('data') as Promise<string>,
  dataState: () => ipcRenderer.invoke('data-state') as Promise<DataState>,
  onDataState: (f: (s: DataState) => void) => { ipcRenderer.on('data-state', (_e, s: DataState) => f(s)) },
  onDataChanged: (f: () => void) => { ipcRenderer.on('data-changed', () => f()) },
  checkData: () => ipcRenderer.send('check-data'),
  upgradeState: () => ipcRenderer.invoke('upgrade-state') as Promise<UpgradeState>,
  onUpgradeState: (f: (s: UpgradeState) => void) => { ipcRenderer.on('upgrade-state', (_e, s: UpgradeState) => f(s)) },
  /** Gets Plus+, installs it and opens it. */
  plusSwitch: () => ipcRenderer.invoke('plus-switch') as Promise<Switched>,
  onPlusState: (f: (s: UpgradeState) => void) => { const on = (_e: unknown, s: UpgradeState) => f(s); ipcRenderer.on('plus-state', on); return () => { ipcRenderer.off('plus-state', on) } },
  upgrade: () => ipcRenderer.invoke('upgrade') as Promise<'ok' | 'page' | 'failed'>,
  readClipboard: () => ipcRenderer.invoke('read-clipboard') as Promise<string>,
  hide: () => ipcRenderer.send('hide'),
  sideSize: (name: string, height: number) => ipcRenderer.send('side-size', name, height),
  guide: () => ipcRenderer.invoke('guide') as Promise<Event[]>,
  onGuide: (f: (events: Event[]) => void) => { const on = (_e: unknown, events: Event[]) => f(events); ipcRenderer.on('guide', on); return () => { ipcRenderer.off('guide', on) } },
  onGuideKey: (f: () => void) => { const on = () => f(); ipcRenderer.on('guide-key', on); return () => { ipcRenderer.off('guide-key', on) } },
  guideSize: (height: number) => ipcRenderer.send('guide-size', height),
  pickLog: () => ipcRenderer.invoke('pick-log') as Promise<string | null>,
  openTrade: (league: string, query: string | null) => ipcRenderer.invoke('open-trade', league, query) as Promise<string | null>,
  tradeState: () => ipcRenderer.invoke('trade-state') as Promise<TradeState>,
  onTradeTotal: (f: (total: number) => void) => { const on = (_e: unknown, n: number) => f(n); ipcRenderer.on('trade-total', on); return () => { ipcRenderer.off('trade-total', on) } },
  onTradeState: (f: (s: TradeState) => void) => { const on = (_e: unknown, s: TradeState) => f(s); ipcRenderer.on('trade-state', on); return () => { ipcRenderer.off('trade-state', on) } },
  tradeSearch: (league: string, query: string) => ipcRenderer.invoke('trade-search', league, query) as Promise<Answer>,
  tradeMore: (no: number) => ipcRenderer.invoke('trade-more', no) as Promise<Answer>,
  tradeBulk: (league: string, code: string) => ipcRenderer.invoke('trade-bulk', league, code) as Promise<BulkAnswer>,
  tradeOpen: (no: number) => ipcRenderer.send('trade-open', no),
  typing: (on: boolean): void => ipcRenderer.send('typing', on),
  /** again: a plan for the army is on the screen already. */
  onShoot: (f: (source: string, h: number, what: PictureKey, again: boolean) => void): void => { ipcRenderer.on('shoot', (_e, source: string, h: number, what: PictureKey, again: boolean) => f(source, h, what, again)) },
  /** The game copied nothing: is a support gem described on the screen? then: what to do with it. */
  onLook: (f: (source: string, then: Go) => void): void => { ipcRenderer.on('look', (_e, source: string, then: Go) => f(source, then)) },
  looked: (read: boolean): void => ipcRenderer.send('looked', read),
  /** again: the same lines in the other language a game can run in. */
  readLines: (lines: Line[], again: boolean) => ipcRenderer.invoke('read-lines', lines, again) as Promise<{ texts: string[] } | { error: string }>,
  pictureRead: (how: string): void => ipcRenderer.send('picture-read', how),
  labelsAt: (box: { x: number; y: number; width: number; height: number }, places: { x: number; y: number; w: number; h: number }[], holds: 'passing' | 'busy' | 'stays', ends?: Ends) => ipcRenderer.send('labels-at', box, places, holds, ends),
  /** The box with the plan for the army: which screen it is for, where it usually goes, and what it must not cover. */
  panelAt: (kind: PlanKind, box: Rect, keep: Rect | null): void => ipcRenderer.send('panel-at', kind, box, keep),
  panelHome: (): void => ipcRenderer.send('panel-home'),
  panelClose: (): void => ipcRenderer.send('panel-close'),
  onPanelMoved: (f: (moved: boolean) => void) => { const on = (_e: unknown, moved: boolean) => f(moved); ipcRenderer.on('panel-moved', on); return () => { ipcRenderer.off('panel-moved', on) } },
  onLabelsGone: (f: () => void): void => { ipcRenderer.on('labels-gone', () => f()) },
  onLabelTaken: (f: (at: number[]) => void): void => { ipcRenderer.on('label-taken', (_e, at: number[]) => f(at)) },
  /** again: the same picture in the other language a game can run in. */
  readPicture: (picture: Picture | null, again = false) => ipcRenderer.invoke('read-picture', picture, again) as Promise<Reading & { game?: GameLang }>,
  gameNames: () => ipcRenderer.invoke('game-names') as Promise<GameNames>,
  lootFilter: { state: () => ipcRenderer.invoke('filter-state') as Promise<unknown>, changed: () => ipcRenderer.invoke('filter-changed') as Promise<boolean>, follow: (id: string) => ipcRenderer.invoke('filter-follow', id) as Promise<void>, pick: () => ipcRenderer.invoke('filter-pick') as Promise<string | null>, none: () => ipcRenderer.invoke('filter-none') as Promise<void>, sound: (name: string) => ipcRenderer.invoke('filter-sound', name) as Promise<Uint8Array | null>, pickSound: () => ipcRenderer.invoke('filter-pick-sound') as Promise<string | null>, save: (order: Order) => ipcRenderer.invoke('filter-save', order) as Promise<string | null>, remove: () => ipcRenderer.invoke('filter-remove') as Promise<string | null> },
  gameLines: () => ipcRenderer.invoke('game-lines') as Promise<unknown>,
  gameIs: (game: GameLang): void => ipcRenderer.send('game-is', game),
  onMissed: (f: (why: Missed) => void): void => { ipcRenderer.on('missed', (_e, why) => f(why)) },
  openOfficial: (page: string) => ipcRenderer.send('open-official', page),
  openRepo: (page?: 'releases') => ipcRenderer.send('open-repo', page),
  /** What the form for bugs on GitHub gets. open: opens it in the browser; the app itself sends nothing. */
  report: (item: string | null, data: string, open = false) => ipcRenderer.invoke('report', item, data, open) as Promise<{ text: string; cut: boolean }>,
  openBuilds: (league: string) => ipcRenderer.send('open-builds', league),
  openPage: (site: 'wiki' | 'db' | 'mods', name: string) => ipcRenderer.send('open-page', site, name),
  planner: (how: string) => ipcRenderer.send('planner', how),
  prices: (league: string) => ipcRenderer.invoke('prices', league) as Promise<unknown>,
  onPrices: (f: () => void) => { ipcRenderer.on('prices-changed', () => f()) },
  /** Does the window show something the player follows in the game? It stays open then when they click there. */
  planView: (on: boolean) => ipcRenderer.send('plan-view', on),
  itemShown: (now = false) => ipcRenderer.send('item-shown', now),
  marketPrices: (league: string) => ipcRenderer.invoke('market-prices', league) as Promise<unknown>,
  priceDays: (league: string, id: number) => ipcRenderer.invoke('price-days', league, id) as Promise<unknown>,
  onItemText: (f: (text: string, asked: boolean, then: Go | null) => void) => { ipcRenderer.on('item-text', (_e, t: string, asked: boolean, then?: Go | null) => f(t, asked, then ?? null)) },
  onAction: (f: (a: Go | 'settings') => void) => { ipcRenderer.on('action', (_e, a: Go | 'settings') => f(a)) },
  keys: () => ipcRenderer.invoke('keys') as Promise<{ keys: Keys; taken: KeyAction[] }>,
  options: () => ipcRenderer.invoke('options') as Promise<{ textSize: TextSize; guide: boolean; guideState: GuideState; prices: boolean; listings: boolean; openOnCopy: boolean; pressCopy: boolean; keySearch: boolean; gemLook: boolean; moved: Moved[]; copyThen: CopyThen; clickAway: ClickAway; lang: Lang; terms: Lang; /** null: this copy can't update itself. */ selfUpdate: boolean | null; autoStart: boolean | null }>,
  setOption: (name: string, on: boolean | CopyThen | ClickAway | Lang | TextSize) => ipcRenderer.send('set-option', name, on),
  setKey: (action: KeyAction, keys: string | null, anyway = false) => ipcRenderer.invoke('set-key', action, keys, anyway) as Promise<Picked>,
  resetKeys: () => ipcRenderer.send('reset-keys'),
  pauseKeys: (on: boolean) => ipcRenderer.send('pause-keys', on),
  onKeys: (f: () => void) => { ipcRenderer.on('keys-changed', () => f()) },
  onDemo: (f: () => void) => { ipcRenderer.on('demo', () => f()) },
})
