
const L = require('../../utils/local-tools');
const PRESETS = { '家常': ['红烧肉','番茄炒蛋','青椒肉丝','麻婆豆腐','土豆炖牛肉','清炒时蔬','鱼香肉丝','宫保鸡丁'], '外卖': ['黄焖鸡米饭','兰州拉面','麻辣烫','螺蛳粉','猪脚饭','沙县小吃','煲仔饭','酸菜鱼'], '轻食': ['鸡胸沙拉','荞麦面','玉米红薯','蔬菜汤','三明治','凉拌鸡丝'] };
Page({
  data: { options: PRESETS['家常'].slice(), presetNames: Object.keys(PRESETS), preset: '家常', result: '', rolling: false, custom: '' },
  onPreset(e) { const p = e.currentTarget.dataset.p; this.setData({ preset: p, options: PRESETS[p].slice(), result: '' }); },
  onCustom(e) { this.setData({ custom: e.detail.value }); },
  addCustom() { const v = this.data.custom.trim(); if (!v) return; if (this.data.options.indexOf(v) >= 0) { wx.showToast({ title: '已经有了', icon: 'none' }); return; } this.setData({ options: this.data.options.concat(v), custom: '' }); },
  delOption(e) { const i = e.currentTarget.dataset.i; const o = this.data.options.slice(); o.splice(i, 1); this.setData({ options: o }); },
  pick() {
    if (this.data.rolling) return;
    if (!this.data.options.length) { wx.showToast({ title: '先加几个选项', icon: 'none' }); return; }
    const last = this.data.result; this.setData({ rolling: true });
    let n = 0; const tick = () => { n++; this.setData({ result: L.pickOne(this.data.options, '') });
      if (n < 12) setTimeout(tick, 60 + n * 18); else this.setData({ result: L.pickOne(this.data.options, last), rolling: false }); };
    tick();
  },
  onShareAppMessage() { return { title: '今天吃什么？让鸭鸭帮你选', path: '/pages/eat-what/index' }; }
});
