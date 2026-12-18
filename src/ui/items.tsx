import { useMemo, useState } from 'preact/hooks'
import { GROUPS, type Action, type Group, type Outcome } from '../core/actions.ts'
import { families, type Roll } from '../core/engine.ts'
import { T, percent, s as plural } from '../core/lang.ts'
import { GONE_OMENS } from '../core/outcome.ts'
import { canTry } from '../core/simulate.ts'
import type { Dataset, Item } from '../core/types.ts'
import { groupName } from './names.ts'
import { Art, ModLine, Options, Price, Tile, clean, iconByName, iconOf, pct, shown, topTier } from './parts.tsx'
import type { Lab } from './plan.tsx'

/* Every crafting item one by one: what it does, how omens change it, what it can give. */
/** One well-known item per group stands for it. */
const GROUP_ICON: Record<Group, string> = {
  'Basic orbs': 'Exalted Orb', Essence: 'Greater Essence of the Body', Alloy: 'Sovereign Alloy', 'Delirium (Emotion)': 'Liquid Paranoia', 'Abyss (Desecration)': 'Preserved Jawbone', Forgemark: 'Crimson Iron',
  'Runes and sockets': 'Greater Iron Rune', 'Breach and quality': 'Flesh Catalyst', 'Vaal (Corrupted)': 'Vaal Orb', 'Bench and Anvil': 'Liquid Verisium', Other: 'Divine Orb',
}

const GRADE = ['Perfect', 'Greater', '', 'Lesser']
/** Runes: the grades of one family side by side, strongest first; other groups keep the game's order. */
const runeKey = (n: string) => { const m = /^(Perfect|Greater|Lesser) (.+)$/.exec(n); return `${m?.[2] ?? n}|${GRADE.indexOf(m?.[1] ?? '')}` }

