const api = require('../../utils/api');

const DEADLINES = [{label:'1小时后',hours:1},{label:'6小时后',hours:6},{label:'24小时后',hours:24},{label:'3天后',hours:72},{label:'7天后',hours:168},{label:'30天后',hours:720}];
function deadlineISO(i){return new Date(Date.now()+DEADLINES[i].hours*3600*1000).toISOString();}

Page({
  data: { title: '', description: '', options: ['', ''], mode: 'single', maxChoices: 2,
          anonymous: false, afterDeadline: false, deadlines: DEADLINES, deadlineIdx: 2, submitting: false },
  onTitle(e){this.setData({title:e.detail.value});}, onDesc(e){this.setData({description:e.detail.value});},
  onOption(e){const o=this.data.options.slice();o[e.currentTarget.dataset.i]=e.detail.value;this.setData({options:o});},
  addOption(){if(this.data.options.length<20)this.setData({options:this.data.options.concat('')});},
  delOption(e){if(this.data.options.length>2){const o=this.data.options.slice();o.splice(e.currentTarget.dataset.i,1);this.setData({options:o});}},
  moveOption(e){
    const i=Number(e.currentTarget.dataset.i), dir=Number(e.currentTarget.dataset.dir);
    const j=i+dir, o=this.data.options.slice();
    if(j<0||j>=o.length)return;
    const t=o[i];o[i]=o[j];o[j]=t;this.setData({options:o});
  },
  filledCount(){return this.data.options.map((s)=>s.trim()).filter(Boolean).length;},
  clampMax(v){
    const cap=Math.max(2,this.filledCount());
    return Math.min(cap,Math.max(2,Math.floor(Number(v)||2)));
  },
  stepMax(e){this.setData({maxChoices:this.clampMax(this.data.maxChoices+Number(e.currentTarget.dataset.dir))});},
  onMaxChoices(e){this.setData({maxChoices:this.clampMax(e.detail.value)});},
  onMode(e){this.setData({mode:e.detail.value});},
  onAnonymous(e){this.setData({anonymous:e.detail.value});},
  onAfterDeadline(e){this.setData({afterDeadline:e.detail.value});},
  onDeadline(e){this.setData({deadlineIdx:Number(e.detail.value)});},
  submit() {
    if (this.data.submitting) return;
    const options = this.data.options.map((s) => s.trim()).filter(Boolean);
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    if (options.length < 2) return wx.showToast({title:'至少两个选项',icon:'none'});
    if (new Set(options).size !== options.length)
      return wx.showToast({title:'选项不能重复',icon:'none'});
    this.setData({ submitting: true });
    api.request('POST', '/activities', {
      type: 'vote', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: deadlineISO(this.data.deadlineIdx),
      config: { options, mode: this.data.mode,
                maxChoices: this.data.mode === 'multiple' ? this.clampMax(this.data.maxChoices) : 1,
                anonymous: this.data.anonymous,
                resultVisibility: this.data.afterDeadline ? 'after_deadline' : 'after_vote' }
    }).then((d) => wx.redirectTo({ url: '/pages/result/index?token=' + d.share_token }))
      .catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  }
});
