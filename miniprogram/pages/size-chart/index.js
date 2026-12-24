
const SHOES=[[220,'34','3.5','3','35'],[225,'35','4','3.5','35.5'],[230,'36','4.5','4','36.5'],[235,'37','5','4.5','37.5'],[240,'38','5.5','5','38'],[245,'39','6','5.5','39'],[250,'40','6.5','6','40'],[255,'41','7.5','7','41'],[260,'42','8','7.5','42'],[265,'43','8.5','8','43'],[270,'44','9.5','9','44'],[275,'45','10','9.5','44.5'],[280,'46','10.5','10','45']];
const CLOTH=[['XS','155/80A','US 2','EU 34','UK 6'],['S','160/84A','US 4','EU 36','UK 8'],['M','165/88A','US 6','EU 38','UK 10'],['L','170/92A','US 8','EU 40','UK 12'],['XL','175/96A','US 10','EU 42','UK 14'],['XXL','180/100A','US 12','EU 44','UK 16']];
Page({data:{tab:'shoe',shoeIdx:6,clothIdx:2,shoeLabels:SHOES.map(s=>s[0]+'mm（'+s[1]+'码）'),clothLabels:CLOTH.map(c=>c[0]+'（'+c[1]+'）'),rows:[]},
onLoad(){this.refresh()},setTab(e){this.setData({tab:e.currentTarget.dataset.t},()=>this.refresh())},
onShoe(e){this.setData({shoeIdx:+e.detail.value},()=>this.refresh())},onCloth(e){this.setData({clothIdx:+e.detail.value},()=>this.refresh())},
refresh(){let rows;if(this.data.tab==='shoe'){const s=SHOES[this.data.shoeIdx];rows=[{k:'脚长',v:s[0]+' mm'},{k:'中国码',v:s[1]},{k:'美码 US',v:s[2]},{k:'英码 UK',v:s[3]},{k:'欧码 EU',v:s[4]}];}
else{const c=CLOTH[this.data.clothIdx];rows=[{k:'国际码',v:c[0]},{k:'中国号型',v:c[1]},{k:'美码 US',v:c[2]},{k:'欧码 EU',v:c[3]},{k:'英码 UK',v:c[4]}];}
this.setData({rows});}});
