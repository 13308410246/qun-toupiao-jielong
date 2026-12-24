
const L = require('../../utils/local-tools');
const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2 });
Page({
  data: { salary: '20000', insuranceRate: '10.5', fundRate: '7', special: '1000', result: null },
  onLoad() { this.calc(); },
  onSalary(e) { this.setData({ salary: e.detail.value }, () => this.calc()); },
  onInsurance(e) { this.setData({ insuranceRate: e.detail.value }, () => this.calc()); },
  onFund(e) { this.setData({ fundRate: e.detail.value }, () => this.calc()); },
  onSpecial(e) { this.setData({ special: e.detail.value }, () => this.calc()); },
  calc() {
    const r = L.salaryTax(parseFloat(this.data.salary), parseFloat(this.data.insuranceRate) || 0, parseFloat(this.data.fundRate) || 0, parseFloat(this.data.special) || 0);
    this.setData({ result: r ? { insurance: fmt(r.insurance), fund: fmt(r.fund), firstTax: fmt(r.months[0].tax), firstTake: fmt(r.months[0].takeHome), lastTax: fmt(r.months[11].tax), annualTax: fmt(r.annualTax), avgTake: fmt(r.avgTakeHome) } : null });
  },
  onShareAppMessage() { return { title: '工资个税：到手工资一键算', path: '/pages/salary-tax/index' }; }
});