export function ActionsTab({ ds, item, actions, start, lab }: { ds: Dataset; item: Item; actions: Action[] } & { start: Group | undefined; lab: Lab }) {
  const [openId, setOpen] = useState<string | null>(null)
  const [group, setGroup] = useState<Group>(start ?? 'Basic orbs')
  const [q, setQ] = useState('')
  const all = useMemo(() => actions.map((a) => ({ a, o: a.run(item) })).filter((x) => !x.o.irrelevant), [item, actions])
  const count = (g: Group) => all.filter((x) => x.a.group === g && !x.o.blocked).length
  const tabs = GROUPS.filter((g) => all.some((x) => x.a.group === g))
  const now = tabs.includes(group) ? group : tabs[0]
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = all.filter(({ a, o }) => words.length ? words.every((w) => `${shown(a.name)} ${o.effect} ${o.sure.map((m) => m.x).join(' ')}`.toLowerCase().includes(w)) : a.group === now)
  if (now === 'Runes and sockets' || words.length) list.sort((x, y) => Number(x.a.id.startsWith('rune:')) - Number(y.a.id.startsWith('rune:')) || (x.a.id.startsWith('rune:') ? runeKey(x.a.name).localeCompare(runeKey(y.a.name)) : 0))
  const usable = list.filter((x) => !x.o.blocked), blocked = list.filter((x) => x.o.blocked)
  return <>
    <div class="tools"><input type="search" placeholder={T('Search orbs, runes, effects: chaos, cast speed…', 'Orb, rün veya etki ara: chaos, cast speed…')} value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
    {!words.length && <div class="tiles">{tabs.map((g) => <Tile icon={iconByName(ds, GROUP_ICON[g])} label={groupName(g)[0]} title={groupName(g)[1]} count={count(g)} on={g === now} off={!count(g)} onClick={() => { setGroup(g); setOpen(null) }} />)}</div>}
    {usable.map(({ a, o }) => <ActionRow key={a.id} ds={ds} item={item} a={a} base={o} open={openId === a.id} onOpen={() => setOpen(openId === a.id ? null : a.id)} lab={lab} />)}
    {!list.length && <p class="empty">{T('No crafting items match your search.', 'Aramana uyan craft eşyası yok.')}</p>}
    {blocked.length > 0 && <><h3>{T('Can\'t be used right now', 'Şu an kullanılamaz')} ({blocked.length})</h3>
      {blocked.map(({ a, o }) => <div class="line off"><Art class="ico" a={iconOf(ds, a)} /><span class="text">{shown(a.name)}</span><span class="why">{o.blocked}</span></div>)}</>}
  </>
}
function ActionRow({ ds, item, a, base, open, onOpen, lab }: { ds: Dataset; item: Item; a: Action; base: Outcome; open: boolean; onOpen: () => void; lab: Lab }) {
  const [omens, setOmens] = useState<ReadonlySet<string>>(new Set())
  const o = useMemo(() => (open && omens.size ? a.run(item, omens) : base), [item, a, omens, open, base])
  const flip = (n: string) => setOmens((s) => {
    const next = new Set(s)
    if (next.delete(n)) return next
    // Sinistral and Dextral make no sense together: picking one drops the other.
    const other = n.includes('Sinistral') ? n.replace('Sinistral', 'Dextral') : n.replace('Dextral', 'Sinistral')
    if (other !== n) next.delete(other)
    return next.add(n)
  })
  const summary = base.sure.length ? [...new Set(base.sure.map((m) => m.x.replace(/\n/g, ' / ')))].join(T('  or  ', '  veya  ')) : base.effect
  return (
    <div class={`fam act ${open ? 'open' : ''}`}>
      <button class="head" onClick={onOpen} aria-expanded={open}><Art class="ico cell" a={iconOf(ds, a)} /><span class="text"><span class="game-text gold" lang="en">{shown(a.name)}</span><small>{summary}</small></span><Price names={[a.name]} /><i class="chev" /></button>
      {open && <div class="body">
        {a.omens.length > 0 && <div class="chips">{a.omens.map((n) => <button class={`chip ${omens.has(n) ? 'on' : ''}`} title={ds.currencies[n]?.d} onClick={() => flip(n)}><Art class="ico" a={ds.currencies[n]?.a} />{shown(n).replace('Omen of ', '')}{GONE_OMENS.has(n) ? <small>{T('no longer drops', 'artık düşmüyor')}</small> : <Price names={[n]} />}</button>)}</div>}
        {o.blocked ? <p class="warn">{T('Can\'t be used with this omen: ', 'Bu omen ile kullanılamaz: ')}{o.blocked}</p> : <>
          {omens.size > 0 && <p class="total">{T('Total ', 'Toplam ')}<Price names={[a.name, ...omens]} /></p>}
          {o.effect !== summary && <p>{o.effect}</p>}
          {o.sure.length > 0 && <><h4>{T('Guaranteed mod', 'Garanti gelen mod')}</h4>{o.sure.map((m) => <div class={`mod ${m.t}`}><span class="tag">{m.t === 'p' ? 'P' : 'S'}</span><span class="text" lang="en">{m.x.replace(/\n/g, ' / ')}</span><span class="num">{o.sure.length > 1 ? T(`1 of ${o.sure.length}`, 'biri') : percent(100)}</span></div>)}</>}
          {o.gives.length > 0 && <><h4>{a.id.startsWith('rune:') ? T('What it gives', 'Verdiği etki') : T('Upgraded enchantment', 'Yükselen enchantment')}</h4>{o.gives.map((l) => <div class="rune">{l}</div>)}</>}
          {o.changes.length > 0 && <><h4>{T('Affected mods', 'Etkilenen modlar')}</h4>{o.changes.map((c) => <div class={`mod ${c.mod.affix ?? ''}`}><span class="tag">{c.mod.affix === 'p' ? 'P' : 'S'}</span><span class="text">{clean(c.mod.lines.join(' / '))}<small class="to">→ {c.to}</small></span></div>)}</>}
          {o.removes.length > 0 && <><h4>{a.name.endsWith('Flux') ? T('Mod it can convert', 'Dönüşebilecek mod') : T('Mods you could lose', 'Silinebilecek modlar')}</h4>{o.removes.map((r) => <ModLine mod={r.mod} right={pct(r.p)} />)}</>}
          {o.adds.length > 0 && <TopRolls rolls={o.adds} ds={ds} item={item} />}
          {o.options.length > 0 && <Options mods={o.options} title={a.group === 'Abyss (Desecration)' ? T('Desecration-only mods', 'Desecration\'a özel modlar') : a.name === 'Vaal Orb' ? T('Possible corruption enchantments', 'Olası corruption enchantment\'ları') : T('Possible mods', 'Gelebilecek modlar')} />}
        </>}
        {o.notes.filter((n) => n.sure).map((n) => <p class="note">{n.text}</p>)}
        {o.notes.some((n) => !n.sure) && <details class="doubt"><summary>{T('Not verified', 'Kesin olmayan bilgiler')}</summary>{o.notes.filter((n) => !n.sure).map((n) => <p class="note unsure">{n.text}</p>)}</details>}
        {!o.blocked && canTry(a, omens, item) && <button class="primary" onClick={() => lab.run(a, omens)}>{T('Try it', 'Denemede at')}</button>}
        {ds.currencies[a.name] && <p class="game">{T('Game text: ', 'Oyun metni: ')}{ds.currencies[a.name]!.d.replace(/\n/g, ' ')}</p>}
      </div>}
    </div>
  )
}

function TopRolls({ rolls, ds, item }: { rolls: Roll[]; ds: Dataset; item: Item }) {
  const [all, setAll] = useState(false)
  const list = useMemo(() => families(ds, item, rolls.map((r) => r.mod), rolls), [rolls])
  return <><h4>{T(`Possible mods (${list.length} type${plural(list.length)})`, `Gelebilecek modlar (${list.length} tür)`)}</h4>
    {(all ? list : list.slice(0, 8)).map((f) => <div class={`mod ${f.affix}`}><span class="tag">{f.affix === 'p' ? 'P' : 'S'}</span><span class="text" lang="en">{f.label}<small lang={T('en', 'tr')}>{topTier(f)}</small></span><span class="num">{pct(f.p)}</span></div>)}
    {list.length > 8 && <button class="link" onClick={() => setAll(!all)}>{all ? T('Show less', 'Daha az göster') : T(`Show all (${list.length})`, `Tümünü göster (${list.length})`)}</button>}</>
}
