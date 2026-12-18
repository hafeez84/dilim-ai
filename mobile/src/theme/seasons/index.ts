import type { Season } from '@/lib/rules';

import { Autumn } from './Autumn';
import { Spring } from './Spring';
import { Summer } from './Summer';
import { Winter } from './Winter';

export { useMotion, type LayerProps } from './Art';

/** The drawing of each season (T140). */
export const seasonArt: Record<Season, typeof Winter> = { spring: Spring, summer: Summer, autumn: Autumn, winter: Winter };
