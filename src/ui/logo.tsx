import { NAME } from '../core/brand.ts'
import badge from '../../assets/badge.svg'

/** The drawings live in assets/ and are built into the window. They are our own files, so they can be put in as they are. */
const Svg = ({ code, cls }: { code: string; cls: string }) => <span class={cls} role="img" aria-label={NAME} dangerouslySetInnerHTML={{ __html: code }} />
/** The logo: the anvil and the name. The letters are our own drawing, not a font. */
export const Badge = () => <Svg code={badge} cls="badge" />
