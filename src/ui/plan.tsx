import { useMemo, useState } from 'preact/hooks'
import { augmentBoosters, bonesFor, canVaalSocket, interactions, lordOf, lordsWork, omensOf, stageOf, twoEnchants, vaalChecklist, type Plan, type Stage } from '../core/abyss.ts'
import { maxSockets } from '../core/actions-more.ts'
import type { Action } from '../core/actions.ts'
import { ARMOURS, WEAPONS, canBeRare } from '../core/engine.ts'
import { T, percent, s as plural } from '../core/lang.ts'
import { vaalOutcomes, type VaalOutcome } from '../core/simulate.ts'
import { resolveSockets } from '../core/sockets.ts'
import { LORDS } from '../core/sources.ts'
import { finder } from '../core/turkish-names.ts'
import type { Dataset, Item, ItemMod, ModDef } from '../core/types.ts'
import { Art, ModLine, Price, flat, iconByName, pct, shown, side } from './parts.tsx'

export interface Lab {
  /** Uses the currency on the trial copy. */
  run: (a: Action, omens?: ReadonlySet<string>) => void
  /** null: pick a random result. */
  vaal: (o: VaalOutcome | null) => void
  options: (m: ItemMod) => ModDef[]
  choose: (m: ItemMod, def: ModDef) => void
  reroll: (m: ItemMod) => void
  rerolled: (m: ItemMod) => boolean
}
export type Topic = 'abyss' | 'vaal' | 'socket'
type Props = { ds: Dataset; item: Item; actions: Action[]; lab: Lab; topic: Topic; toRunes: () => void; toMarket: (sockets: number) => void }

export function PlanTab(p: Props) { return p.topic === 'abyss' ? <Abyss {...p} /> : p.topic === 'vaal' ? <Vaal {...p} /> : <Sockets {...p} /> }

const STAGES: [string, Stage[]][] = [[T('Make it Rare', 'Rare yap'), ['rare']], [T('Use a bone', 'Kemik at'), ['ready', 'mark']], [T('Reveal the mod', 'Modu aç'), ['reveal']], [T('Remove if bad', 'Beğenmezsen sil'), ['done']]]
const ORDER: Stage[] = ['rare', 'ready', 'reveal', 'done']
const STAGE_TEXT: Record<Stage, string> = {
  unfit: T('This item can\'t be desecrated.', 'Bu item desecrate edilemez.'), locked: T('The item is locked (corrupted, sanctified, mirrored or unidentified), so you can\'t use a bone on it.', 'Item kilitli (corrupted, sanctified, mirrored veya unidentified); kemik atılamaz.'),
  rare: T('Bones only work on Rare items. Use a Regal Orb or an Orb of Alchemy first.', 'Kemik yalnızca Rare iteme atılır. Önce Regal Orb veya Orb of Alchemy.'), ready: T('Ready: pick the bone and the omens, the result shows below.', 'Hazır: kemiği ve omenleri seç, sonucu aşağıda gör.'),
  mark: T('The mark is in place: your bone will remove that and nothing else.', 'İşaret yerinde: atacağın kemik yalnızca onu siler.'), reveal: T('There\'s an unrevealed mod: pick one of three options at the Well of Souls.', 'Kapalı mod var: Well of Souls\'ta üç seçenekten birini seç.'), done: T('The Desecrated mod is in place. To use a second bone you have to remove this one first.', 'Desecrated mod yerinde. İkinci kemik için önce bunu silmen gerekir.'),
}

