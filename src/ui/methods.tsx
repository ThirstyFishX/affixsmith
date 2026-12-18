import { useMemo, useState } from 'preact/hooks'
import { GROUPS, type Action, type Group } from '../core/actions.ts'
import { T } from '../core/lang.ts'
import { SECTIONS, recipeStates, type RecipeState, type Section } from '../core/recipes.ts'
import type { Dataset, Item } from '../core/types.ts'
import { ActionsTab } from './items.tsx'
import { sectionName } from './names.ts'
import { Art, Back, Price, iconByName, iconOf, shown } from './parts.tsx'
import { PlanTab, type Lab, type Topic } from './plan.tsx'

export type View = 'ways' | Topic | 'items'
interface Props { ds: Dataset; item: Item; actions: Action[]; lab: Lab; view: View; setView: (v: View, group?: Group) => void; group: Group | undefined; toMarket: (sockets: number) => void }
const TITLE: Record<Exclude<View, 'ways'>, string> = { abyss: 'Abyss planlayıcısı', vaal: 'Vaal planlayıcısı', socket: 'Soket ve rün', items: 'Bütün craft eşyaları' }
/** Bölümün adım adım planlayıcısı: düğmenin yazısı ve resmi. */
const PLANNER: Partial<Record<Section, [view: Topic, label: string, icon: string]>> = {
  Abyss: ['abyss', 'Kemiği ve omenleri seç, sonucu gör', 'Preserved Jawbone'], 'Sockets, runes, quality': ['socket', 'Soketlerin durumu ve açma yolları', "Artificer's Orb"], 'Last step, risky': ['vaal', 'Vaal Orb atarsam ne olur?', 'Vaal Orb'],
}

/** Bütün craft yöntemleri tek yerde; Abyss, Vaal ve soketin planlayıcıları kendi bölümlerinden açılır. */
export function MethodsTab(p: Props) {
  const { ds, view, setView } = p
  if (view === 'ways') return <Ways {...p} />
  return <>
    <Back to={T('Craft methods', 'Craft yolları')} on={() => setView('ways')} />
    <h2>{TITLE[view]}</h2>
    {view === 'items' ? <ActionsTab ds={ds} item={p.item} actions={p.actions} start={p.group} lab={p.lab} /> : <PlanTab ds={ds} item={p.item} actions={p.actions} lab={p.lab} topic={view} toRunes={() => setView('items', 'Runes and sockets')} toMarket={p.toMarket} />}
  </>
}

function Ways({ ds, item, actions, setView }: Props) {
  const all = useMemo(() => recipeStates(ds, item, actions), [ds, item, actions]), [open, setOpen] = useState<string | null>(null), [section, setSection] = useState<Section | null>(null)
  const parts = SECTIONS.map((s) => { const list = all.filter((r) => r.recipe.section === s); return { s, free: list.filter((r) => !r.blocked), shut: list.filter((r) => r.blocked) } }).filter((x) => x.free.length + x.shut.length > 0)
  const closed = item.corrupted ? 'Corrupted' : item.mirrored ? 'Mirrored' : item.sanctified ? 'Sanctified' : null, no = parts.filter((x) => !x.free.length)
  const method = (r: RecipeState) => <Method key={r.recipe.id} ds={ds} r={r} open={open === r.recipe.id} onOpen={() => setOpen(open === r.recipe.id ? null : r.recipe.id)} setView={setView} />
  const part = ({ s, free, shut }: typeof parts[number]) => { const on = section === s, plan = PLANNER[s]
    return <div class={`sect ${on ? 'open' : ''}`}><button aria-expanded={on} onClick={() => { setSection(on ? null : s); setOpen(null) }}><span class="text"><b>{sectionName(s)}</b><small>{ASK[s]}</small></span><span class="num">{free.length ? `${free.length} yol` : ''}</span><i class="chev" /></button>
      {on && <>
        {plan && free.length > 0 && <button class="planner" onClick={() => setView(plan[0])}><Art class="ico" a={iconByName(ds, plan[2])} /><span class="text">{plan[1]}</span><i class="chev right" /></button>}
        {free.map(method)}
        {shut.length > 0 && (free.length ? <details class="more"><summary>Şu an olmayanlar ({shut.length})</summary>{shut.map(method)}</details> : shut.map(method))}</>}</div> }
  return <>
    <h2>Ne yapmak istiyorsun?</h2>
    {closed && <p class="hint">Item {closed}: normal craft kapandı. {no.length < parts.length ? 'Hâlâ yapılabilenler aşağıda.' : 'Yapılabilecek bir şey kalmadı.'}</p>}
    {parts.filter((x) => x.free.length).map(part)}
    {no.length > 0 && <details class="more shut"><summary>Bu iteme şu an yapılamayanlar ({no.length} bölüm)</summary>{no.map(part)}</details>}
    <p class="acts"><button class="link" onClick={() => setView('items')}>Bütün craft eşyalarını tek tek göster</button></p>
  </>
}
/** Bölümün hangi duruma uyduğu, oyuncunun ağzından. */
const ASK: Record<Section, string> = {
  'Make it Rare': 'Elimde beyaz ya da Magic item var', 'Add a mod': 'Boş yer var, iyi bir mod istiyorum', 'Replace a bad mod': 'Bir mod işe yaramıyor', Abyss: 'Modu üç seçenek arasından kendim seçmek istiyorum',
  'Guarantee and lock': 'İyi modu korumak ya da sonucu önceden görmek istiyorum', 'Sockets, runes, quality': 'Mod yeri harcamadan güçlendirmek istiyorum', 'Last step, risky': 'Item bitti, daha da güçlensin; bozulursa kabul',
}
const RISK = { none: 'Risk yok', low: 'Az riskli', medium: 'Orta riskli', high: 'Çok riskli' }
function Method({ ds, r, open, onOpen, setView }: { ds: Dataset; r: RecipeState; open: boolean; onOpen: () => void; setView: Props['setView'] }) {
  const { recipe } = r, icon = recipe.steps.flatMap((s) => [...s.use, ...(s.omens ?? [])]).map((n) => iconByName(ds, n)).find(Boolean) ?? iconOf(ds, r.actions[0]!), group = r.actions[0]?.group
  return <div class={`fam act ${r.blocked ? 'off' : ''} ${open ? 'open' : ''}`}>
    <button class="head" aria-expanded={open} onClick={onOpen}><Art class="ico cell" a={icon} /><span class="text"><b class="plain">{recipe.name}</b><small>{r.blocked ? `Şu an olmaz: ${r.blocked}` : recipe.what}</small></span><span class={`risk r-${recipe.risk}`}>{RISK[recipe.risk]}</span><i class="chev" /></button>
    {open && <div class="body">
      {r.blocked && <p>{recipe.what}</p>}
      <p><b>Ne zaman:</b> {recipe.when}</p>
      <ol class="steps">{recipe.steps.map((s) => <li><p>{s.text}</p>{(s.use.length > 0 || !!s.omens?.length) && <div class="chips">{[...(s.omens ?? []), ...s.use].map((n) => <span class="chip flatc" title={ds.currencies[n]?.d} lang="en"><Art class="ico" a={iconByName(ds, n)} />{shown(n).replace('Omen of ', '')}<Price names={[n]} /></span>)}</div>}</li>)}</ol>
      <p class="acts">{recipe.planner && <button class="chip" onClick={() => setView(recipe.planner!)}>Adım adım planla ve dene</button>}{group && GROUPS.includes(group) && <button class="chip" onClick={() => setView('items', group)}>Eşyalarını gör</button>}</p>
    </div>}
  </div>
}
