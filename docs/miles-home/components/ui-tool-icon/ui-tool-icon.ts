/**
 * ui-tool-icon - 每个工具的专属图标瓷砖（零图片包体积）。
 *
 * API
 * - properties: toolId（catalog 工具 id，如 'S02'）、size（逻辑 px，默认 44）
 * - events / slots: none
 *
 * 图形与色调来自 shared/ui/tool-icons 注册表，全表 glyph 唯一；
 * 瓷砖为马卡龙渐变 + 发丝描边 + 多层柔影 + 右上星芒小点，
 * 与 ui-duck 同属小黄鸭软萌高级风。未知 id 走工具箱兜底。
 */
import { rpx } from '../../tokens';
import { toolIcon } from '../../tool-icons/index';

const DEFAULT_SIZE = 44;
const MIN_SIZE = 28;
const MAX_SIZE = 96;
const GLYPH_RATIO = 0.52;

function boxStyle(size: number): string {
  const clamped = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size)));
  return `width: ${rpx(clamped)}; height: ${rpx(clamped)}; font-size: ${rpx(Math.round(clamped * GLYPH_RATIO))};`;
}

Component({
  properties: {
    toolId: { type: String, value: '' },
    size: { type: Number, value: DEFAULT_SIZE },
  },
  data: {
    glyph: '',
    tone: 'butter',
    label: '',
    boxStyle: boxStyle(DEFAULT_SIZE),
  },
  lifetimes: {
    attached(): void {
      this.refresh();
    },
  },
  observers: {
    'toolId, size'(): void {
      this.refresh();
    },
  },
  methods: {
    refresh(): void {
      const spec = toolIcon(this.properties.toolId);
      this.setData({
        glyph: spec.glyph,
        tone: spec.tone,
        label: spec.label,
        boxStyle: boxStyle(this.properties.size),
      });
    },
  },
});
