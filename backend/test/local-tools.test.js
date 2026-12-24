'use strict';
/** 纯本地工具逻辑测试：吃什么/随机顺序/单位换算/亲戚称呼/房贷月供/工资个税 */
const L = require('../../miniprogram/utils/local-tools');
let passed = 0, failed = 0;
function assert(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS', name); }
  else { failed++; console.log('  FAIL', name, extra == null ? '' : JSON.stringify(extra)); }
}
assert('吃什么排除上次', L.pickOne(['a', 'b'], 'a', () => 0) === 'b');
assert('吃什么空列表', L.pickOne([], '') === null);
assert('随机顺序去重去空', L.shuffle(['a', 'a', 'b', ' '], () => 0).sort().join() === 'a,b');
assert('里→米', Math.abs(L.convertUnit('length', 'li', 'm', 1) - 500) < 1e-9);
assert('斤→千克', Math.abs(L.convertUnit('weight', 'jin', 'kg', 2) - 1) < 1e-9);
assert('亩→平方米', Math.abs(L.convertUnit('area', 'mu', 'm2', 1) - 666.667) < 0.01);
assert('摄氏→华氏', Math.abs(L.convertUnit('temp', 'c', 'f', 100) - 212) < 1e-9);
assert('非法单位', L.convertUnit('length', 'x', 'm', 1) === null);
assert('爸爸的哥哥=伯伯', L.kinshipTerm(['father', 'elderBrother']) === '伯伯');
assert('妈妈的妈妈=外婆', L.kinshipTerm(['mother', 'mother']) === '外婆');
assert('儿子的妻子=儿媳', L.kinshipTerm(['son', 'wife']) === '儿媳');
assert('未收录不瞎猜', L.kinshipTerm(['father', 'father', 'father', 'father']) === null);
const m = L.mortgage(1000000, 30, 3.1, 'installment');
assert('房贷等额本息月供', Math.abs(m.monthly - 4270.16) < 1, m.monthly);
const p = L.mortgage(120000, 1, 12, 'principal');
assert('房贷等额本金首月', Math.abs(p.monthlyFirst - 11200) < 0.01, p.monthlyFirst);
assert('房贷非法输入', L.mortgage(0, 30, 3.1) === null);
assert('个税档界', L.annualTax(36000) === 1080);
const s = L.salaryTax(20000, 10.5, 7, 1000);
assert('工资首月个税', Math.abs(s.months[0].tax - 315) < 0.01, s.months[0].tax);
assert('工资累计预扣递增', s.months[11].tax >= s.months[0].tax);
assert('工资非法输入', L.salaryTax(0) === null);
console.log(`local-tools: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
