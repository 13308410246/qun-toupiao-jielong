
const L = require('../../utils/local-tools');
Page({
  data: { rels: Object.keys(L.REL).map((k) => ({ key: k, label: L.REL[k] })), chain: [], chainText: '', term: '', unknown: false },
  add(e) {
    if (this.data.chain.length >= 4) { wx.showToast({ title: '最多四层关系', icon: 'none' }); return; }
    const chain = this.data.chain.concat(e.currentTarget.dataset.k);
    const term = L.kinshipTerm(chain);
    this.setData({ chain, chainText: chain.map((k) => L.REL[k]).join('的'), term: term || '', unknown: !term });
  },
  back() { const chain = this.data.chain.slice(0, -1); const term = L.kinshipTerm(chain);
    this.setData({ chain, chainText: chain.map((k) => L.REL[k]).join('的'), term: term || '', unknown: chain.length > 0 && !term }); },
  clear() { this.setData({ chain: [], chainText: '', term: '', unknown: false }); },
  onShareAppMessage() { return { title: '亲戚称呼：爸爸的哥哥叫什么？', path: '/pages/kinship/index' }; }
});
