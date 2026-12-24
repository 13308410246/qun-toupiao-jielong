
function rnd(a,b){return a+Math.floor(Math.random()*(b-a+1))}
Page({data:{levels:[{v:1,t:'20以内加减'},{v:2,t:'100以内加减'},{v:3,t:'乘除混合'}],level:1,question:'',answer:'',expected:0,score:0,right:0,total:0,streak:0,feedback:''},
onLoad(){this.next()},
setLevel(e){this.setData({level:+e.currentTarget.dataset.v},()=>this.next())},
next(){const lv=this.data.level;let q,a;
if(lv===1){const x=rnd(2,20),y=rnd(1,20);if(Math.random()<0.5){q=x+' + '+y;a=x+y}else{const m=Math.max(x,y),n=Math.min(x,y);q=m+' - '+n;a=m-n}}
else if(lv===2){const x=rnd(11,99),y=rnd(11,99);if(Math.random()<0.5){q=x+' + '+y;a=x+y}else{const m=Math.max(x,y),n=Math.min(x,y);q=m+' - '+n;a=m-n}}
else if(Math.random()<0.5){const x=rnd(2,9),y=rnd(2,9);q=x+' × '+y;a=x*y}
else{const y=rnd(2,9),a0=rnd(2,9);q=(y*a0)+' ÷ '+y;a=a0}
this.setData({question:q,expected:a,answer:'',feedback:''});},
onAnswer(e){this.setData({answer:e.detail.value})},
submit(){if(this.data.answer===''||this.data.answer===null){wx.showToast({title:'先填答案',icon:'none'});return;}
const ok=parseInt(this.data.answer,10)===this.data.expected;
const streak=ok?this.data.streak+1:0;
this.setData({total:this.data.total+1,right:this.data.right+(ok?1:0),streak,
score:this.data.score+(ok?10+Math.min(streak,5)*2:0),
feedback:ok?'答对啦 🎉':'不对，正确答案是 '+this.data.expected});
if(ok)setTimeout(()=>this.next(),700);}});
