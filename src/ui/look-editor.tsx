import { useEffect, useState } from 'preact/hooks'
import { T, percent } from '../core/lang.ts'
import { COLORS, SHAPES, SIZE, SOUNDS, VOLUME, type Look, type Rgba } from '../core/loot-filter.ts'
import { Menu } from './parts.tsx'

const COLOR = (c: string): string => ({ Red: T('Red', 'Kırmızı'), Orange: T('Orange', 'Turuncu'), Yellow: T('Yellow', 'Sarı'), Green: T('Green', 'Yeşil'), Cyan: T('Cyan', 'Camgöbeği'), Blue: T('Blue', 'Mavi'), Purple: T('Purple', 'Mor'), Pink: T('Pink', 'Pembe'), White: T('White', 'Beyaz'), Grey: T('Grey', 'Gri'), Brown: T('Brown', 'Kahverengi') })[c] ?? c
const SHAPE = (s: string): string => ({ Star: T('Star', 'Yıldız'), Circle: T('Circle', 'Daire'), Diamond: T('Diamond', 'Baklava'), Hexagon: T('Hexagon', 'Altıgen'), Square: T('Square', 'Kare'), Triangle: T('Triangle', 'Üçgen'), Cross: T('Cross', 'Artı'), Moon: T('Moon', 'Ay'), Raindrop: T('Raindrop', 'Damla'), Kite: T('Kite', 'Uçurtma'), Pentagon: T('Pentagon', 'Beşgen'), UpsideDownHouse: T('House', 'Ev') })[s] ?? s
const fileName = (s: string): string => s.replace(/^.*[\\/]/, '').replace(/\.\w+$/, '')
/** What a sound is called on the screen. A file keeps its name in every language. */
export const SoundName = ({ of }: { of: string }) => <span translate={false}>{soundName(of)}</span>
const soundName = (s: string): string => (!s ? T('No sound', 'Ses yok') : /^\d+$/.test(s) ? T(`Game sound ${s}`, `Oyun sesi ${s}`) : fileName(s))

const css = (c: Rgba): string => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] / 255})`, hex = (c: Rgba): string => `#${c.slice(0, 3).map((x) => x.toString(16).padStart(2, '0')).join('')}`
/** A color from the picker. It keeps how see-through the old one was, unless that was hardly to be seen. */
const rgba = (h: string, was: Rgba): Rgba => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(was[3] < 100 ? 255 : was[3]) as Rgba
/** The name the way it lies on the ground in the game. */
export const Label = ({ name, look }: { name: string; look: Look }) => <span class="lf-label" lang="en" style={{ color: css(look.text), borderColor: css(look.border), background: css(look.back), fontSize: `${Math.round(look.size * 0.42)}px` }}>{name}</span>

let playing: AudioContext | null = null
const hush = (): void => { void playing?.close().catch(() => {}); playing = null }
/** Plays a sound file once. False if it can't be read. */
async function play(name: string, volume: number): Promise<boolean> {
  hush()
  const bytes = await window.helper.lootFilter.sound(name)
  if (!bytes) return false
  const at = new AudioContext(); playing = at
  try {
    const from = at.createBufferSource(), gain = at.createGain(); from.buffer = await at.decodeAudioData(bytes.slice().buffer); gain.gain.value = volume / VOLUME
    from.connect(gain).connect(at.destination); from.onended = () => { if (playing === at) hush() }; from.start(); return true
  } catch { if (playing === at) hush(); return false }
}

/** Show or hide. locked: it can't be hidden. */
export const Shown = ({ name, on, set, locked }: { name: string; on: boolean; set: (on: boolean) => void; locked: boolean }) => <div class="opt"><span>{T('Drop', 'Yerde')}</span><div class="seg even" role="radiogroup" aria-label={name}><button role="radio" aria-checked={on} class={on ? 'on' : ''} onClick={() => on || set(true)}>{T('Show', 'Göster')}</button><button role="radio" aria-checked={!on} class={on ? '' : 'on'} disabled={locked} title={locked ? T('A quest needs it, so it stays visible', 'Bir görev için gerekiyor, görünür kalır') : undefined} onClick={() => on && set(false)}>{T('Hide', 'Gizle')}</button></div></div>