function Abyss({ ds, item, actions, lab }: Props) {
  const stage = stageOf(item), bones = bonesFor(item)
  const [bone, setBone] = useState<string | null>(null)
  const [plan, setPlan] = useState<Plan>({ side: null, lord: null, echoes: false, putrefaction: false })
  const [wish, setWish] = useState<ModDef | null>(null)
  const [q, setQ] = useState('')
  const get = (n: string) => actions.find((a) => a.name === n)
  // Nothing picked yet: the strongest bone that works on this item. Altered is a special route, so it's never picked by itself.
  const plain = bones.filter((b) => !b.startsWith('Altered')), best = [...plain].reverse().find((b) => !get(b)?.run(item).blocked) ?? plain.at(-1)!
  const a = get(bone && bones.includes(bone) ? bone : best)
  const omens = useMemo(() => omensOf(plan), [plan])
  const o = useMemo(() => a?.run(item, omens) ?? null, [a, item, omens])
  const every = useMemo(() => a?.run(item)?.options ?? [], [a, item])
  if (stage === 'unfit' || !a || !o) return <p class="empty">{STAGE_TEXT.unfit}</p>
  const hidden = item.mods.filter((m) => m.desecrated && m.pending)
  const at = ORDER.indexOf(stage === 'mark' ? 'ready' : stage)
  const set = (x: Partial<Plan>) => { setWish(null); setPlan((p) => ({ ...p, ...x })) }
  /** Picking a mod sets the omens that narrow the pool the most. */
  const aim = (m: ModDef) => {
    if (wish === m) { set({ side: null, lord: null }); return }
    setWish(m)
    setPlan((p) => ({ ...p, side: m.t, lord: lordsWork(item) ? lordOf(m) : null, putrefaction: false }))
  }
  const find = finder(q)
  const list = (wish ? every : o.options).filter((m) => find(m.x, m.n))
  const omen = (name: string, label: string, on: boolean, flip: () => void) => <button class={`chip ${on ? 'on' : ''}`} aria-pressed={on} title={ds.currencies[name]?.d} onClick={flip}><Art class="ico" a={ds.currencies[name]?.a} />{label}<Price names={[name]} /></button>
  const canBone = stage === 'ready' || stage === 'mark'
  return <>
    <ol class="track">{STAGES.map(([t, on], i) => <li class={on.includes(stage) ? 'now' : i < at ? 'past' : ''}>{t}</li>)}</ol>
    <p class="lead2">{STAGE_TEXT[stage]}</p>

    {hidden[0] && <Well key={item.mods.indexOf(hidden[0])} ds={ds} mod={hidden[0]} lab={lab} title={T(`Unrevealed ${side(hidden[0].affix)}`, `Kapalı ${side(hidden[0].affix)}`)} />}
    {hidden.length > 1 && <p class="hint mid">{T(`${hidden.length - 1} more unrevealed mod${plural(hidden.length - 1)} to go. Each pick rules out the same type of mod for the next ones.`, `Sırada ${hidden.length - 1} kapalı mod daha var. Her seçimin, aynı türden modu sonrakilerden çıkarır.`)}</p>}

    {canBone && <>
      <h3>{T('1. Bone', '1. Kemik')}</h3>
      <div class="chips">{bones.map((b) => { const bad = get(b)?.run(item).blocked; return <button class={`chip ${b === a.name ? 'on' : ''}`} disabled={!!bad} title={bad ?? ds.currencies[b]?.d} onClick={() => setBone(b)}><Art class="ico" a={ds.currencies[b]?.a} />{shown(b).split(' ')[0]}<Price names={[b]} /></button> })}</div>
      <h3>{T('2. Omens', '2. Omenler')}</h3>
      <div class="chips">
        {omen('Omen of Sinistral Necromancy', T('Prefix only', 'Yalnız prefix'), plan.side === 'p', () => set({ side: plan.side === 'p' ? null : 'p' }))}
        {omen('Omen of Dextral Necromancy', T('Suffix only', 'Yalnız suffix'), plan.side === 's', () => set({ side: plan.side === 's' ? null : 's' }))}
        {lordsWork(item) && LORDS.map(([l, n]) => omen(n, l, plan.lord === l, () => set({ lord: plan.lord === l ? null : l })))}
        {omen('Omen of Abyssal Echoes', T('Reroll the options', 'Seçenekleri yenile'), plan.echoes, () => set({ echoes: !plan.echoes }))}
        {omen('Omen of Putrefaction', T('Pick every mod again', 'Tüm modları yeniden seç'), plan.putrefaction, () => set({ putrefaction: !plan.putrefaction }))}
      </div>
      {!lordsWork(item) && <p class="hint">{T('The lord omens (Ulaman, Amanamu, Kurgal) only work on weapons and jewellery.', 'Lord omenleri (Ulaman, Amanamu, Kurgal) yalnızca silah ve takıda çalışır.')}</p>}
      <h3>{T('3. Result', '3. Sonuç')}</h3>
      {o.blocked ? <p class="warn">{T('Can\'t be used like this: ', 'Bu seçimle atılamaz: ')}{o.blocked}</p> : <div class={`result ${plan.putrefaction ? 'danger' : ''}`}>
        <p class="effect">{o.effect}</p>
        {o.removes.length > 0 && <><h4>{plan.putrefaction ? T('Mods you will lose', 'Silinecek modlar') : T('Mods you could lose', 'Silinebilecek modlar')}</h4>{o.removes.map((r) => <ModLine mod={r.mod} right={pct(r.p)} />)}</>}
        {interactions(item, plan).map((n) => <p class={n.sure ? 'note' : 'note unsure'}>{n.sure ? '' : T('Not verified: ', 'Doğrulanmadı: ')}{n.text}</p>)}
        <p class="total">{T('Cost ', 'Maliyet ')}<Price names={[a.name, ...omens]} /></p>
        <button class="primary" onClick={() => lab.run(a, omens)}>{T('Try it', 'Denemede at')}</button>
      </div>}
      <h3>{T('Special mod you want', 'İstediğin özel mod')} ({list.length})</h3>
      <p class="hint">{wish ? T(<>Omens set for <b>{wish.t === 'p' ? 'prefix' : 'suffix'}{lordsWork(item) && lordOf(wish) ? `, ${lordOf(wish)}` : ''}</b>: {o.options.length} mod{plural(o.options.length)} left in the special pool.</>, <>Omenler <b>{wish.t === 'p' ? 'prefix' : 'suffix'}{lordsWork(item) && lordOf(wish) ? `, ${lordOf(wish)}` : ''}</b> için kuruldu: özel havuzda {o.options.length} mod kaldı.</>) : T('Click a mod to set the omens that narrow the pool the most. Normal mods can show up among the three options too.', 'Moda tıkla, havuzu en çok daraltan omenler seçilsin. Üç seçenekte normal modlar da çıkabilir.')}</p>
      <div class="tools"><input type="search" placeholder={T('Search special mods: spirit, damage…', 'Özel mod ara: spirit, damage…')} value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
      {list.map((m) => <button class={`mod pick ${m.t} ${wish === m ? 'on' : ''} ${wish && !o.options.includes(m) ? 'dimmed' : ''}`} aria-pressed={wish === m} onClick={() => aim(m)}><span class="tag">{m.t === 'p' ? 'P' : 'S'}</span><span class="text" lang="en">{flat(m)}</span><span class="num">{lordOf(m) ?? ''}</span></button>)}
      {!list.length && <p class="empty">{every.length ? T('No special mod matches these choices or your search.', 'Bu seçimle veya aramayla eşleşen özel mod yok.') : T(`Item level ${item.ilvl} is too low for special Abyss mods, so you only get normal ones.`, `Item level ${item.ilvl} özel Abyss modları için düşük; yalnızca normal modlar açılır.`)}</p>}
    </>}

    {(stage === 'ready' || stage === 'rare') && <Recipe ds={ds} title={T('Choose which mod goes', 'Silinecek modu sen seç')} steps={[['Essence of the Abyss', T('Replaces 1 random mod with the Mark of the Abyssal Lord. A Crystallisation omen lets you pick the side.', 'Rastgele 1 modun yerine Mark of the Abyssal Lord koyar. Crystallisation omeni ile tarafını seçersin.')], [a.name, T('Removes only the mark and puts an unrevealed mod of a higher tier in its place.', 'Yalnızca işareti siler, yerine daha yüksek tier\'lı kapalı mod koyar.')]]} />}
    {(stage === 'ready' || stage === 'done') && <Recipe ds={ds} title={T('Don\'t like the mod you got?', 'Gelen modu beğenmedin')} steps={[['Omen of Light', T('Your next Orb of Annulment removes only the Desecrated mod.', 'Bir sonraki Orb of Annulment yalnızca Desecrated modu siler.')], ['Orb of Annulment', T('Your other mods stay, the Desecrated mod is gone.', 'Diğer modlarına dokunmaz; itemde Desecrated mod kalmaz.')], [a.name, T('Now you can use a bone again.', 'Artık yeniden kemik atabilirsin.')]]} />}
    {stage === 'done' && <button class="primary" onClick={() => { const x = get('Orb of Annulment'); if (x) lab.run(x, new Set(['Omen of Light'])) }}>{T('Try Light + Annulment', 'Denemede Light + Annulment at')}</button>}
    {(canBone || stage === 'done') && <><h3>{T('Good to know', 'Bilmen gerekenler')}</h3>
      <p class="note">{T('A Desecrated mod can\'t be fractured and doesn\'t count toward the 4 mods a Fracturing Orb needs. If you want to fracture, do it before the bone.', 'Desecrated mod fracture edilemez ve Fracturing Orb\'un istediği 4 moda sayılmaz. Fracture yapacaksan kemikten önce yap.')}</p>
      <p class="note unsure">{T('Not verified: guides say desecrating doesn\'t lock the item. Exalted, Chaos and Annulment keep working, and the last two can remove this mod as well.', 'Doğrulanmadı: rehberlere göre desecrate item kilitlenmez; Exalted, Chaos ve Annulment çalışmaya devam eder, son ikisi bu modu da silebilir.')}</p>
      {bones.some((b) => b.startsWith('Altered')) && <p class="note">{T('An Altered Collarbone can also reveal Breach mods that only jewellery can have.', 'Altered Collarbone takıya özel Breach modlarını da açabilir.')}</p>}</>}
  </>
}

