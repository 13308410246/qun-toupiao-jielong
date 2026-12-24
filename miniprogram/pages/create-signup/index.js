const api = require('../../utils/api');

const DEADLINES = [{label:'1小时后',hours:1},{label:'6小时后',hours:6},{label:'24小时后',hours:24},{label:'3天后',hours:72},{label:'7天后',hours:168}];
function deadlineISO(i){return new Date(Date.now()+DEADLINES[i].hours*3600*1000).toISOString();}

Page({
  data: { title: '', description: '', capacity: '', withCount: false, withRemark: true,
          deadlines: DEADLINES, deadlineIdx: 2 },
  onTitle(e){this.setData({title:e.detail.value});}, onDesc(e){this.setData({description:e.detail.value});},
  onCapacity(e){this.setData({capacity:e.detail.value});},
  onCount(e){this.setData({withCount:e.detail.value});}, onRemark(e){this.setData({withRemark:e.detail.value});},
  onDeadline(e){this.setData({deadlineIdx:Number(e.detail.value)});},
  submit() {
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    api.request('POST', '/activities', {
      type: 'signup', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: deadlineISO(this.data.deadlineIdx),
      config: { capacity: Number(this.data.capacity) || 0,
                fields: { count: this.data.withCount, remark: this.data.withRemark } }
    }).then((d) => wx.redirectTo({ url: '/pages/result/index?token=' + d.share_token }))
      .catch(api.toastError);
  }
});
