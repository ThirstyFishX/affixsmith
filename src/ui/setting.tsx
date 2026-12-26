import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { T } from '../core/lang.ts'

/** Settings that belong together, under their name. */
export const Section = ({ name, children }: { name: string; children: ComponentChildren }) => <section class="setgroup"><h3>{name}</h3>{children}</section>
/** What a setting is: its name, one short line, and the rest behind the small i. press: a click on the words does what the control does. children: what else there is to say right now. */
export function Words({ name, hint, more, press, children }: { name: string; hint?: string | undefined; more?: string | undefined; press?: () => void; children?: ComponentChildren }) {
  const [open, setOpen] = useState(false)
  return <span class="text"><span class={press ? 'words' : ''} onClick={press}><b>{name}</b>{more && <button class="info" aria-expanded={open} aria-label={T(`Details: ${name}`, `Ayrıntı: ${name}`)} title={open ? T('Hide the details', 'Ayrıntıyı gizle') : T('Details', 'Ayrıntı')} onClick={(e) => { e.stopPropagation(); setOpen(!open) }}>i</button>}{hint && <small>{hint}</small>}</span>{children}{open && <small class="about">{more}</small>}</span>
}
/** A setting with its control on the right. */
export const Setting = ({ name, hint, more, children }: { name: string; hint: string; more?: string; children?: ComponentChildren }) => <div class="keyrow tall"><Words name={name} hint={hint} more={more} />{children}</div>
/** A setting that is on or off. */
export const Toggle = ({ on, name, hint, more, set }: { on: boolean; name: string; hint: string; more?: string; set: (on: boolean) => void }) => <div class="keyrow option">
  <Words name={name} hint={hint} more={more} press={() => set(!on)} /><button class="flip" role="switch" aria-checked={on} aria-label={name} title={on ? T('Switch off', 'Kapat') : T('Switch on', 'Aç')} onClick={() => set(!on)}><i class={`switch ${on ? 'on' : ''}`} /></button></div>
