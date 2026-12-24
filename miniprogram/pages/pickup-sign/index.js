
Page({data:{text:'',color:'#FFD94D',scroll:true,show:false,colors:[{t:'鸭鸭黄',v:'#FFD94D'},{t:'白色',v:'#FFFFFF'},{t:'粉色',v:'#FF9EBB'},{t:'青色',v:'#5EEAD4'}]},
onText(e){this.setData({text:e.detail.value})},setColor(e){this.setData({color:e.currentTarget.dataset.v})},
onScroll(e){this.setData({scroll:e.detail.value})},
open(){if(!(this.data.text||'').trim()){wx.showToast({title:'先填灯牌文字',icon:'none'});return;}
this.setData({show:true});wx.setKeepScreenOn({keepScreenOn:true});},
close(){this.setData({show:false});wx.setKeepScreenOn({keepScreenOn:false});},
onUnload(){wx.setKeepScreenOn({keepScreenOn:false})}});
