const api = require('../../utils/api');

const DEADLINES = [{label:'1小时后',hours:1},{label:'6小时后',hours:6},{label:'24小时后',hours:24},{label:'3天后',hours:72},{label:'7天后',hours:168}];
function deadlineISO(i){return new Date(Date.now()+DEADLINES[i].hours*3600*1000).toISOString();}
function newField(){return {label:'',type:'text',options:['',''],required:true};}

Page({
  data: { title: '', description: '', fields: [{label:'姓名',type:'text',options:['',''],required:true}],
          deadlines: DEADLINES, deadlineIdx: 3 },
  onTitle(e){this.setData({title:e.detail.value});}, onDesc(e){this.setData({description:e.detail.value});},
  onDeadline(e){this.setData({deadlineIdx:Number(e.detail.value)});},
  onFieldLabel(e){const f=this.data.fields.slice();f[e.currentTarget.dataset.i].label=e.detail.value;this.setData({fields:f});},
  onFieldType(e){const f=this.data.fields.slice();f[e.currentTarget.dataset.i].type=e.currentTarget.dataset.type;this.setData({fields:f});},
  onFieldRequired(e){const f=this.data.fields.slice();f[e.currentTarget.dataset.i].required=e.detail.value;this.setData({fields:f});},
  addField(){if(this.data.fields.length<8)this.setData({fields:this.data.fields.concat(newField())});
             else wx.showToast({title:'最多 8 个字段',icon:'none'});},
  delField(e){if(this.data.fields.length>1){const f=this.data.fields.slice();f.splice(e.currentTarget.dataset.i,1);this.setData({fields:f});}
              else wx.showToast({title:'至少保留 1 个字段',icon:'none'});},
  onOpt(e){const f=this.data.fields.slice();f[e.currentTarget.dataset.i].options[e.currentTarget.dataset.j]=e.detail.value;this.setData({fields:f});},
  addOpt(e){const f=this.data.fields.slice();const o=f[e.currentTarget.dataset.i].options;
            if(o.length<10){o.push('');this.setData({fields:f});}
            else wx.showToast({title:'最多 10 个选项',icon:'none'});},
  delOpt(e){const f=this.data.fields.slice();const o=f[e.currentTarget.dataset.i].options;
            if(o.length>2){o.splice(e.currentTarget.dataset.j,1);this.setData({fields:f});}
            else wx.showToast({title:'至少保留 2 个选项',icon:'none'});},
  submit() {
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    const fields = [];
    for (let i = 0; i < this.data.fields.length; i++) {
      const f = this.data.fields[i];
      const label = f.label.trim();
      if (!label) return wx.showToast({title:'请填写第 ' + (i+1) + ' 个字段名',icon:'none'});
      let options = [];
      if (f.type === 'choice') {
        options = f.options.map((s) => s.trim()).filter(Boolean);
        if (options.length < 2) return wx.showToast({title:'「' + label + '」至少两个选项',icon:'none'});
      }
      fields.push({ label, type: f.type, options, required: !!f.required });
    }
    api.request('POST', '/activities', {
      type: 'form', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: deadlineISO(this.data.deadlineIdx),
      config: { fields }
    }).then((d) => wx.redirectTo({ url: '/pages/result/index?token=' + d.share_token }))
      .catch(api.toastError);
  }
});
