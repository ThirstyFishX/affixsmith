import { useMemo, useState } from 'preact/hooks'
import { GROUPS, type Action, type Group } from '../core/actions.ts'
import { canBeRare } from '../core/engine.ts'
import { ADVICE } from '../core/features.ts'
import { T, s as plural } from '../core/lang.ts'
import { stuffCrafts, type Gem, type Stuff } from '../core/gems.ts'
import { SECTIONS, notHere, recipeStates, type RecipeState, type Section } from '../core/recipes.ts'
import type { Dataset, Item } from '../core/types.ts'
import { Words } from './advice.tsx'
import { ActionsTab } from './items.tsx'
import { groupName, sectionName } from './names.ts'
import { Art, Back, Price, iconByName, iconOf, shown } from './parts.tsx'
import { PlanTab, type Lab, type Topic } from './plan.tsx'

export type View = 'ways' | Topic | 'items' | 'stuff'
interface Props { ds: Dataset; item: Item; actions: Action[]; lab: Lab; view: View; setView: (v: View, group?: Group) => void; group: Group | undefined; toMarket: (sockets: number) => void }
const TITLE: Record<Exclude<View, 'ways'>, string> = { abyss: T('Abyss planner', 'Abyss planlayıcısı'), vaal: T('Vaal planner', 'Vaal planlayıcısı'), socket: T('Sockets and runes', 'Socket ve rune'), items: T('All crafting items', 'Bütün craft eşyaları'), stuff: T('Gems, Soul Cores and ores', 'Gem, Soul Core ve ore') }
/** The section's step-by-step planner: the text and picture of its button. */
const PLANNER: Partial<Record<Section, [view: Topic, label: string, icon: string]>> = {
  Abyss: ['abyss', T('Pick the bone and omens, see the result', 'Kemiği ve omenleri seç, sonucu gör'), 'Preserved Jawbone'], 'Sockets, runes, quality': ['socket', T('Your sockets and how to add more', 'Socket\'lerin durumu ve açma yolları'), "Artificer's Orb"], 'Last step, risky': ['vaal', T('What happens if I use a Vaal Orb?', 'Vaal Orb atarsam ne olur?'), 'Vaal Orb'],
}

/** All crafting methods in one place; the Abyss, Vaal and socket planners open from their own sections. */
export function MethodsTab(p: Props) {
  const { ds, view, setView } = p
  if (view === 'ways') return <Ways {...p} />
  return <>
    <Back to={T('Craft methods', 'Craft yolları')} on={() => setView('ways')} />
    <h2>{TITLE[view]}</h2>
    {view === 'stuff' ? <StuffCrafts ds={ds} /> : view === 'items' ? <ActionsTab ds={ds} item={p.item} actions={p.actions} start={p.group} lab={p.lab} /> : <PlanTab ds={ds} item={p.item} actions={p.actions} lab={p.lab} topic={view} toRunes={() => setView('items', 'Runes and sockets')} toMarket={p.toMarket} />}
  </>
}

