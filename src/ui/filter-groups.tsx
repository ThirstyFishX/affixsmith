import { useMemo, useState } from 'preact/hooks'
import { T, s as plural } from '../core/lang.ts'
import { blocksOf, changed, groupsOf, type Change, type Group, type Look } from '../core/loot-filter.ts'
import { finder } from '../core/turkish-names.ts'
import { Label, LookEditor, Shown, SoundName } from './look-editor.tsx'
import { shown } from './parts.tsx'

/** What a group asks of an item, in words. */
const ASKS = (key: string): string => ({ AreaLevel: T('Area level', 'Bölge seviyesi'), ItemLevel: T('Item level', 'Item seviyesi'), StackSize: T('Stack', 'Yığın'), Rarity: 'Rarity', Quality: 'Quality', Sockets: 'Sockets', WaystoneTier: 'Tier', GemLevel: T('Gem level', 'Gem seviyesi'), UnidentifiedItemTier: T('Unidentified tier', 'Unidentified tier'), Corrupted: 'Corrupted', TwiceCorrupted: T('Corrupted twice', 'İki kez corrupted'), Mirrored: 'Mirrored', Identified: T('Identified', 'Tanımlı'), AnyEnchantment: T('Enchanted', 'Enchant\'lı'), HasExplicitMod: 'Mod', Width: T('Width', 'En'), Height: T('Height', 'Boy') })[key] ?? key.replace(/(?<=[a-z])(?=[A-Z])/g, ' ')
const SIGN: Record<string, string> = { '>=': '≥ ', '<=': '≤ ', '>': '> ', '<': '< ', '!': '≠ ', '!=': '≠ ', '!==': '≠ ' }
const asks = (g: Group): string => g.asks.map((t) => (t.args.length === 1 && /^(?:true|false)$/i.test(t.args[0]!) ? (/^true$/i.test(t.args[0]!) ? ASKS(t.key) : T(`not ${ASKS(t.key)}`, `${ASKS(t.key)} değil`)) : `${ASKS(t.key)} ${SIGN[t.op] ?? ''}${t.args.slice(0, 3).join(', ')}${t.args.length > 3 ? '…' : ''}`)).join(' · ')
/** What the group goes by on the screen: the item that was searched for, if it's in there. */
const titleOf = (g: Group, find: ReturnType<typeof finder>): string => (g.names.length ? shown((find.empty ? null : g.names.find((n) => find(n) || find(shown(n)))) ?? g.names[0]!) : g.classes[0] ?? T('Any item', 'Her item'))
const MANY = 40

