import { NAME } from '../core/brand.ts'
import mark from '../../assets/mark.svg'

/** The drawings live in assets/ and are built into the window. They are our own files, so they can be put in as they are. */
const Svg = ({ code, cls }: { code: string; cls: string }) => <span class={cls} role="img" aria-label={NAME} dangerouslySetInnerHTML={{ __html: code }} />
/** The logo: the anvil and what is made on it. The name isn't next to it, so that there is room for the buttons of the tools. */
export const Badge = () => <Svg code={mark} cls="badge" />
