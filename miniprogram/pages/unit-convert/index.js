
const L = require('../../utils/local-tools');
function unitList(cat) { return Object.keys(L.UNITS[cat].units).map((k) => ({ key: k, label: L.UNITS[cat].units[k][0] })); }
Page({
  data: { cats: Object.keys(L.UNITS).map((k) => ({ key: k, label: L.UNITS[k].label })), cat: 'length', units: unitList('length'), fromIdx: 0, toIdx: 1, value: '1', result: '' },
  onLoad() { this.calc(); },
  onCat(e) { const cat = e.currentTarget.dataset.c; this.setData({ cat, units: unitList(cat), fromIdx: 0, toIdx: 1 }, () => this.calc()); },
  onFrom(e) { this.setData({ fromIdx: Number(e.detail.value) }, () => this.calc()); },
  onTo(e) { this.setData({ toIdx: Number(e.detail.value) }, () => this.calc()); },
  onValue(e) { this.setData({ value: e.detail.value }, () => this.calc()); },
  swap() { this.setData({ fromIdx: this.data.toIdx, toIdx: this.data.fromIdx }, () => this.calc()); },
  calc() {
    const v = parseFloat(this.data.value);
    const r = L.convertUnit(this.data.cat, this.data.units[this.data.fromIdx].key, this.data.units[this.data.toIdx].key, v);
    this.setData({ result: r === null ? '' : String(Math.round(r * 1e6) / 1e6) });
  },
  onShareAppMessage() { return { title: '单位换算：斤、亩、里、英尺一键换', path: '/pages/unit-convert/index' }; }
});