function Ways({ ds, item, actions, setView }: Props) {
  const all = useMemo(() => recipeStates(ds, item, actions), [ds, item, actions]), [open, setOpen] = useState<string | null>(null), [section, setSection] = useState<Section | null>(null)
  const parts = SECTIONS.map((s) => { const list = all.filter((r) => r.recipe.section === s); return { s, free: list.filter((r) => !r.blocked), shut: list.filter((r) => r.blocked) } }).filter((x) => x.free.length + x.shut.length > 0)
  const closed = item.corrupted ? 'Corrupted' : item.mirrored ? 'Mirrored' : item.sanctified ? 'Sanctified' : null, no = parts.filter((x) => !x.free.length), absent = useMemo(() => notHere(item, actions), [item, actions])
  const method = (r: RecipeState) => <Method key={r.recipe.id} ds={ds} r={r} open={open === r.recipe.id} onOpen={() => setOpen(open === r.recipe.id ? null : r.recipe.id)} setView={setView} />
  const part = ({ s, free, shut }: typeof parts[number]) => { const on = section === s, plan = s === 'Sockets, runes, quality' && !canBeRare(item) ? undefined : PLANNER[s]
    return <div class={`sect ${on ? 'open' : ''}`}><button aria-expanded={on} onClick={() => { setSection(on ? null : s); setOpen(null) }}><span class="text"><b>{sectionName(s)}</b><small>{ASK[s]}</small></span><span class="num">{free.length ? T(`${free.length} way${plural(free.length)}`, `${free.length} yol`) : ''}</span><i class="chev" /></button>
      {on && <>
        {plan && free.length > 0 && <button class="planner" onClick={() => setView(plan[0])}><Art class="ico" a={iconByName(ds, plan[2])} /><span class="text">{plan[1]}</span><i class="chev right" /></button>}
        {free.map(method)}
        {shut.length > 0 && (free.length ? <details class="more"><summary>{T('Not right now', 'Şu an olmayanlar')} ({shut.length})</summary>{shut.map(method)}</details> : shut.map(method))}</>}</div> }
  return <>
    <h2>{T('What do you want to do?', 'Ne yapmak istiyorsun?')}</h2>
    {closed && <p class="hint">{T(`This item is ${closed}: no more normal crafting. `, `Item ${closed}: normal craft kapandı. `)}{no.length < parts.length ? T('What you can still do is below.', 'Hâlâ yapılabilenler aşağıda.') : T('There\'s nothing left to do.', 'Yapılabilecek bir şey kalmadı.')}</p>}
    {parts.filter((x) => x.free.length).map(part)}
    {no.length > 0 && <details class="more shut"><summary>{T(`Not possible on this item right now (${no.length} section${plural(no.length)})`, `Bu iteme şu an yapılamayanlar (${no.length} bölüm)`)}</summary>{no.map(part)}</details>}
    {absent.length > 0 && <p class="hint">{T("This item type doesn't take: ", 'Bu item türünde olmayanlar: ')}{absent.map((x, i) => <>{i > 0 && ', '}<b>{groupName(x.group)[0]}</b> ({x.for})</>)}.</p>}
    <button class="planner" onClick={() => setView('stuff')}><Art class="ico" a={iconByName(ds, 'Uncut Skill Gem (Level 20)')} /><span class="text">{T('Level a gem to 20, craft on gems and Soul Cores', "Gem'i level 20 yap, gem ve Soul Core craft'la")}</span><i class="chev right" /></button>
    <p class="acts"><button class="link" onClick={() => setView('items')}>{T('List every crafting item', 'Bütün craft eşyalarını tek tek göster')}</button></p>
    {!ADVICE && <Words />}
  </>
}
/** Crafts on things that aren't gear: all of them, or only those for the thing that was copied. */
export function StuffCrafts({ ds, kind = null, gem = null }: { ds: Dataset; kind?: Stuff | null; gem?: Gem | null }) {
  const [open, setOpen] = useState<string | null>(null)
  return <>{stuffCrafts(kind, gem).map((r) => <Method key={r.recipe.id} ds={ds} r={r} open={open === r.recipe.id} onOpen={() => setOpen(open === r.recipe.id ? null : r.recipe.id)} />)}</>
}
/** The situation each section is for, in the player's words. */
const ASK: Record<Section, string> = {
  'Make it Magic': T('I have a Normal one, or a Magic one with a free slot', 'Elimde beyaz ya da bir yeri boş Magic olan var'),
  'Make it Rare': T('I have a Normal or Magic item', 'Elimde beyaz ya da Magic item var'), 'Add a mod': T('There\'s a free slot and I want a good mod', 'Boş yer var, iyi bir mod istiyorum'), 'Replace a bad mod': T('One of the mods is useless', 'Bir mod işe yaramıyor'), Abyss: T('I want to pick the mod myself from three options', 'Modu üç seçenek arasından kendim seçmek istiyorum'),
  'Guarantee and lock': T('I want to keep a good mod or see the result first', 'İyi modu korumak ya da sonucu önceden görmek istiyorum'), 'Sockets, runes, quality': T('I want it stronger without using a mod slot', 'Mod yeri harcamadan güçlendirmek istiyorum'), 'Last step, risky': T('It\'s finished, I want more, and I\'m fine if it bricks', 'Item bitti, daha da güçlensin; bozulursa kabul'),
}
const RISK = { none: T('No risk', 'Risk yok'), low: T('Low risk', 'Az riskli'), medium: T('Medium risk', 'Orta riskli'), high: T('High risk', 'Çok riskli') }
function Method({ ds, r, open, onOpen, setView }: { ds: Dataset; r: RecipeState; open: boolean; onOpen: () => void; setView?: Props['setView'] }) {
  const { recipe } = r, icon = recipe.steps.flatMap((s) => [...s.use, ...(s.omens ?? [])]).map((n) => iconByName(ds, n)).find(Boolean) ?? (r.actions[0] ? iconOf(ds, r.actions[0]) : iconByName(ds, 'Uncut Spirit Gem (Level 20)')), group = r.actions[0]?.group
  return <div class={`fam act ${r.blocked ? 'off' : ''} ${open ? 'open' : ''}`}>
    <button class="head" aria-expanded={open} onClick={onOpen}><Art class="ico cell" a={icon} /><span class="text"><b class="plain">{recipe.name}</b><small>{r.blocked ? T(`Not right now: ${r.blocked}`, `Şu an olmaz: ${r.blocked}`) : recipe.what}</small></span><span class={`risk r-${recipe.risk}`}>{RISK[recipe.risk]}</span><i class="chev" /></button>
    {open && <div class="body">
      {r.blocked && <p>{recipe.what}</p>}
      <p><b>{T('When:', 'Ne zaman:')}</b> {recipe.when}</p>
      <ol class="steps">{recipe.steps.map((s) => <li><p>{s.text}</p>{(s.use.length > 0 || !!s.omens?.length) && <div class="chips">{[...(s.omens ?? []), ...s.use].map((n) => <span class="chip flatc" title={ds.currencies[n]?.d} lang="en"><Art class="ico" a={iconByName(ds, n)} />{shown(n).replace('Omen of ', '')}<Price names={[n]} /></span>)}</div>}</li>)}</ol>
      <p class="acts">{setView && recipe.planner && <button class="chip" onClick={() => setView(recipe.planner!)}>{T('Plan and try it step by step', 'Adım adım planla ve dene')}</button>}{setView && group && GROUPS.includes(group) && <button class="chip" onClick={() => setView('items', group)}>{T('See the items', 'Eşyalarını gör')}</button>}</p>
    </div>}
  </div>
}
