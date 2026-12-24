const api = require('../../utils/api');

function parseNames(text) {
  const seen = {};
  return (text || '').split(/[\n,，、;；\s]+/).map((s) => s.trim()).filter((s) => {
    if (!s || seen[s]) return false;
    seen[s] = true; return true;
  });
}

Page({
  data: { title: '', namesText: '', groupCount: 2, nameCount: 0, perGroupText: '' },
  onTitle(e){this.setData({title:e.detail.value});},
  onNames(e){this.setData({namesText:e.detail.value}, () => this.updateStats());},
  onGroupCount(e){const n=parseInt(e.detail.value,10);this.setData({groupCount:isNaN(n)?'':n}, () => this.updateStats());},
  stepGroup(e){
    const next = (Number(this.data.groupCount) || 2) + Number(e.currentTarget.dataset.step);
    if (next < 2) return;
    this.setData({groupCount: next}, () => this.updateStats());
  },
  updateStats() {
    const count = parseNames(this.data.namesText).length;
    const g = Number(this.data.groupCount) || 0;
    let perGroupText = '';
    if (count && g >= 1) {
      const lo = Math.floor(count / g), hi = Math.ceil(count / g);
      perGroupText = lo === hi ? ('每组 ' + lo + ' 人') : ('每组约 ' + lo + '–' + hi + ' 人');
    }
    this.setData({ nameCount: count, perGroupText });
  },
  submit() {
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    const names = parseNames(this.data.namesText);
    if (names.length < 2) return wx.showToast({title:'至少填写 2 个名字',icon:'none'});
    const groupCount = Number(this.data.groupCount) || 0;
    if (groupCount < 2) return wx.showToast({title:'组数至少为 2',icon:'none'});
    if (groupCount > names.length) return wx.showToast({title:'组数不能超过人数',icon:'none'});
    api.request('POST', '/activities', {
      type: 'grouping', title: this.data.title.trim(), description: '',
      deadline: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      config: { names, group_count: groupCount }
    }).then((d) => wx.redirectTo({ url: '/pages/result/index?token=' + d.share_token }))
      .catch(api.toastError);
  }
});
