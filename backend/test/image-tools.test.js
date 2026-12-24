'use strict';
/** 本地图片工具几何测试：压缩/拼接/九宫格 */
const I = require('../../miniprogram/utils/image-tools');
let passed = 0, failed = 0;
function assert(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS', name); }
  else { failed++; console.log('  FAIL', name, extra == null ? '' : JSON.stringify(extra)); }
}
const c = I.compressPlan(4000, 3000, 1280);
assert('压缩等比缩放', c.width === 1280 && c.height === 960, c);
assert('小图不放大', I.compressPlan(800, 600, 1280).scale === 1);
assert('压缩非法输入', I.compressPlan(0, 100, 1280) === null);
const s = I.stitchPlan([{ width: 1000, height: 500 }, { width: 500, height: 500 }], 1000, 10);
assert('拼接总高含间距', s.height === 500 + 10 + 1000, s.height);
assert('拼接行偏移', s.rows[1].y === 510, s.rows);
assert('拼接空列表', I.stitchPlan([], 1000, 0) === null);
const g = I.gridPlan(1200, 900);
assert('九宫格取中间方块', g.side === 900 && g.offsetX === 150 && g.cell === 300, g);
assert('九宫格9格顺序', g.cells.length === 9 && g.cells[8].sx === 750 && g.cells[8].sy === 600, g.cells[8]);
assert('九宫格非法输入', I.gridPlan(0, 0) === null);
assert('字节格式化', I.formatBytes(1536) === '1.5 KB' && I.formatBytes(1048576) === '1.00 MB');
console.log(`image-tools: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