/** Everything about how a drop looks and sounds. sounds: the files to choose from. */
export function LookEditor({ name, look, sounds, set, more }: { name: string; look: Look; sounds: string[]; set: (l: Look) => void; /** A sound was picked from somewhere else. */ more: () => void }) {
  const [mute, setMute] = useState(false), change = (x: Partial<Look>) => { setMute(false); set({ ...look, ...x }) }, file = !!look.sound && !/^\d+$/.test(look.sound)
  useEffect(() => hush, [])
  const files = file && !sounds.includes(look.sound) ? [look.sound, ...sounds] : sounds
  const color = (label: string, k: 'text' | 'border' | 'back') => <label class="lf-color"><input type="color" aria-label={label} value={hex(look[k])} onInput={(e) => change({ [k]: rgba(e.currentTarget.value, look[k]) })} /><span>{label}</span></label>
  const range = (label: string, value: number, min: number, max: number, step: number, say: string, on: (n: number) => void) => <label class="opt"><span>{label}</span><span class="lf-range"><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onInput={(e) => on(Number(e.currentTarget.value))} /><b>{say}</b></span></label>
  return <div class="lf-edit">
    <div class="lf-ground"><Label name={name} look={look} /></div>
    <div class="opt"><span>{T('Sound', 'Ses')}</span><span class="lf-sound"><Menu own name={T('Sound', 'Ses')} value={look.sound} list={[['', soundName('')], ...files.map((f) => [f, soundName(f)] as const), ...Array.from({ length: SOUNDS }, (_, i) => [String(i + 1), soundName(String(i + 1))] as const)]} on={(sound) => change({ sound })} />
      <button class="chip" disabled={!file} title={file ? T('Listen', 'Dinle') : T("The game's own sounds can only be heard in the game", 'Oyunun kendi sesleri yalnızca oyunda duyulur')} aria-label={T('Listen', 'Dinle')} onClick={() => void play(look.sound, look.volume).then((ok) => setMute(!ok))}><svg viewBox="0 0 16 16"><path d="M4.5 2.8 12.5 8l-8 5.2z" /></svg></button></span></div>
    <div class="opt"><span /><button class="chip lf-add-sound" title={T('mp3, wav or ogg, from anywhere on your PC', 'mp3, wav ya da ogg, bilgisayarının herhangi bir yerinden')} onClick={() => void window.helper.lootFilter.pickSound().then((n) => { if (n) { change({ sound: n }); more() } })}><b>+</b>{T('Add a sound of your own', 'Kendi sesini ekle')}</button></div>
    {mute && <p class="warn">{T("This sound can't be played. The file may be gone.", 'Bu ses çalınamıyor. Dosya silinmiş olabilir.')}</p>}
    {!!look.sound && range(T('Volume', 'Ses düzeyi'), look.volume, 0, VOLUME, 15, percent(Math.round(look.volume / VOLUME * 100)), (volume) => change({ volume }))}
    {range(T('Size', 'Boyut'), look.size, SIZE[0], SIZE[1], 1, String(look.size), (size) => change({ size }))}
    <div class="opt"><span>{T('Colors', 'Renkler')}</span><span class="lf-thirds">{color(T('Text', 'Yazı'), 'text')}{color(T('Border', 'Kenar'), 'border')}{color(T('Fill', 'Zemin'), 'back')}</span></div>
    <div class="opt"><span>{T('Beam', 'Işın')}</span><Menu own name={T('Beam', 'Işın')} value={look.beam} list={[['', T('No beam', 'Işın yok')], ...COLORS.map((c) => [c, COLOR(c)] as const)]} on={(beam) => change({ beam })} /></div>
    <div class="opt"><span>{T('Map icon', 'Harita simgesi')}</span><span class="lf-halves"><Menu own name={T('Icon size', 'Simge boyutu')} value={look.icon ? String(look.icon[0]) : ''} list={[['', T('None', 'Yok')], ['0', T('Big', 'Büyük')], ['1', T('Medium', 'Orta')], ['2', T('Small', 'Küçük')]]} on={(v) => change({ icon: v ? [Number(v), look.icon?.[1] ?? 'Yellow', look.icon?.[2] ?? 'Star'] : null })} />
      {look.icon && <><Menu own name={T('Icon color', 'Simge rengi')} value={look.icon[1]} list={COLORS.map((c) => [c as string, COLOR(c)] as const)} on={(c) => change({ icon: [look.icon![0], c, look.icon![2]] })} /><Menu own name={T('Icon shape', 'Simge şekli')} value={look.icon[2]} list={SHAPES.map((c) => [c as string, SHAPE(c)] as const)} on={(c) => change({ icon: [look.icon![0], look.icon![1], c] })} /></>}</span></div>
  </div>
}
