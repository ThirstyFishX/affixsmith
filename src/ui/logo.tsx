import { NAME } from '../core/brand.ts'
import badge from '../../assets/badge.svg'
import mark from '../../assets/mark.svg'

/** The drawings live in assets/ and are built into the window. They are our own files, so they can be put in as they are. */
const Svg = ({ code, cls }: { code: string; cls: string }) => <span class={cls} role="img" aria-label={NAME} dangerouslySetInnerHTML={{ __html: code }} />
/** The name cut into an anvil: the logo. */
export const Badge = () => <Svg code={badge} cls="badge" />
/** The anvil alone, next to the name of an item. */
export const Mark = () => <Svg code={mark} cls="mark" />
