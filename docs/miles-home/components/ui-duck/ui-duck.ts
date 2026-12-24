/**
 * ui-duck - the brand duck, pure CSS (zero package weight), 48-160.
 *
 * API
 * - properties: size (48-160 logical px, clamped; 160 for the home hero),
 *   mood ('idle' | 'welcome' | 'success' | 'error'),
 *   variant ('plain' | 'cap' | 'glasses' | 'headphone' | 'scarf')
 * - events: none
 * - slots: none
 *
 * Soft-cute mascot: milk-yellow gradient round head, tuft, big glossy eyes,
 * blush cheeks, orange two-part beak and little wings. Variants dress it up
 * (blue cap / round glasses / mint headphones / green scarf); mood only
 * changes posture - a nod on success, droopy and explanatory on error.
 * Unknown mood/variant values fall back to idle/plain. Never used on billing
 * or privacy screens, never pointing at an ad.
 */
import { CONTROL_PX, rpx } from '../../tokens';

const DEFAULT_SIZE = 64;
const MOODS = ['idle', 'welcome', 'success', 'error'];
const VARIANTS = ['plain', 'cap', 'glasses', 'headphone', 'scarf'];

function boxStyle(size: number): string {
  const clamped = Math.min(CONTROL_PX.duckMax, Math.max(CONTROL_PX.duckMin, Math.round(size)));
  return `width: ${rpx(clamped)}; height: ${rpx(clamped)};`;
}

Component({
  properties: {
    size: { type: Number, value: DEFAULT_SIZE },
    mood: { type: String, value: 'idle' },
    variant: { type: String, value: 'plain' },
  },
  data: {
    boxStyle: boxStyle(DEFAULT_SIZE),
    safeMood: 'idle',
    safeVariant: 'plain',
  },
  lifetimes: {
    attached(): void {
      this.setData({
        boxStyle: boxStyle(this.properties.size),
        safeMood: MOODS.includes(this.properties.mood) ? this.properties.mood : 'idle',
        safeVariant: VARIANTS.includes(this.properties.variant) ? this.properties.variant : 'plain',
      });
    },
  },
  observers: {
    size(value: number): void {
      this.setData({ boxStyle: boxStyle(value) });
    },
    mood(value: string): void {
      this.setData({ safeMood: MOODS.includes(value) ? value : 'idle' });
    },
    variant(value: string): void {
      this.setData({ safeVariant: VARIANTS.includes(value) ? value : 'plain' });
    },
  },
});
