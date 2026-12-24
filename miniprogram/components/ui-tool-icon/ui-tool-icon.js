// Miles ui-tool-icon 的 JS 版：glyph/tone 由页面按他的 tool-icons 注册表传入
Component({
  properties: { glyph: { type: String, value: '🧰' }, tone: { type: String, value: 'butter' }, size: { type: Number, value: 44 } },
  data: { boxStyle: '' },
  lifetimes: { attached() { this.refresh(); } },
  observers: { 'size'() { this.refresh(); } },
  methods: { refresh() { const s = Math.min(96, Math.max(28, Math.round(this.properties.size))); const r = Math.round(s*2); this.setData({ boxStyle: 'width:'+r+'rpx;height:'+r+'rpx;font-size:'+Math.round(r*0.52)+'rpx;' }); } }
});
