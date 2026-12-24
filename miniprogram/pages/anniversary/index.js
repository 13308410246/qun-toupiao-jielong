
function daysText(date,yearly){const now=new Date();now.setHours(0,0,0,0);let d=new Date(date+'T00:00:00');
if(yearly){d.setFullYear(now.getFullYear());if(d<now)d.setFullYear(now.getFullYear()+1);}
const diff=Math.round((d-now)/86400000);
if(diff===0)return '就是今天🎉';if(diff>0)return '还有 '+diff+' 天';return '已过 '+(-diff)+' 天';}
Page({data:{name:'',date:'',yearly:true,items:[]},
onLoad(){const t=new Date();const p=(n)=>String(n).padStart(2,'0');
this.setData({date:t.getFullYear()+'-'+p(t.getMonth()+1)+'-'+p(t.getDate())});this.load();},
load(){let items=[];try{items=wx.getStorageSync('anniversaries')||[]}catch(e){}
items=items.map(i=>Object.assign({},i,{text:daysText(i.date,i.yearly)}));
items.sort((a,b)=>a.text.localeCompare(b.text));this.setData({items});},
onName(e){this.setData({name:e.detail.value})},onDate(e){this.setData({date:e.detail.value})},onYearly(e){this.setData({yearly:e.detail.value})},
add(){const name=(this.data.name||'').trim();if(!name){wx.showToast({title:'先填名称',icon:'none'});return;}
let items=[];try{items=wx.getStorageSync('anniversaries')||[]}catch(e){}
items.push({id:Date.now(),name,date:this.data.date,yearly:this.data.yearly});
try{wx.setStorageSync('anniversaries',items)}catch(e){}
this.setData({name:''});this.load();wx.showToast({title:'已添加',icon:'success'});},
del(e){let items=[];try{items=wx.getStorageSync('anniversaries')||[]}catch(err){}
items=items.filter(i=>i.id!==e.currentTarget.dataset.id);
try{wx.setStorageSync('anniversaries',items)}catch(err){}this.load();}});
