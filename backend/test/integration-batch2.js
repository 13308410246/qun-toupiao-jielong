'use strict';
/**
 * 前后端联调（批次2）：先静态核对前端每个 api.request 与后端路由一致，
 * 再用前端实际参数在独立端口走 4 个新功能完整链路（含异常路径）。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3109;
const BASE = `http://127.0.0.1:${PORT}/v1`;
const DB = path.join(os.tmpdir(), 'group-tools-integ2-' + Date.now() + '.json');
const FE = process.env.FE_DIR || path.join(__dirname, '..', '..', 'miniprogram');
let passed = 0, failed = 0;
function assert(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS', name); }
  else { failed++; console.log('  FAIL', name, extra ? JSON.stringify(extra) : ''); }
}
async function api(method, p, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  try { return JSON.parse(text); } catch (e) { return { raw: text, status: res.status }; }
}
function walkJs(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walkJs(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

async function main() {
  console.log('== 静态核对：前端 api.request ↔ 后端路由 ==');
  const serverSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'server.js'), 'utf8');
  const backendRoutes = [];
  for (const m of serverSrc.matchAll(/route\('(\w+)',\s*'([^']+)'/g)) {
    backendRoutes.push({ method: m[1], pattern: m[2].replace(/^\/v1/, '') });
  }
  const calls = [];
  for (const file of walkJs(path.join(FE, 'pages'), []).concat(walkJs(path.join(FE, 'utils'), []))) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/api\.request\('(\w+)',/g)) {
      // 取路径表达式：从方法后到顶层逗号（跳过字符串与括号内逗号），
      // 字符串片段原样保留、拼接变量统一成 :param
      let i = m.index + m[0].length;
      let depth = 0; let expr = '';
      while (i < src.length) {
        const ch = src[i];
        if (ch === "'") {
          let j = i + 1;
          while (j < src.length && src[j] !== "'") j++;
          expr += src.slice(i + 1, j);
          i = j + 1;
          continue;
        }
        if (ch === '(' || ch === '[' || ch === '{') depth++;
        if (ch === ')' || ch === ']' || ch === '}') { if (depth === 0) break; depth--; }
        if (ch === ',' && depth === 0) break;
        if (ch === '+') expr += ':param';
        i++;
      }
      // 相邻拼接会产生重复 :param，合并
      const p = expr.replace(/(:param)+/g, ':param');
      calls.push({ method: m[1], path: p, file: path.relative(FE, file) });
    }
  }
  const normalize = (p) => p.split('?')[0].replace(/:[^/]+/g, ':param').replace(/\/$/, '') || '/';
  const backendSet = new Set(backendRoutes.map((r) => r.method + ' ' + normalize(r.pattern)));
  const unmatched = calls.filter((c) => !backendSet.has(c.method + ' ' + normalize(c.path)));
  assert(`前端 ${calls.length} 处 api.request 全部有对应后端路由`, unmatched.length === 0, unmatched);
  for (const need of [
    'POST /truth-dare/draw', 'POST /content/check',
    'POST /activities/:param/freetime',
    'POST /activities/:param/checklist/items',
    'POST /activities/:param/checklist/items/:param/toggle',
    'DELETE /activities/:param/checklist/items/:param'
  ]) {
    assert('新接口前端已调用 ' + need,
      calls.some((c) => c.method + ' ' + normalize(c.path) === need), calls.map((c) => c.method + ' ' + c.path));
  }
  // 首页入口与 app.json 页面一致
  const appJson = JSON.parse(fs.readFileSync(path.join(FE, 'app.json'), 'utf8'));
  const indexJs = fs.readFileSync(path.join(FE, 'utils', 'tools-registry.js'), 'utf8');
  const entryUrls = [...new Set([...indexJs.matchAll(/url: '\/pages\/([^/]+)\/index'/g)]
    .map((m) => 'pages/' + m[1] + '/index'))]
    .filter((u) => !['pages/mine/index', 'pages/records/index', 'pages/tools/index'].includes(u));
  assert('首页工具入口均已注册页面', entryUrls.length >= 33
    && entryUrls.every((u) => appJson.pages.includes(u)), { entryUrls, pages: appJson.pages });
  const tabPaths = (appJson.tabBar && appJson.tabBar.list || []).map((t) => t.pagePath);
  assert('tabBar 四页均已注册且图标存在', JSON.stringify(tabPaths) === JSON.stringify(
    ['pages/index/index', 'pages/tools/index', 'pages/records/index', 'pages/mine/index'])
    && appJson.tabBar.list.every((t) => appJson.pages.includes(t.pagePath)
      && fs.existsSync(path.join(FE, t.iconPath)) && fs.existsSync(path.join(FE, t.selectedIconPath))),
    tabPaths);
  assert('app.json 页面四件套齐全', appJson.pages.length >= 42 && appJson.pages.every((p) =>
    ['js', 'wxml', 'wxss', 'json'].every((ext) => fs.existsSync(path.join(FE, p + '.' + ext)))),
    appJson.pages);

  const homeJs = fs.readFileSync(path.join(FE, 'pages', 'index', 'index.js'), 'utf8');
  const homeWxml = fs.readFileSync(path.join(FE, 'pages', 'index', 'index.wxml'), 'utf8');
  assert('主页分类卡点击进分类页且不展开', homeJs.includes('/pages/category/index?key=')
    && !homeWxml.includes('category-card__tools') && appJson.pages.includes('pages/category/index'), null);
  console.log('== 动态联调：前端实际参数走完整链路 ==');
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: DB, ADMIN_TOKEN: 'test-admin-token', ALLOW_MOCK_LOGIN: '1', JWT_SECRET: 'test-secret' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    for (let i = 0; i < 50; i++) {
      try { const h = await api('GET', '/health'); if (h.code === 0) break; } catch (e) { /* wait */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    const login = async (id) => (await api('POST', '/auth/login', null, { code: 'mock:' + id })).data.token;
    const tkA = await login('integ-alice');
    const tkB = await login('integ-bob');
    const tkC = await login('integ-carol');

    // 真心话大冒险：前端参数 {kind, exclude_id}
    const draw1 = await api('POST', '/truth-dare/draw', tkB, { kind: 'random', exclude_id: '' });
    assert('真心话随机抽题', draw1.code === 0 && !!draw1.data.text, draw1);
    const draw2 = await api('POST', '/truth-dare/draw', tkB,
      { kind: draw1.data.kind, exclude_id: draw1.data.id });
    assert('换一题不重复', draw2.code === 0 && draw2.data.id !== draw1.data.id, draw2);

    // 文字表情包：前端生成前 {text} 检测
    const chkOk = await api('POST', '/content/check', tkB, { text: '收到！马上到' });
    assert('表情文字检测通过', chkOk.code === 0, chkOk);
    const chkBad = await api('POST', '/content/check', tkB, { text: '兼职刷单' });
    assert('表情违规文字拦截 1003', chkBad.code === 1003, chkBad);

    // 空闲对照：复刻 create-freetime 前端参数（明天起 7 天、上午/下午/晚上、截止最后一天前1小时）
    const p2 = (n) => String(n).padStart(2, '0');
    const fmtDate = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    const start = new Date(Date.now() + 24 * 3600 * 1000);
    start.setHours(0, 0, 0, 0);
    const dates = Array.from({ length: 7 }, (_, i) => fmtDate(new Date(start.getTime() + i * 24 * 3600 * 1000)));
    const ft = await api('POST', '/activities', tkA, {
      type: 'freetime', title: '周末聚餐约哪天', description: '',
      deadline: new Date(start.getTime() + 7 * 24 * 3600 * 1000 - 3600 * 1000).toISOString(),
      config: { dates, slots: ['上午', '下午', '晚上'] }
    });
    assert('前端参数创建空闲对照', ft.code === 0, ft);
    const ftDetail = await api('GET', '/activities/' + ft.data.share_token, tkB);
    assert('详情 config 与前端勾选网格对齐', ftDetail.code === 0
      && ftDetail.data.config.dates.length === 7
      && ftDetail.data.freetime.dates.length === 7
      && ftDetail.data.freetime.slots.join(',') === '上午,下午,晚上'
      && ftDetail.data.freetime.submitted === false, ftDetail.data);
    await api('POST', `/activities/${ft.data.id}/freetime`, tkB,
      { name: '小明', slots: [dates[5] + '|晚上', dates[6] + '|下午'] });
    const ftSub = await api('POST', `/activities/${ft.data.id}/freetime`, tkC,
      { name: '小红', slots: [dates[5] + '|晚上'] });
    assert('两人重叠最佳时间在前', ftSub.code === 0
      && ftSub.data.freetime.best[0].date === dates[5]
      && ftSub.data.freetime.best[0].slot === '晚上'
      && ftSub.data.freetime.best[0].count === 2, ftSub.data.freetime.best);

    // 共享清单：复刻 create-checklist 前端参数（90 天截止、items 数组）
    const cl = await api('POST', '/activities', tkA, {
      type: 'checklist', title: '周末露营采购清单', description: '买好就勾上',
      deadline: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
      config: { kind: 'shopping', items: ['帐篷', '烧烤食材', '饮料'] }
    });
    assert('前端参数创建共享清单（90 天截止不超限）', cl.code === 0, cl);
    const clDetail = await api('GET', '/activities/' + cl.data.share_token, tkB);
    assert('清单详情字段与前端渲染对齐', clDetail.code === 0
      && clDetail.data.config.kind === 'shopping'
      && clDetail.data.checklist.items.length === 3
      && clDetail.data.checklist.items.every((i) => 'can_delete' in i && 'done_by_name' in i),
      clDetail.data.checklist);
    const add = await api('POST', `/activities/${cl.data.id}/checklist/items`, tkB, { text: '牛奶两盒' });
    assert('添加条目', add.code === 0 && add.data.checklist.total === 4, add);
    // 前端 toggle 参数 {done: !done, name}
    const tog = await api('POST',
      `/activities/${cl.data.id}/checklist/items/${add.data.id}/toggle`, tkC,
      { done: true, name: '小红' });
    assert('勾选完成进度 25%', tog.code === 0 && tog.data.checklist.percent === 25
      && tog.data.checklist.items.find((i) => i.id === add.data.id).done_by_name === '小红', tog);
    const delBad = await api('DELETE', `/activities/${cl.data.id}/checklist/items/${add.data.id}`, tkC);
    assert('非添加者删除被拒 1007', delBad.code === 1007, delBad);
    const delOk = await api('DELETE', `/activities/${cl.data.id}/checklist/items/${add.data.id}`, tkB);
    assert('添加者删除成功', delOk.code === 0 && delOk.data.checklist.total === 3, delOk);

    // 回归：旧功能前端参数仍通（投票创建+参与）
    const vote = await api('POST', '/activities', tkA, {
      type: 'vote', title: '回归投票', description: '',
      deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      config: { options: ['火锅', '烧烤'], mode: 'single', maxChoices: 1, anonymous: false, resultVisibility: 'after_vote' }
    });
    const voteDetail = await api('GET', '/activities/' + vote.data.share_token, tkB);
    const votePart = await api('POST', `/activities/${vote.data.id}/participate`, tkB,
      { option_ids: [voteDetail.data.options[0].id] });
    assert('回归：投票链路正常', vote.code === 0 && votePart.code === 0, votePart);

    console.log(`\n结果: ${passed} 通过, ${failed} 失败`);
    process.exitCode = failed ? 1 : 0;
  } finally {
    server.kill();
    try { fs.unlinkSync(DB); } catch (e) { /* ignore */ }
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
