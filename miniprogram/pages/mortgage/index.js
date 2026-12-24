
const L = require('../../utils/local-tools');
const fmt = (n) => Math.round(n).toLocaleString('zh-CN');
Page({
  data: { amount: '100', years: 30, rate: '3.1', method: 'installment', result: null },
  onLoad() { this.calc(); },
  onAmount(e) { this.setData({ amount: e.detail.value }, () => this.calc()); },
  onRate(e) { this.setData({ rate: e.detail.value }, () => this.calc()); },
  onYears(e) { this.setData({ years: Number(e.detail.value) }, () => this.calc()); },
  onMethod(e) { this.setData({ method: e.currentTarget.dataset.m }, () => this.calc()); },
  calc() {
    const r = L.mortgage(parseFloat(this.data.amount) * 10000, this.data.years, parseFloat(this.data.rate), this.data.method);
    this.setData({ result: r ? { monthly: fmt(r.monthly || r.monthlyFirst), monthlyLast: r.monthlyLast ? fmt(r.monthlyLast) : '', decrease: r.monthlyDecrease ? fmt(r.monthlyDecrease) : '', totalInterest: fmt(r.totalInterest), totalPayment: fmt(r.totalPayment), months: r.months } : null });
  },
  onShareAppMessage() { return { title: '房贷月供：等额本息、本金一键算', path: '/pages/mortgage/index' }; }
});