const Recipe = ({ ds, title, steps }: { ds: Dataset; title: string; steps: [string, string][] }) => <><h3>{title}</h3><div class="recipe">{steps.map(([n, t]) => <Item3 ds={ds} name={n} text={t} />)}</div></>
const Item3 = ({ ds, name, text }: { ds: Dataset; name: string; text: string }) => <div class="way"><Art class="ico cell" a={iconByName(ds, name)} /><span class="text"><span class="game-text gold" lang="en">{shown(name)}</span><small>{text}</small></span><Price names={[name]} /></div>

/** Well of Souls: three options. */
export function Well({ ds, mod, lab, title }: { ds: Dataset; mod: ItemMod; lab: Lab; title: string }) {
  const [open, setOpen] = useState(false)
  const list = open ? lab.options(mod) : [], used = lab.rerolled(mod)
  return <div class="well">
    <p class="effect">{title}{mod.bone?.lord ? ` · ${mod.bone.lord}` : ''}</p>
    {!open ? <button class="primary" onClick={() => setOpen(true)}>{T('Reveal at the Well of Souls (trial)', 'Well of Souls\'ta aç (deneme)')}</button> : <>
      {list.map((m) => <button class={`choice ${m.t}`} onClick={() => lab.choose(mod, m)}><span class="text" lang="en">{flat(m)}</span><small>{lordOf(m) ?? T('normal pool', 'normal havuz')}</small></button>)}
      {!list.length && <p class="warn">{T('No options came up at this item level.', 'Bu item level\'da seçenek çıkmadı.')}</p>}
      <button class="chip" disabled={used} onClick={() => lab.reroll(mod)}><Art class="ico" a={ds.currencies['Omen of Abyssal Echoes']?.a} />{used ? T('Echoes used', 'Echoes kullanıldı') : T('Reroll with Echoes', 'Echoes ile yenile')}<Price names={['Omen of Abyssal Echoes']} /></button>
      <p class="note unsure">{T('Three options is what the guides say. The game doesn\'t give the odds, so the trial treats every mod type as equally likely.', 'Üç seçenek bilgisi rehberlerden. Oyun şanslarını vermiyor; denemede her mod türü eşit sayılır.')}</p>
    </>}
  </div>
}