/** The groups of the player's own filter, chapter by chapter. A change goes into the app's copy, in the place where the group stands, so the order its author gave it still counts. */
export function FilterGroups({ text, changes, set, sounds, more, alone }: { text: string; changes: Record<string, Change>; set: (c: Record<string, Change>) => void; sounds: string[]; more: () => void; /** Gives one item of a group a look of its own. Null if that isn't possible for it. */ alone: (n: string) => (() => void) | null }) {
  const groups = useMemo(() => groupsOf(blocksOf(text)), [text]), [q, setQ] = useState(''), [part, setPart] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null), [all, setAll] = useState(false)
  const find = useMemo(() => finder(q), [q]), mine = groups.filter((g) => Object.hasOwn(changes, g.key)), lost = Object.keys(changes).length - mine.length
  const parts = useMemo(() => { const m = new Map<string, Group[]>(); for (const g of groups) { const k = g.part || g.classes[0] || T('Everything else', 'Geri kalanlar'); (m.get(k) ?? m.set(k, []).get(k)!).push(g) } return [...m] }, [groups])
  const hits = useMemo(() => { const low = q.trim().toLowerCase(); return find.empty ? [] : groups.filter((g) => find(g.part, ...g.classes) || g.names.some((n) => find(n) || find(shown(n)) || (n.length > 3 && low.includes(n.toLowerCase())))) }, [groups, q])
  const put = (g: Group, c: Change | undefined) => { const { [g.key]: _, ...rest } = changes; set(c === undefined ? rest : { ...rest, [g.key]: c }) }
  const change = (g: Group, now: Look | null) => { if (!now) { put(g, g.show ? null : undefined); return } const c = changed(g.look, now); put(g, g.show && !Object.keys(c).length ? undefined : c) }
  const row = (g: Group, where = '') => {
    const has = Object.hasOwn(changes, g.key), c = changes[g.key], on = has ? c !== null : g.show, look: Look = { ...g.look, ...(has ? c : null) }, title = titleOf(g, find), id = where + g.key, at = open === id
    return <div key={g.key} class={`lf-item ${at ? 'open' : ''}`}>
      <div class="lf-row on"><button class="lf-main lf-wide" aria-expanded={at} onClick={() => setOpen(at ? null : id)}><i class="chev" /><span class={`text ${on ? '' : 'dim'}`}><Label name={title} look={{ ...look, size: Math.min(look.size, 34) }} />{g.names.length > 1 && <em> +{g.names.length - 1}</em>}<small lang="en">{[g.names.length ? '' : g.classes.slice(1, 3).join(', '), asks(g)].filter(Boolean).join(' · ') || T('always', 'her zaman')}</small></span><span class={`lf-mark ${has ? 'lf-mine' : ''}`}>{on ? (look.sound ? <SoundName of={look.sound} /> : T('no sound', 'ses yok')) : T('hidden', 'gizli')}</span></button>
        {has ? <button class="icon" title={T('Back to how your filter has it', 'Filtrendeki haline dön')} aria-label={T(`Undo ${title}`, `${title} geri al`)} onClick={() => put(g, undefined)}><svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button> : <span class="icon" />}</div>
      {at && <><div class="lf-edit top"><Shown name={title} on={on} set={(x) => change(g, x ? g.look : null)} locked={g.quest && on} /></div>
        {on && <LookEditor name={title} look={look} sounds={sounds} set={(l) => change(g, l)} more={more} />}
        {g.names.length > 1 && <div class="lf-names">{g.names.slice(0, 60).map((n) => { const go = alone(n); return go ? <button class="chip" title={T('Give only this one a look and a sound of its own', 'Yalnızca buna kendi görünümünü ve sesini ver')} onClick={go}>{shown(n)}</button> : <span class="chip still">{n}</span> })}{g.names.length > 60 && <span class="chip still">+{g.names.length - 60}</span>}</div>}</>}
    </div>
  }
  const some = (list: Group[]) => <>{(all ? list : list.slice(0, MANY)).map((g) => row(g))}{list.length > MANY && !all && <button class="lf-more" onClick={() => setAll(true)}>{T(`Show all ${list.length}`, `${list.length} tanesini de göster`)}</button>}</>
  const go = (k: string | null) => { setPart(k); setOpen(null); setAll(false) }
  return <>
    <h3>{T('The groups of your filter', 'Filtrenin grupları')} <small>{groups.length}</small></h3>
    <input class="find" type="search" placeholder={T('Search: Divine Orb, Waystones, Uniques, Jewels', 'Ara: Divine Orb, Waystones, Uniques, Jewels')} aria-label={T('Search your filter', 'Filtrende ara')} value={q} onInput={(e) => { setQ(e.currentTarget.value); setOpen(null); setAll(false) }} />
    {lost > 0 && <p class="hint">{T(`${lost} of your changes ${lost === 1 ? "doesn't" : "don't"} fit this filter and ${lost === 1 ? 'waits' : 'wait'} for the other one.`, `${lost} değişikliğinin bu filtrede yeri yok, öbür filtren için bekliyor.`)}</p>}
    {!find.empty ? <div class="lf-list">{hits.length ? some(hits) : <p class="hint">{T('Your filter has no group like that.', 'Filtrende böyle bir grup yok.')}</p>}</div> : <>
      {mine.length > 0 && <><h3>{T('Changed by you', 'Değiştirdiklerin')} <small>{mine.length}</small></h3><div class="lf-list">{mine.map((g) => row(g, 'mine '))}</div><h3>{T('Chapters', 'Bölümler')} <small>{parts.length}</small></h3></>}
      <div class="lf-list">{parts.map(([k, list]) => <div key={k} class="lf-part"><button class="lf-main lf-wide" aria-expanded={part === k} onClick={() => go(part === k ? null : k)}><i class="chev" /><span class="text"><span lang="en">{k}</span></span><span class="lf-mark">{T(`${list.length} group${plural(list.length)}`, `${list.length} grup`)}</span></button>{part === k && <div class="lf-in">{some(list)}</div>}</div>)}</div></>}
  </>
}
