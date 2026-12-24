
Page({data:{kwh:'',water:'',p1:'0.558',p2:'0.608',p3:'0.858',wp:'4.5',done:false,total:'0.00',elecFee:'0.00',waterFee:'0.00',t1:0,t2:0,t3:0,f1:'0.00',f2:'0.00',f3:'0.00'},
onKwh(e){this.setData({kwh:e.detail.value})},onWater(e){this.setData({water:e.detail.value})},
onP1(e){this.setData({p1:e.detail.value})},onP2(e){this.setData({p2:e.detail.value})},onP3(e){this.setData({p3:e.detail.value})},onWp(e){this.setData({wp:e.detail.value})},
calc(){const k=Math.max(0,parseFloat(this.data.kwh)||0),wt=Math.max(0,parseFloat(this.data.water)||0);
const t1=Math.min(k,210),t2=Math.max(0,Math.min(k,400)-210),t3=Math.max(0,k-400);
const f1=t1*(parseFloat(this.data.p1)||0),f2=t2*(parseFloat(this.data.p2)||0),f3=t3*(parseFloat(this.data.p3)||0);
const ef=f1+f2+f3,wf=wt*(parseFloat(this.data.wp)||0);const m=(n)=>n.toFixed(2);
this.setData({done:true,t1,t2,t3,f1:m(f1),f2:m(f2),f3:m(f3),elecFee:m(ef),waterFee:m(wf),total:m(ef+wf)});}});