const OUTCOME: Record<VaalOutcome, [title: string, icon: string, text: string]> = {
  none: [T('Nothing', 'Hiçbir şey'), 'Scroll of Wisdom', T('Mods, sockets and quality stay the same. The item just becomes corrupted.', 'Modlar, socket\'ler ve quality aynı kalır; item yalnızca corrupted olur.')],
  mods: [T('Mods change', 'Modlar değişir'), 'Chaos Orb', T('1 to 3 mods turn into other random ones. This is the result that can brick a good item.', '1–3 mod başka rastgele modlara döner. İyi itemi bozabilecek sonuç bu.')],
  enchant: [T('Enchant', 'Enchant gelir'), 'Vaal Orb', T('Your mods stay and a corruption enchantment is added on top.', 'Modlar durur, üstüne bir corruption enchantment eklenir.')],
  socket: [T('+1 socket', '+1 socket'), "Artificer's Orb", T('One socket above the usual limit. Your mods stay.', 'Socket sınırının üstünde bir socket açılır; modların durur.')],
  quality: [T('Quality', 'Quality'), "Glassblower's Bauble", T('It goes up or down by up to 10%, with 23% as the highest. The mods stay.', 'En fazla 10 artar ya da azalır, sınır %23. Modlar durur.')],
}
function Vaal({ ds, item, actions, lab }: Props) {
  const vaal = actions.find((a) => a.name === 'Vaal Orb')!, o = vaal.run(item), k = item.baseDef!.k
  const list = vaalOutcomes(ds, item), check = vaalChecklist(item), share = Math.round(100 / Math.max(1, list.length))
  const after = actions.filter((a) => a.group === 'Vaal (Corrupted)' && a !== vaal).map((a) => ({ a, r: a.run({ ...item, corrupted: true }) })).filter((x) => !x.r.irrelevant)
  if (o.irrelevant) return <p class="empty">{T('Vaal Orbs aren\'t used on this item type.', 'Vaal Orb bu item türünde kullanılmaz.')}</p>
  const whyNot = (x: VaalOutcome) => twoEnchants(item) ? T('Essence of Insanity fixes the result to two enchants.', 'Essence of Insanity sonucu iki enchant\'a sabitler.') : x === 'socket' ? T('Not on this item type: only martial weapons and armour.', 'Bu item türünde yok: yalnızca martial silah ve zırh.') : x === 'mods' ? (item.rarity === 'Unique' ? T('On a Unique the mod values change. The trial doesn\'t cover that.', 'Unique\'te modların değeri değişir; denemede yok.') : T('No mods to change.', 'Değişecek mod yok.')) : T('Not on this base.', 'Bu tabanda yok.')
  return <>
    {o.blocked ? <p class="lead2">{item.corrupted ? T('The item is corrupted: no more Vaal Orbs and no more normal crafting.', 'Item corrupted: Vaal Orb ve normal craft kapandı.') : T(`Can't use a Vaal Orb: ${o.blocked}.`, `Vaal Orb atılamaz: ${o.blocked}.`)}</p> : <>
      <p class="lead2">{T('A Vaal Orb gives one of these results and locks the item for good. Click one to see what the item would look like.', 'Vaal Orb bu sonuçlardan birini verir ve itemi kalıcı olarak kilitler. Birine tıkla, itemin nasıl olacağını gör.')}</p>
      {k === 'Map' ? <p class="note unsure">{o.notes[0]?.text}</p> : <>
        <div class="outcomes">{(canBeRare(item) ? ['none', 'mods', 'enchant', 'socket'] as const : ['quality'] as const).map((x) => {
          const can = list.includes(x), [t, icon, text] = OUTCOME[x]
          return <button class={`outcome o-${x} ${can ? '' : 'off'}`} disabled={!can} onClick={() => lab.vaal(x)}><Art class="ico" a={iconByName(ds, icon)} /><b>{t}</b><small>{can ? text : whyNot(x)}</small></button>
        })}</div>
        <button class="primary" onClick={() => lab.vaal(null)}>{T('Try a random one ', 'Rastgele dene ')}<Price names={['Vaal Orb']} /></button>
        <p class="note unsure">{!canBeRare(item) ? o.notes[0]?.text : T(<>Not verified: "1 to 3 mods" and 25% per result come from guides, the game text only says "unpredictably". {list.length > 1 ? `The trial gives each of the ${list.length} results that fit this item the same chance (${percent(share)}).` : 'Only one result fits this item, so the trial always gives that one.'}{!canVaalSocket(k) && !twoEnchants(item) ? ' This item can\'t get a socket, so "nothing" may be more likely.' : ''}</>, <>Doğrulanmadı: "1–3 mod" ve her sonuca %25 rehberlerden; oyun metni yalnızca "öngörülemez" yazıyor. Denemede bu iteme uyan {list.length} sonuç eşit (%{share}) sayılır.{!canVaalSocket(k) && !twoEnchants(item) ? ' Bu item socket alamadığı için "hiçbir şey" ihtimali daha yüksek olabilir.' : ''}</>)}</p></>}
      {check.length > 0 && <><h3>{T('Finish before you Vaal', 'Vaal\'dan önce bitir')}</h3>{check.map((c) => <div class={`check ${c.done ? 'yes' : ''}`}><i />{c.text}</div>)}<p class="note">{T('You can\'t do these on a corrupted item anymore.', 'Bunlar corrupted itemde bir daha yapılamaz.')}</p></>}
      {k === 'Belt' && !twoEnchants(item) && <p class="note">{T('Essence of Insanity adds "On Corruption, Item gains two Enchantments" to a belt: the Vaal result isn\'t random anymore, you get two enchants.', 'Essence of Insanity belt\'e "On Corruption, Item gains two Enchantments" ekler: Vaal sonucu rastgele olmaz, iki enchant gelir.')}</p>}
    </>}
    {after.length > 0 && <><h3>{T('Once it\'s corrupted', 'Corrupted olduktan sonra')}</h3><div class="recipe">{after.map(({ a, r }) => <Item3 ds={ds} name={a.name} text={r.blocked ? T(`Not right now: ${r.blocked}`, `Şu an olmaz: ${r.blocked}`) : r.effect} />)}</div></>}
    {o.options.length > 0 && <><h3>{T('Possible enchantments', 'Gelebilecek enchantment\'lar')} ({o.options.length})</h3>{o.options.map((m) => <div class="mod"><span class="text" lang="en">{flat(m)}</span></div>)}</>}
  </>
}

