'use strict';
/** 约会灵感筛选/抽取测试 */
const D = require('../../miniprogram/utils/date-ideas');
let passed = 0, failed = 0;
function assert(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS', name); }
  else { failed++; console.log('  FAIL', name, extra == null ? '' : JSON.stringify(extra)); }
}
assert('灵感库数量', D.IDEAS.length >= 30, D.IDEAS.length);
assert('免费筛选只含0元', D.filterIdeas('free', 'any').every((i) => i.cost === 0));
assert('预算上限生效', D.filterIdeas('low', 'any').every((i) => i.cost <= 100));
assert('场景筛选生效', D.filterIdeas('high', 'food').every((i) => i.scenes.indexOf('food') >= 0));
assert('每个预算x场景组合都有灵感', D.BUDGETS.every((b) => D.SCENES.every((s) => D.filterIdeas(b.key, s.key).length > 0)));
const first = D.drawIdea('low', 'any', '', () => 0);
assert('抽取不重复上一个', D.drawIdea('low', 'any', first.title, () => 0).title !== first.title);
assert('标题唯一', new Set(D.IDEAS.map((i) => i.title)).size === D.IDEAS.length);
console.log(`date-ideas: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
