// 纯本地计算工具逻辑（无后端依赖）：吃什么 / 随机顺序 / 单位换算 / 亲戚称呼 / 房贷月供 / 工资个税
function cleanList(items) {
  const seen = {}; const out = [];
  (items || []).forEach((x) => { const s = String(x == null ? '' : x).trim(); if (s && !seen[s]) { seen[s] = 1; out.push(s); } });
  return out;
}
function pickOne(items, exclude, rand) {
  const list = cleanList(items);
  if (!list.length) return null;
  let pool = list.filter((x) => x !== exclude);
  if (!pool.length) pool = list;
  const r = typeof rand === 'function' ? rand() : Math.random();
  return pool[Math.min(pool.length - 1, Math.floor(r * pool.length))];
}
function shuffle(items, rand) {
  const a = cleanList(items).slice();
  const rnd = typeof rand === 'function' ? rand : Math.random;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
const UNITS = {
  length: { label: '长度', base: 'm', units: { km: ['千米', 1000], m: ['米', 1], cm: ['厘米', 0.01], mm: ['毫米', 0.001], li: ['里', 500], zhang: ['丈', 10 / 3], chi: ['尺', 1 / 3], cun: ['寸', 1 / 30], mi: ['英里', 1609.344], yd: ['码', 0.9144], ft: ['英尺', 0.3048], inch: ['英寸', 0.0254] } },
  weight: { label: '重量', base: 'kg', units: { t: ['吨', 1000], kg: ['千克', 1], g: ['克', 0.001], jin: ['斤', 0.5], liang: ['两', 0.05], lb: ['磅', 0.45359237], oz: ['盎司', 0.028349523125] } },
  area: { label: '面积', base: 'm2', units: { km2: ['平方千米', 1e6], m2: ['平方米', 1], mu: ['亩', 2000 / 3], ha: ['公顷', 10000], ft2: ['平方英尺', 0.09290304] } },
  volume: { label: '体积', base: 'l', units: { m3: ['立方米', 1000], l: ['升', 1], ml: ['毫升', 0.001], gal: ['加仑(美)', 3.785411784] } },
  temp: { label: '温度', base: 'c', units: { c: ['摄氏度', 1], f: ['华氏度', 1], k: ['开尔文', 1] } }
};
function convertUnit(cat, from, to, value) {
  const c = UNITS[cat]; if (!c || !c.units[from] || !c.units[to] || !isFinite(value)) return null;
  if (cat === 'temp') {
    let celsius = value;
    if (from === 'f') celsius = (value - 32) * 5 / 9;
    if (from === 'k') celsius = value - 273.15;
    if (to === 'f') return celsius * 9 / 5 + 32;
    if (to === 'k') return celsius + 273.15;
    return celsius;
  }
  return value * c.units[from][1] / c.units[to][1];
}
// 亲戚称呼：关系链（爸爸/妈妈/哥哥/姐姐/弟弟/妹妹/儿子/女儿/丈夫/妻子）→ 称呼
const REL = { father: '爸爸', mother: '妈妈', elderBrother: '哥哥', elderSister: '姐姐', youngerBrother: '弟弟', youngerSister: '妹妹', son: '儿子', daughter: '女儿', husband: '丈夫', wife: '妻子' };
const KINSHIP = {
  'father': '爸爸', 'mother': '妈妈', 'elderBrother': '哥哥', 'elderSister': '姐姐', 'youngerBrother': '弟弟', 'youngerSister': '妹妹',
  'son': '儿子', 'daughter': '女儿', 'husband': '丈夫', 'wife': '妻子',
  'father,father': '爷爷', 'father,mother': '奶奶', 'mother,father': '外公', 'mother,mother': '外婆',
  'father,elderBrother': '伯伯', 'father,youngerBrother': '叔叔', 'father,elderSister': '姑妈', 'father,youngerSister': '姑姑',
  'mother,elderBrother': '大舅', 'mother,youngerBrother': '小舅', 'mother,elderSister': '大姨', 'mother,youngerSister': '小姨',
  'father,elderBrother,wife': '伯母', 'father,youngerBrother,wife': '婶婶', 'father,elderSister,husband': '姑父', 'father,youngerSister,husband': '姑父',
  'mother,elderBrother,wife': '大舅妈', 'mother,youngerBrother,wife': '小舅妈', 'mother,elderSister,husband': '大姨父', 'mother,youngerSister,husband': '小姨父',
  'elderBrother,wife': '嫂子', 'youngerBrother,wife': '弟妹', 'elderSister,husband': '姐夫', 'youngerSister,husband': '妹夫',
  'son,wife': '儿媳', 'daughter,husband': '女婿', 'son,son': '孙子', 'son,daughter': '孙女', 'daughter,son': '外孙', 'daughter,daughter': '外孙女',
  'husband,father': '公公', 'husband,mother': '婆婆', 'wife,father': '岳父', 'wife,mother': '岳母',
  'father,father,father': '曾祖父', 'father,father,mother': '曾祖母',
  'father,elderBrother,son': '堂哥/堂弟', 'father,elderBrother,daughter': '堂姐/堂妹', 'father,youngerBrother,son': '堂哥/堂弟', 'father,youngerBrother,daughter': '堂姐/堂妹',
  'father,elderSister,son': '表哥/表弟', 'father,elderSister,daughter': '表姐/表妹', 'mother,elderBrother,son': '表哥/表弟', 'mother,elderBrother,daughter': '表姐/表妹',
  'mother,youngerSister,son': '表哥/表弟', 'mother,youngerSister,daughter': '表姐/表妹'
};
function kinshipTerm(chain) {
  if (!chain || !chain.length) return null;
  const key = chain.join(',');
  if (KINSHIP[key]) return KINSHIP[key];
  return null; // 未收录：页面提示按辈分称呼，不瞎猜
}
function mortgage(principal, years, annualRatePct, method) {
  if (!(principal > 0) || !(years > 0) || !(annualRatePct >= 0)) return null;
  const months = Math.round(years * 12); const r = annualRatePct / 100 / 12;
  if (method === 'principal') {
    const base = principal / months;
    const first = base + principal * r;
    const last = base + base * r;
    const totalInterest = r * principal * (months + 1) / 2;
    return { months, monthlyFirst: first, monthlyLast: last, monthlyDecrease: base * r, totalInterest, totalPayment: principal + totalInterest };
  }
  const monthly = r === 0 ? principal / months : principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
  return { months, monthly, totalInterest: monthly * months - principal, totalPayment: monthly * months };
}
// 工资个税：累计预扣法（年累计应纳税所得额分档），五险一金按比例，专项附加扣除月额
const TAX_BRACKETS = [[36000, 0.03, 0], [144000, 0.10, 2520], [300000, 0.20, 16920], [420000, 0.25, 31920], [660000, 0.30, 52920], [960000, 0.35, 85920], [Infinity, 0.45, 181920]];
function annualTax(taxable) {
  if (!(taxable > 0)) return 0;
  for (const [cap, rate, deduct] of TAX_BRACKETS) if (taxable <= cap) return Math.max(0, taxable * rate - deduct);
  return 0;
}
function salaryTax(monthlySalary, insuranceRatePct, fundRatePct, specialDeduction) {
  if (!(monthlySalary > 0)) return null;
  const insurance = monthlySalary * (insuranceRatePct || 0) / 100;
  const fund = monthlySalary * (fundRatePct || 0) / 100;
  const monthlyTaxable = Math.max(0, monthlySalary - insurance - fund - 5000 - (specialDeduction || 0));
  const months = [];
  let paid = 0;
  for (let m = 1; m <= 12; m++) {
    const cumTax = annualTax(monthlyTaxable * m);
    const tax = Math.max(0, cumTax - paid); paid += tax;
    months.push({ month: m, tax, takeHome: monthlySalary - insurance - fund - tax });
  }
  return { insurance, fund, monthlyTaxable, months, annualTax: paid, avgTakeHome: months.reduce((s, x) => s + x.takeHome, 0) / 12 };
}
module.exports = { cleanList, pickOne, shuffle, UNITS, convertUnit, REL, kinshipTerm, mortgage, annualTax, salaryTax };