function Sockets({ ds, item, actions, lab, toRunes, toMarket }: Props) {
  const k = item.baseDef!.k
  if (!(ARMOURS.has(k) || WEAPONS.has(k))) return <p class="empty">{T('This item type can\'t have Augment sockets. Martial weapons, wands, staves and armour can.', 'Bu item türüne Augment socket\'i açılamaz. Martial silah, wand, staff ve zırh socket alır.')}</p>
  const max = maxSockets(k), orb = actions.find((a) => a.name === "Artificer's Orb")!, r = orb.run(item), vaal = canVaalSocket(k), free = !item.corrupted && !item.mirrored && !item.sanctified
  // A locked item can't get new sockets, so only the ones it really has are drawn
  const total = free ? Math.max(max + (vaal ? 1 : 0), item.sockets) : item.sockets, boosters = augmentBoosters(ds, item)
  // Read the same way as on the item card: the picture if we know which rune it is, "filled" if we don't
  const worn = resolveSockets(ds, item).options[0] ?? [], unknown = item.runes.length > 0 && !worn.length
  return <>
    <div class="holes">{Array.from({ length: total }, (_, i) => {
      const rune = worn[i], t = i < item.sockets ? (rune || unknown ? 'have full' : 'have') : i < max ? 'orb' : 'vaal'
      return <span class={`hole ${t}`} title={rune?.n}><i>{rune && <Art class="rune" a={rune.a} />}</i><small lang={rune ? 'en' : T('en', 'tr')}>{i >= item.sockets ? (t === 'orb' ? 'Artificer' : T('Vaal chance', 'Vaal şansı')) : rune ? rune.n.replace(/ Rune$/, '') : unknown ? T('filled', 'dolu') : T('empty', 'boş')}</small></span>
    })}</div>
    <p class="lead2">{!free ? T(`The item is locked (${item.corrupted ? 'Corrupted' : item.mirrored ? 'Mirrored' : 'Sanctified'}), so it can't get new sockets. If you want more, start with a base that has more sockets.`, `Item kilitli (${item.corrupted ? 'Corrupted' : item.mirrored ? 'Mirrored' : 'Sanctified'}), yeni socket açılamaz. Daha çok socket istersen socket'i fazla olan bir tabanla başla.`) : r.irrelevant ? T('Artificer\'s Orb doesn\'t work on this item type.', 'Artificer\'s Orb bu item türünde çalışmaz.') : item.sockets < max ? T(`Artificer's Orbs get you up to ${max} socket${plural(max)}${vaal ? ', one more takes luck with a Vaal Orb' : ''}.`, `Artificer's Orb ile ${max} socket'e kadar çıkar${vaal ? '; bir fazlası Vaal Orb şansına kalır' : ''}.`) : vaal && free && item.sockets === max ? T('You\'re at the normal limit. Only a Vaal Orb can give you one more socket.', 'Normal sınırdasın. Bir socket daha yalnızca Vaal Orb ile gelebilir.') : T('You\'re at the known socket limit for this item.', 'Bu item için bilinen socket sınırındasın.')}</p>
    <h3>{free ? T('Ways to add sockets', 'Socket açma yolları') : T('What\'s left', 'Kalan yollar')}</h3>
    {free && !r.irrelevant && <Way ds={ds} name="Artificer's Orb" state={r.blocked ?? T('guaranteed', 'kesin')} text={T(`+1 socket, up to ${max}. Doesn't touch your mods.`, `+1 socket, en fazla ${max}. Modlara dokunmaz.`)} go={r.blocked ? null : [T('Try it', 'Denemede at'), () => lab.run(orb)]} />}
    {free && <Way ds={ds} name="Vaal Orb" state={!vaal ? T('gives no socket on this type', 'bu türde socket vermez') : T('luck, very last step', 'şans, en son adım')} text={vaal ? T('The only orb that can give +1 socket above the limit. It\'s one of four results: if you miss, your mods can change, and the item gets locked either way.', 'Sınırın üstünde +1 socket verebilen tek orb. Dört sonuçtan biri; tutmazsa modların değişebilir ve item her durumda kilitlenir.') : T('The game data shows no Vaal result with a socket for wands, staves and sceptres.', 'Oyun verisinde wand, staff ve sceptre için socket\'li Vaal sonucu görünmüyor.')} go={vaal ? [T('See the result', 'Sonucu gör'), () => lab.vaal('socket')] : null} />}
    <Way ds={ds} name={T('Exceptional base', 'Exceptional taban')} icon="Orb of Alchemy" lang={T('en', 'tr')} state={T('can be bought', 'satın alınabilir')} text={T('A base with quality above the limit or an extra Augment socket. You craft on top of it.', 'Sınırı aşan quality\'si ya da fazladan bir Augment socket\'i olan taban; üstüne craft yapılır.')} go={[T(`Search ${max + 1} sockets`, `${max + 1} socket'li ara`), () => toMarket(max + 1)]} />
    {item.corrupted && <Way ds={ds} name="Architect's Orb" state={T('risky', 'riskli')} text={T('Changes a corrupted item unpredictably one more time, or destroys it. The game text doesn\'t say if it can add a socket.', 'Corrupted itemi bir kez daha öngörülemez biçimde değiştirir ya da yok eder. Socket verip vermediği oyun metninde yazmıyor.')} go={null} />}
    {free && k === 'Gloves' && <Way ds={ds} name="Cadigan's Epiphany" state={T('gloves only', 'yalnızca eldiven')} text={T('Destroys all Augment sockets and adds one Jewel socket instead. The item can\'t get Augment sockets after that.', 'Tüm Augment socket\'lerini yok eder, yerine bir Jewel socket\'i açar. O item artık Augment socket\'i alamaz.')} go={null} />}
    {free && <><h3>{T('Safe order', 'Güvenli sıra')}</h3>
    <ol class="order"><li>{T(`Go up to ${max} socket${plural(max)} with Artificer's Orbs.`, `Artificer's Orb ile ${max} socket'e çıkar.`)}</li><li>{T('Finish the mods: orbs, essences, Abyss.', 'Modları bitir: orb, essence, Abyss.')}</li><li>{T('Max out the quality.', 'Quality\'yi en yükseğe çıkar.')}</li><li>{T('If you want, use a Vaal Orb at the very end.', 'İstersen en son Vaal Orb at.')}</li></ol></>}
    <p class="note">{T('If you want your socketed runes back, an Orb of Extraction returns them but destroys the item.', 'Takılı rune\'ları geri almak istersen Orb of Extraction onları verir ama itemi yok eder.')}</p>
    {boosters.length > 0 && <><h3>{T('Mods that boost socketed runes', 'Takılı rune\'ları güçlendiren modlar')}</h3>{boosters.map((b) => <Item3 ds={ds} name={b.name} text={flat(b.mod)} />)}</>}
    <button class="primary" onClick={toRunes}>{T('See the runes that fit', 'Takılabilen rune\'ları gör')}</button>
    <p class="note unsure">{T(`Not verified: the limit of ${max} socket${plural(max)} comes from guides. The game text doesn't say how many sockets an Exceptional base can reach with Artificer's Orbs and a Vaal Orb together. The search assumes these bases are sold as Normal items.`, `Doğrulanmadı: sınırın ${max} socket olduğu rehberlerden. Exceptional tabana Artificer's Orb ve Vaal birlikte kaç socket verebilir, oyun metninde yazmıyor; bu tabanların Normal rarity'de satıldığı varsayıldı.`)}</p>
  </>
}
const Way = ({ ds, icon, name, state, text, go, lang = 'en' }: { ds: Dataset; icon?: string; name: string; state: string; text: string; go: [string, () => void] | null; lang?: string }) => <div class="way"><Art class="ico cell" a={iconByName(ds, icon ?? name)} /><span class="text"><span class="game-text gold" lang={lang}>{shown(name)}</span><small class="st">{state}</small><small>{text}</small></span><Price names={[name]} />{go && <button class="chip" onClick={go[1]}>{go[0]}</button>}</div>
