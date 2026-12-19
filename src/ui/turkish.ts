import { Fragment, options, type VNode } from 'preact'
import { language } from '../core/lang.ts'
import { useWords, type Words } from '../core/turkish.ts'
import { isGameText, localise, namesIn, useNames, type Names } from '../core/turkish-names.ts'

/**
 * Draws the names and lines of the game in Turkish. The app works with the English ones everywhere (data, parser, trade site), so this
 * happens once, for every text on its way to the screen, and the English goes into the tooltip. An element with translate={false} is left alone.
 * The app around them can be in either language; which one the game's words get is a setting of its own.
 * The words come in a file of their own (dist/turkish.js), which index.html loads only if it is needed.
 */
const words = (globalThis as { TURKISH?: { lines: Words; names: Names } }).TURKISH

type Props = Record<string, unknown>
const isText = (x: unknown): x is string | number => typeof x === 'string' || typeof x === 'number'

function draw(v: VNode): void {
  const p = v.props as Props, dom = typeof v.type === 'string'
  if ((!dom && v.type !== Fragment) || !p || p.translate === false) return
  const was: string[] = []
  const turn = (t: string): string => { const n = localise(t); if (n !== t) was.push(t); return n }
  const c = p.children
  if (typeof c === 'string') p.children = turn(c)
  else if (Array.isArray(c) && c.some((x) => typeof x === 'string')) {
    // Texts that stand next to each other are read together: {name}'i kullan
    const out: unknown[] = []
    for (let i = 0; i < c.length; i++) {
      if (!isText(c[i])) { out.push(c[i]); continue }
      let t = String(c[i]), n = 1
      // An empty place keeps its place, so nothing after it is built anew
      while (i + n < c.length && isText(c[i + n])) t += String(c[i + n++])
      out.push(turn(t))
      for (let k = 1; k < n; k++) out.push(null)
      i += n - 1
    }
    p.children = out
  }
  if (!dom) return
  if (was.length) {
    if (language() === 'tr' || was.every(isGameText)) p.lang = 'tr'
    const tip = was.map((t) => (isGameText(t) ? t.trim() : namesIn(t))).filter(Boolean).join(' / ')
    if (tip && p.title === undefined) p.title = tip
    else if (typeof p.title === 'string') p.title = localise(p.title)
  } else if (typeof p.title === 'string') p.title = localise(p.title)
  for (const k of ['aria-label', 'placeholder']) if (typeof p[k] === 'string') p[k] = localise(p[k])
}

if (words) {
  useWords(words.lines); useNames(words.names, language() === 'en')
  const before = options.vnode
  options.vnode = (v) => { draw(v as VNode); before?.(v) }
}
