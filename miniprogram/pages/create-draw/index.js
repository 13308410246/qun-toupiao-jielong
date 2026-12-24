const api = require('../../utils/api');

const DEADLINES = [{label:'1小时后',hours:1},{label:'6小时后',hours:6},{label:'24小时后',hours:24},{label:'3天后',hours:72},{label:'7天后',hours:168}];
function deadlineISO(i){return new Date(Date.now()+DEADLINES[i].hours*3600*1000).toISOString();}

Page({
  data: { title: '', mode: 'signup', namesText: '', prizes: [{name:'一等奖',count:1}],
          deadlines: DEADLINES, deadlineIdx: 2 },
  onTitle(e){this.setData({title:e.detail.value});},
  onMode(e){this.setData({mode:e.detail.value});},
  onNames(e){this.setData({namesText:e.detail.value});},
  onPrizeName(e){const p=this.data.prizes.slice();p[e.currentTarget.dataset.i].name=e.detail.value;this.setData({prizes:p});},
  onPrizeCount(e){const p=this.data.prizes.slice();p[e.currentTarget.dataset.i].count=Number(e.detail.value)||1;this.setData({prizes:p});},
  addPrize(){this.setData({prizes:this.data.prizes.concat({name:'',count:1})});},
  onDeadline(e){this.setData({deadlineIdx:Number(e.detail.value)});},
  submit() {
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    const names = this.data.namesText.split(/[\n,，]/).map((s) => s.trim()).filter(Boolean);
    if (this.data.mode === 'list' && !names.length) return wx.showToast({title:'请填写参与名单',icon:'none'});
    api.request('POST', '/activities', {
      type: 'draw', title: this.data.title.trim(), deadline: deadlineISO(this.data.deadlineIdx),
      config: { mode: this.data.mode, names, prizes: this.data.prizes }
    }).then((d) => wx.redirectTo({ url: '/pages/result/index?token=' + d.share_token }))
      .catch(api.toastError);
  }
});
