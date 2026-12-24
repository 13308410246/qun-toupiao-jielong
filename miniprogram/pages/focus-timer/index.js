
Page({data:{focusMin:25,breakMin:5,focusOpts:[15,25,30,45,60],breakOpts:[5,10,15],phase:'focus',left:25*60,clock:'25:00',running:false,doneCount:0},
timer:null,
fmt(s){const p=(n)=>String(n).padStart(2,'0');return p(Math.floor(s/60))+':'+p(s%60)},
setFocus(e){const v=+e.currentTarget.dataset.v;this.stop();this.setData({focusMin:v,phase:'focus',left:v*60,clock:this.fmt(v*60)})},
setBreak(e){this.setData({breakMin:+e.currentTarget.dataset.v})},
toggle(){if(this.data.running){this.stop();return;}
this.setData({running:true});
this.timer=setInterval(()=>{let left=this.data.left-1;
if(left<=0){wx.vibrateLong({});const toBreak=this.data.phase==='focus';
const mins=toBreak?this.data.breakMin:this.data.focusMin;
this.setData({phase:toBreak?'break':'focus',left:mins*60,clock:this.fmt(mins*60),doneCount:this.data.doneCount+(toBreak?1:0)});
wx.showToast({title:toBreak?'专注完成，休息一下':'休息结束，继续专注',icon:'none'});return;}
this.setData({left,clock:this.fmt(left)});},1000);},
stop(){if(this.timer)clearInterval(this.timer);this.timer=null;this.setData({running:false})},
reset(){this.stop();this.setData({phase:'focus',left:this.data.focusMin*60,clock:this.fmt(this.data.focusMin*60)})},
onUnload(){this.stop()}});
