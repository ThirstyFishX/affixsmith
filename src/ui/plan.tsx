import { useMemo, useState } from 'preact/hooks'
import { augmentBoosters, bonesFor, canVaalSocket, interactions, lordOf, lordsWork, omensOf, stageOf, twoEnchants, vaalChecklist, type Plan, type Stage } from '../core/abyss.ts'
import { maxSockets } from '../core/actions-more.ts'
import type { Action } from '../core/actions.ts'
import { ARMOURS, WEAPONS } from '../core/engine.ts'
import { vaalOutcomes, type VaalOutcome } from '../core/simulate.ts'
import { resolveSockets } from '../core/sockets.ts'
import { LORDS } from '../core/sources.ts'
import type { Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { Art, ModLine, Price, flat, iconByName, pct, shown, side } from './parts.tsx'

export interface Lab {
  /** Eşyayı denemede uygular. */
  run: (a: Action, omens?: ReadonlySet<string>) => void
  /** null: sonucu rastgele seç. */
  vaal: (o: VaalOutcome | null) => void
  options: (m: ItemMod) => ModDef[]
  choose: (m: ItemMod, def: ModDef) => void
  reroll: (m: ItemMod) => void
  rerolled: (m: ItemMod) => boolean
}
export type Topic = 'abyss' | 'vaal' | 'socket'
type Props = { ds: Dataset; item: Item; actions: Action[]; lab: Lab; topic: Topic; toRunes: () => void; toMarket: (sockets: number) => void }

export function PlanTab(p: Props) { return p.topic === 'abyss' ? <Abyss {...p} /> : p.topic === 'vaal' ? <Vaal {...p} /> : <Sockets {...p} /> }

const STAGES: [string, Stage[]][] = [['Make it Rare', ['rare']], ['Kemik at', ['ready', 'mark']], ['Modu aç', ['reveal']], ['Beğenmezsen sil', ['done']]]
const ORDER: Stage[] = ['rare', 'ready', 'reveal', 'done']
const STAGE_TEXT: Record<Stage, string> = {
  unfit: 'Bu item desecrate edilemez.', locked: 'Item kilitli (corrupted, sanctified, mirrored veya unidentified); kemik atılamaz.',
  rare: 'Kemik yalnızca Rare iteme atılır. Önce Regal Orb veya Orb of Alchemy.', ready: 'Hazır: kemiği ve omenleri seç, sonucu aşağıda gör.',
  mark: 'İşaret yerinde: atacağın kemik yalnızca onu siler.', reveal: 'Kapalı mod var: Well of Souls\'ta üç seçenekten birini seç.', done: 'Desecrated mod yerinde. İkinci kemik için önce bunu silmen gerekir.',
}

function Abyss({ ds, item, actions, lab }: Props) {
  const stage = stageOf(item), bones = bonesFor(item)
  const [bone, setBone] = useState<string | null>(null)
  const [plan, setPlan] = useState<Plan>({ side: null, lord: null, echoes: false, putrefaction: false })
  const [wish, setWish] = useState<ModDef | null>(null)
  const [q, setQ] = useState('')
  const get = (n: string) => actions.find((a) => a.name === n)
  // Seçim yapılmadıysa bu iteme atılabilen en güçlü kemik. Altered özel bir yol olduğu için kendiliğinden seçilmez.
  const plain = bones.filter((b) => !b.startsWith('Altered')), best = [...plain].reverse().find((b) => !get(b)?.run(item).blocked) ?? plain.at(-1)!
  const a = get(bone && bones.includes(bone) ? bone : best)
  const omens = useMemo(() => omensOf(plan), [plan])
  const o = useMemo(() => a?.run(item, omens) ?? null, [a, item, omens])
  const every = useMemo(() => a?.run(item)?.options ?? [], [a, item])
  if (stage === 'unfit' || !a || !o) return <p class="empty">{STAGE_TEXT.unfit}</p>
  const hidden = item.mods.filter((m) => m.desecrated && m.pending)
  const at = ORDER.indexOf(stage === 'mark' ? 'ready' : stage)
  const set = (x: Partial<Plan>) => { setWish(null); setPlan((p) => ({ ...p, ...x })) }
  /** Bir mod seçince havuzu en çok daraltan omenleri kendisi kurar. */
  const aim = (m: ModDef) => {
    if (wish === m) { set({ side: null, lord: null }); return }
    setWish(m)
    setPlan((p) => ({ ...p, side: m.t, lord: lordsWork(item) ? lordOf(m) : null, putrefaction: false }))
  }
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = (wish ? every : o.options).filter((m) => words.every((w) => `${m.x} ${m.n}`.toLowerCase().includes(w)))
  const omen = (name: string, label: string, on: boolean, flip: () => void) => <button class={`chip ${on ? 'on' : ''}`} aria-pressed={on} title={ds.currencies[name]?.d} onClick={flip}><Art class="ico" a={ds.currencies[name]?.a} />{label}<Price names={[name]} /></button>
  const canBone = stage === 'ready' || stage === 'mark'
  return <>
    <ol class="track">{STAGES.map(([t, on], i) => <li class={on.includes(stage) ? 'now' : i < at ? 'past' : ''}>{t}</li>)}</ol>
    <p class="lead2">{STAGE_TEXT[stage]}</p>

    {hidden[0] && <Well key={item.mods.indexOf(hidden[0])} ds={ds} mod={hidden[0]} lab={lab} title={`Kapalı ${side(hidden[0].affix)}`} />}
    {hidden.length > 1 && <p class="hint mid">Sırada {hidden.length - 1} kapalı mod daha var. Her seçimin, aynı türden modu sonrakilerden çıkarır.</p>}

    {canBone && <>
      <h3>1. Kemik</h3>
      <div class="chips">{bones.map((b) => { const bad = get(b)?.run(item).blocked; return <button class={`chip ${b === a.name ? 'on' : ''}`} disabled={!!bad} title={bad ?? ds.currencies[b]?.d} onClick={() => setBone(b)}><Art class="ico" a={ds.currencies[b]?.a} />{shown(b).split(' ')[0]}<Price names={[b]} /></button> })}</div>
      <h3>2. Omenler</h3>
      <div class="chips">
        {omen('Omen of Sinistral Necromancy', 'Yalnız prefix', plan.side === 'p', () => set({ side: plan.side === 'p' ? null : 'p' }))}
        {omen('Omen of Dextral Necromancy', 'Yalnız suffix', plan.side === 's', () => set({ side: plan.side === 's' ? null : 's' }))}
        {lordsWork(item) && LORDS.map(([l, n]) => omen(n, l, plan.lord === l, () => set({ lord: plan.lord === l ? null : l })))}
        {omen('Omen of Abyssal Echoes', 'Seçenekleri yenile', plan.echoes, () => set({ echoes: !plan.echoes }))}
        {omen('Omen of Putrefaction', 'Tüm modları yeniden seç', plan.putrefaction, () => set({ putrefaction: !plan.putrefaction }))}
      </div>
      {!lordsWork(item) && <p class="hint">Lord omenleri (Ulaman, Amanamu, Kurgal) yalnızca silah ve takıda çalışır.</p>}
      <h3>3. Sonuç</h3>
      {o.blocked ? <p class="warn">Bu seçimle atılamaz: {o.blocked}</p> : <div class={`result ${plan.putrefaction ? 'danger' : ''}`}>
        <p class="effect">{o.effect}</p>
        {o.removes.length > 0 && <><h4>{plan.putrefaction ? 'Silinecek modlar' : 'Silinebilecek modlar'}</h4>{o.removes.map((r) => <ModLine mod={r.mod} right={pct(r.p)} />)}</>}
        {interactions(item, plan).map((n) => <p class={n.sure ? 'note' : 'note unsure'}>{n.sure ? '' : 'Doğrulanmadı: '}{n.text}</p>)}
        <p class="total">Maliyet <Price names={[a.name, ...omens]} /></p>
        <button class="primary" onClick={() => lab.run(a, omens)}>Denemede at</button>
      </div>}
      <h3>İstediğin özel mod ({list.length})</h3>
      <p class="hint">{wish ? <>Omenler <b>{wish.t === 'p' ? 'prefix' : 'suffix'}{lordsWork(item) && lordOf(wish) ? `, ${lordOf(wish)}` : ''}</b> için kuruldu: özel havuzda {o.options.length} mod kaldı.</> : 'Moda tıkla, havuzu en çok daraltan omenler seçilsin. Üç seçenekte normal modlar da çıkabilir.'}</p>
      <div class="tools"><input type="search" placeholder="Özel mod ara: spirit, damage…" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
      {list.map((m) => <button class={`mod pick ${m.t} ${wish === m ? 'on' : ''} ${wish && !o.options.includes(m) ? 'dimmed' : ''}`} aria-pressed={wish === m} onClick={() => aim(m)}><span class="tag">{m.t === 'p' ? 'P' : 'S'}</span><span class="text" lang="en">{flat(m)}</span><span class="num">{lordOf(m) ?? ''}</span></button>)}
      {!list.length && <p class="empty">{every.length ? 'Bu seçimle veya aramayla eşleşen özel mod yok.' : `Item level ${item.ilvl} özel Abyss modları için düşük; yalnızca normal modlar açılır.`}</p>}
    </>}

    {(stage === 'ready' || stage === 'rare') && <Recipe ds={ds} title="Silinecek modu sen seç" steps={[['Essence of the Abyss', 'Rastgele 1 modun yerine Mark of the Abyssal Lord koyar. Crystallisation omeni ile tarafını seçersin.'], [a.name, 'Yalnızca işareti siler, yerine daha yüksek tier\'lı kapalı mod koyar.']]} />}
    {(stage === 'ready' || stage === 'done') && <Recipe ds={ds} title="Gelen modu beğenmedin" steps={[['Omen of Light', 'Bir sonraki Orb of Annulment yalnızca Desecrated modu siler.'], ['Orb of Annulment', 'Diğer modlarına dokunmaz; itemde Desecrated mod kalmaz.'], [a.name, 'Artık yeniden kemik atabilirsin.']]} />}
    {stage === 'done' && <button class="primary" onClick={() => { const x = get('Orb of Annulment'); if (x) lab.run(x, new Set(['Omen of Light'])) }}>Denemede Light + Annulment at</button>}
    {(canBone || stage === 'done') && <><h3>Bilmen gerekenler</h3>
      <p class="note">Desecrated mod fracture edilemez ve Fracturing Orb'un istediği 4 moda sayılmaz. Fracture yapacaksan kemikten önce yap.</p>
      <p class="note unsure">Doğrulanmadı: rehberlere göre desecrate item kilitlenmez; Exalted, Chaos ve Annulment çalışmaya devam eder, son ikisi bu modu da silebilir.</p>
      {bones.some((b) => b.startsWith('Altered')) && <p class="note">Altered Collarbone takıya özel Breach modlarını da açabilir.</p>}</>}
  </>
}

const Recipe = ({ ds, title, steps }: { ds: Dataset; title: string; steps: [string, string][] }) => <><h3>{title}</h3><div class="recipe">{steps.map(([n, t]) => <Item3 ds={ds} name={n} text={t} />)}</div></>
const Item3 = ({ ds, name, text }: { ds: Dataset; name: string; text: string }) => <div class="way"><Art class="ico cell" a={iconByName(ds, name)} /><span class="text"><span class="game-text gold" lang="en">{shown(name)}</span><small>{text}</small></span><Price names={[name]} /></div>

/** Well of Souls: üç seçenek. */
function Well({ ds, mod, lab, title }: { ds: Dataset; mod: ItemMod; lab: Lab; title: string }) {
  const [open, setOpen] = useState(false)
  const list = open ? lab.options(mod) : [], used = lab.rerolled(mod)
  return <div class="well">
    <p class="effect">{title}{mod.bone?.lord ? ` · ${mod.bone.lord}` : ''}</p>
    {!open ? <button class="primary" onClick={() => setOpen(true)}>Well of Souls'ta aç (deneme)</button> : <>
      {list.map((m) => <button class={`choice ${m.t}`} onClick={() => lab.choose(mod, m)}><span class="text" lang="en">{flat(m)}</span><small>{lordOf(m) ?? 'normal havuz'}</small></button>)}
      {!list.length && <p class="warn">Bu item level'da seçenek çıkmadı.</p>}
      <button class="chip" disabled={used} onClick={() => lab.reroll(mod)}><Art class="ico" a={ds.currencies['Omen of Abyssal Echoes']?.a} />{used ? 'Echoes kullanıldı' : 'Echoes ile yenile'}<Price names={['Omen of Abyssal Echoes']} /></button>
      <p class="note unsure">Üç seçenek bilgisi rehberlerden. Oyun şanslarını vermiyor; denemede her mod türü eşit sayılır.</p>
    </>}
  </div>
}

const OUTCOME: Record<VaalOutcome, [title: string, icon: string, text: string]> = {
  none: ['Hiçbir şey', 'Scroll of Wisdom', 'Modlar, soketler ve kalite aynı kalır; item yalnızca corrupted olur.'],
  mods: ['Modlar değişir', 'Chaos Orb', '1–3 mod başka rastgele modlara döner. İyi itemi bozabilecek sonuç bu.'],
  enchant: ['Enchant gelir', 'Vaal Orb', 'Modlar durur, üstüne bir corruption enchantment eklenir.'],
  socket: ['+1 soket', "Artificer's Orb", 'Soket sınırının üstünde bir soket açılır; modların durur.'],
}
function Vaal({ ds, item, actions, lab }: Props) {
  const vaal = actions.find((a) => a.name === 'Vaal Orb')!, o = vaal.run(item), k = item.baseDef!.k
  const list = vaalOutcomes(ds, item), check = vaalChecklist(item), share = Math.round(100 / Math.max(1, list.length))
  const after = actions.filter((a) => a.group === 'Vaal (Corrupted)' && a !== vaal).map((a) => ({ a, r: a.run({ ...item, corrupted: true }) })).filter((x) => !x.r.irrelevant)
  if (o.irrelevant) return <p class="empty">Vaal Orb bu item türünde kullanılmaz.</p>
  const whyNot = (x: VaalOutcome) => twoEnchants(item) ? 'Essence of Insanity sonucu iki enchant\'a sabitler.' : x === 'socket' ? 'Bu item türünde yok: yalnızca martial silah ve zırh.' : x === 'mods' ? (item.rarity === 'Unique' ? 'Unique\'te modların değeri değişir; denemede yok.' : 'Değişecek mod yok.') : 'Bu tabanda yok.'
  return <>
    {o.blocked ? <p class="lead2">{item.corrupted ? 'Item corrupted: Vaal Orb ve normal craft kapandı.' : `Vaal Orb atılamaz: ${o.blocked}.`}</p> : <>
      <p class="lead2">Vaal Orb bu sonuçlardan birini verir ve itemi kalıcı olarak kilitler. Birine tıkla, itemin nasıl olacağını gör.</p>
      {k === 'Map' ? <p class="note unsure">{o.notes[0]?.text}</p> : <>
        <div class="outcomes">{(['none', 'mods', 'enchant', 'socket'] as const).map((x) => {
          const can = list.includes(x), [t, icon, text] = OUTCOME[x]
          return <button class={`outcome o-${x} ${can ? '' : 'off'}`} disabled={!can} onClick={() => lab.vaal(x)}><Art class="ico" a={iconByName(ds, icon)} /><b>{t}</b><small>{can ? text : whyNot(x)}</small></button>
        })}</div>
        <button class="primary" onClick={() => lab.vaal(null)}>Rastgele dene <Price names={['Vaal Orb']} /></button>
        <p class="note unsure">Doğrulanmadı: "1–3 mod" ve her sonuca %25 rehberlerden; oyun metni yalnızca "öngörülemez" yazıyor. Denemede bu iteme uyan {list.length} sonuç eşit (%{share}) sayılır.{!canVaalSocket(k) && !twoEnchants(item) ? ' Bu item soket alamadığı için "hiçbir şey" ihtimali daha yüksek olabilir.' : ''}</p></>}
      {check.length > 0 && <><h3>Vaal'dan önce bitir</h3>{check.map((c) => <div class={`check ${c.done ? 'yes' : ''}`}><i />{c.text}</div>)}<p class="note">Bunlar corrupted itemde bir daha yapılamaz.</p></>}
      {k === 'Belt' && !twoEnchants(item) && <p class="note">Essence of Insanity kemere "On Corruption, Item gains two Enchantments" ekler: Vaal sonucu rastgele olmaz, iki enchant gelir.</p>}
    </>}
    {after.length > 0 && <><h3>Corrupted olduktan sonra</h3><div class="recipe">{after.map(({ a, r }) => <Item3 ds={ds} name={a.name} text={r.blocked ? `Şu an olmaz: ${r.blocked}` : r.effect} />)}</div></>}
    {o.options.length > 0 && <><h3>Gelebilecek enchantment'lar ({o.options.length})</h3>{o.options.map((m) => <div class="mod"><span class="text" lang="en">{flat(m)}</span></div>)}</>}
  </>
}

function Sockets({ ds, item, actions, lab, toRunes, toMarket }: Props) {
  const k = item.baseDef!.k
  if (!(ARMOURS.has(k) || WEAPONS.has(k))) return <p class="empty">Bu item türüne Augment soketi açılamaz. Martial silah, wand, staff ve zırh soket alır.</p>
  const max = maxSockets(k), orb = actions.find((a) => a.name === "Artificer's Orb")!, r = orb.run(item), vaal = canVaalSocket(k), free = !item.corrupted && !item.mirrored && !item.sanctified
  // Kilitli itemde yeni soket açılamaz; yalnızca gerçekten olan soketler çizilir
  const total = free ? Math.max(max + (vaal ? 1 : 0), item.sockets) : item.sockets, boosters = augmentBoosters(ds, item)
  // Kartla aynı okuma: hangi rün olduğu çıkarsa resmi, çıkmazsa "dolu"
  const worn = resolveSockets(ds, item).options[0] ?? [], unknown = item.runes.length > 0 && !worn.length
  return <>
    <div class="holes">{Array.from({ length: total }, (_, i) => {
      const rune = worn[i], t = i < item.sockets ? (rune || unknown ? 'have full' : 'have') : i < max ? 'orb' : 'vaal'
      return <span class={`hole ${t}`} title={rune?.n}><i>{rune && <Art class="rune" a={rune.a} />}</i><small lang={rune ? 'en' : 'tr'}>{i >= item.sockets ? (t === 'orb' ? 'Artificer' : 'Vaal şansı') : rune ? rune.n.replace(/ Rune$/, '') : unknown ? 'dolu' : 'boş'}</small></span>
    })}</div>
    <p class="lead2">{!free ? `Item kilitli (${item.corrupted ? 'Corrupted' : item.mirrored ? 'Mirrored' : 'Sanctified'}), yeni soket açılamaz. Daha çok soket istersen soketi fazla olan bir tabanla başla.` : r.irrelevant ? 'Artificer\'s Orb bu item türünde çalışmaz.' : item.sockets < max ? `Artificer's Orb ile ${max} sokete kadar çıkar${vaal ? '; bir fazlası Vaal Orb şansına kalır' : ''}.` : vaal && free && item.sockets === max ? 'Normal sınırdasın. Bir soket daha yalnızca Vaal Orb ile gelebilir.' : 'Bu item için bilinen soket sınırındasın.'}</p>
    <h3>{free ? 'Soket açma yolları' : 'Kalan yollar'}</h3>
    {free && !r.irrelevant && <Way ds={ds} name="Artificer's Orb" state={r.blocked ?? 'kesin'} text={`+1 soket, en fazla ${max}. Modlara dokunmaz.`} go={r.blocked ? null : ['Denemede at', () => lab.run(orb)]} />}
    {free && <Way ds={ds} name="Vaal Orb" state={!vaal ? 'bu türde soket vermez' : 'şans, en son adım'} text={vaal ? 'Sınırın üstünde +1 soket verebilen tek orb. Dört sonuçtan biri; tutmazsa modların değişebilir ve item her durumda kilitlenir.' : 'Oyun verisinde wand, staff ve sceptre için soketli Vaal sonucu görünmüyor.'} go={vaal ? ['Sonucu gör', () => lab.vaal('socket')] : null} />}
    <Way ds={ds} name="Exceptional taban" icon="Orb of Alchemy" lang="tr" state="satın alınabilir" text="Sınırı aşan kalitesi ya da fazladan bir Augment soketi olan taban; üstüne craft yapılır." go={[`${max + 1} soketli ara`, () => toMarket(max + 1)]} />
    {item.corrupted && <Way ds={ds} name="Architect's Orb" state="riskli" text="Corrupted itemi bir kez daha öngörülemez biçimde değiştirir ya da yok eder. Soket verip vermediği oyun metninde yazmıyor." go={null} />}
    {free && k === 'Gloves' && <Way ds={ds} name="Cadigan's Epiphany" state="yalnızca eldiven" text="Tüm Augment soketlerini yok eder, yerine bir Jewel soketi açar. O item artık Augment soketi alamaz." go={null} />}
    {free && <><h3>Güvenli sıra</h3>
    <ol class="order"><li>Artificer's Orb ile {max} sokete çıkar.</li><li>Modları bitir: orb, essence, Abyss.</li><li>Kaliteyi en yükseğe çıkar.</li><li>İstersen en son Vaal Orb at.</li></ol></>}
    <p class="note">Takılı rünleri geri almak istersen Orb of Extraction onları verir ama itemi yok eder.</p>
    {boosters.length > 0 && <><h3>Takılı rünleri güçlendiren modlar</h3>{boosters.map((b) => <Item3 ds={ds} name={b.name} text={flat(b.mod)} />)}</>}
    <button class="primary" onClick={toRunes}>Takılabilen rünleri gör</button>
    <p class="note unsure">Doğrulanmadı: {max} soketlik sınır rehberlerden. Exceptional tabana Artificer's Orb ve Vaal birlikte kaç soket verebilir, oyun metninde yazmıyor; bu tabanların Normal nadirlikte satıldığı varsayıldı.</p>
  </>
}
const Way = ({ ds, icon, name, state, text, go, lang = 'en' }: { ds: Dataset; icon?: string; name: string; state: string; text: string; go: [string, () => void] | null; lang?: string }) => <div class="way"><Art class="ico cell" a={iconByName(ds, icon ?? name)} /><span class="text"><span class="game-text gold" lang={lang}>{shown(name)}</span><small class="st">{state}</small><small>{text}</small></span><Price names={[name]} />{go && <button class="chip" onClick={go[1]}>{go[0]}</button>}</div>
