'use strict';
/** 批次2自动化测试：真心话大冒险/空闲对照/文字检测/共享清单/远程配置只能收窄 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3108;
const BASE = `http://127.0.0.1:${PORT}/v1`;
const DB = path.join(os.tmpdir(), 'group-tools-test2-' + Date.now() + '.json');
let passed = 0, failed = 0;
function assert(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS', name); }
  else { failed++; console.log('  FAIL', name, extra ? JSON.stringify(extra) : ''); }
}
async function api(method, p, token, body, admin) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (admin) headers['x-admin-token'] = 'test-admin-token';
  const res = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  try { return JSON.parse(text); } catch (e) { return { raw: text, status: res.status }; }
}
const future = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();
const datePlus = (d) => {
  const t = new Date(Date.now() + d * 24 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate());
};

async function main() {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: DB, ADMIN_TOKEN: 'test-admin-token', ALLOW_MOCK_LOGIN: '1', JWT_SECRET: 'test-secret' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    for (let i = 0; i < 50; i++) {
      try { const h = await api('GET', '/health'); if (h.code === 0) break; } catch (e) { /* wait */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    const a = await api('POST', '/auth/login', null, { code: 'mock:alice2' });
    const b = await api('POST', '/auth/login', null, { code: 'mock:bob2' });
    const c = await api('POST', '/auth/login', null, { code: 'mock:carol2' });
    assert('登录', a.code === 0 && b.code === 0 && c.code === 0, a);

    console.log('== 真心话大冒险 ==');
    const bank = require('../src/truth-dare-bank');
    assert('题库各至少 40 题', bank.truth.length >= 40 && bank.dare.length >= 40,
      { truth: bank.truth.length, dare: bank.dare.length });
    const t1 = await api('POST', '/truth-dare/draw', b.data.token, { kind: 'truth', exclude_id: '' });
    assert('抽真心话', t1.code === 0 && t1.data.kind === 'truth' && !!t1.data.text
      && bank.truth.includes(t1.data.text), t1);
    let noRepeat = true;
    let prev = t1.data.id;
    for (let i = 0; i < 8; i++) {
      const t = await api('POST', '/truth-dare/draw', b.data.token, { kind: 'truth', exclude_id: prev });
      if (t.code !== 0 || t.data.id === prev) noRepeat = false;
      prev = t.data.id;
    }
    assert('换一题不连抽同一题（8 次）', noRepeat);
    const d1 = await api('POST', '/truth-dare/draw', b.data.token, { kind: 'dare' });
    assert('抽大冒险', d1.code === 0 && d1.data.kind === 'dare' && bank.dare.includes(d1.data.text), d1);
    const r1 = await api('POST', '/truth-dare/draw', b.data.token, { kind: 'random' });
    assert('随机抽题 kind 合法', r1.code === 0 && ['truth', 'dare'].includes(r1.data.kind), r1);
    const badKind = await api('POST', '/truth-dare/draw', b.data.token, { kind: 'x' });
    assert('非法 kind 被拒 1002', badKind.code === 1002, badKind);
    const noAuthDraw = await api('POST', '/truth-dare/draw', null, { kind: 'truth' });
    assert('未登录抽题被拒 1001', noAuthDraw.code === 1001, noAuthDraw);

    console.log('== 文字内容检测（表情包） ==');
    const okText = await api('POST', '/content/check', b.data.token, { text: '收到，马上到' });
    assert('正常文字通过', okText.code === 0 && okText.data.pass === true, okText);
    const badText = await api('POST', '/content/check', b.data.token, { text: '刷单返利' });
    assert('违规文字被拦截 1003', badText.code === 1003, badText);
    const emptyText = await api('POST', '/content/check', b.data.token, { text: '  ' });
    assert('空文字被拒 1002', emptyText.code === 1002, emptyText);

    console.log('== 空闲对照 freetime ==');
    const dates = [datePlus(1), datePlus(2), datePlus(3)];
    const ft = await api('POST', '/activities', a.data.token, {
      type: 'freetime', title: '周末聚餐约哪天', description: '勾一下空闲',
      config: { dates, slots: ['上午', '下午', '晚上'] }, deadline: future(72)
    });
    assert('创建空闲对照', ft.code === 0 && !!ft.data.share_token, ft);
    const badDate = await api('POST', '/activities', a.data.token, {
      type: 'freetime', title: 'x', config: { dates: ['2026-13-40'], slots: ['上午'] }, deadline: future(72)
    });
    assert('非法日期被拒 1002', badDate.code === 1002, badDate);
    const ftId = ft.data.id;
    const sub1 = await api('POST', `/activities/${ftId}/freetime`, b.data.token,
      { name: '小明', slots: [dates[0] + '|上午', dates[1] + '|晚上'] });
    assert('提交空闲时段', sub1.code === 0 && sub1.data.freetime.submitted === true
      && sub1.data.freetime.my_slots.length === 2, sub1);
    const sub2 = await api('POST', `/activities/${ftId}/freetime`, c.data.token,
      { name: '小红', slots: [dates[1] + '|晚上', dates[2] + '|下午'] });
    assert('第二人提交', sub2.code === 0, sub2);
    const best = sub2.data.freetime.best;
    assert('最佳时间重叠排序正确', best.length === 3 && best[0].date === dates[1]
      && best[0].slot === '晚上' && best[0].count === 2
      && best[0].names.join(',') === '小明,小红', best);
    const subUpdate = await api('POST', `/activities/${ftId}/freetime`, b.data.token,
      { name: '小明', slots: [dates[2] + '|下午'] });
    assert('修改自己的时段覆盖更新', subUpdate.code === 0
      && subUpdate.data.freetime.my_slots.length === 1
      && subUpdate.data.freetime.best[0].count === 2
      && subUpdate.data.freetime.best[0].date === dates[2], subUpdate.data.freetime.best);
    const ftDetail = await api('GET', '/activities/' + ft.data.share_token, a.data.token);
    assert('详情含汇总且人数正确', ftDetail.code === 0 && ftDetail.data.participant_count === 2
      && ftDetail.data.freetime.submissions.length === 2
      && ftDetail.data.participants.length === 0, ftDetail.data);
    const badSlot = await api('POST', `/activities/${ftId}/freetime`, b.data.token,
      { name: '小明', slots: [dates[0] + '|凌晨'] });
    assert('时段不在范围被拒 1002', badSlot.code === 1002, badSlot);
    const badName = await api('POST', `/activities/${ftId}/freetime`, b.data.token,
      { name: '刷单返利', slots: [] });
    assert('姓名违规词被拦截 1003', badName.code === 1003, badName);
    await api('POST', `/activities/${ftId}/close`, a.data.token, {});
    const closedSub = await api('POST', `/activities/${ftId}/freetime`, b.data.token,
      { name: '小明', slots: [] });
    assert('关闭后提交被拒 1004', closedSub.code === 1004, closedSub);

    console.log('== 共享清单 checklist ==');
    const cl = await api('POST', '/activities', a.data.token, {
      type: 'checklist', title: '露营采购清单',
      config: { kind: 'shopping', items: ['帐篷', '饮料'] }, deadline: future(24 * 30)
    });
    assert('创建共享清单含初始条目', cl.code === 0, cl);
    const clId = cl.data.id;
    const clDetail = await api('GET', '/activities/' + cl.data.share_token, b.data.token);
    assert('详情含初始 2 条与进度', clDetail.code === 0
      && clDetail.data.checklist.total === 2 && clDetail.data.checklist.done_count === 0
      && clDetail.data.checklist.percent === 0
      && clDetail.data.checklist.items[0].text === '帐篷'
      && clDetail.data.checklist.items[0].can_delete === false, clDetail.data.checklist);
    const add1 = await api('POST', `/activities/${clId}/checklist/items`, b.data.token, { text: '烧烤食材' });
    assert('群友添加条目', add1.code === 0 && add1.data.checklist.total === 3, add1);
    const addBad = await api('POST', `/activities/${clId}/checklist/items`, b.data.token, { text: '刷单返利' });
    assert('条目违规词被拦截 1003', addBad.code === 1003, addBad);
    const tentId = clDetail.data.checklist.items[0].id;
    const tog1 = await api('POST', `/activities/${clId}/checklist/items/${tentId}/toggle`, c.data.token,
      { done: true, name: '小红' });
    assert('勾选完成并记录人', tog1.code === 0 && tog1.data.done === true
      && tog1.data.checklist.done_count === 1 && tog1.data.checklist.percent === 33
      && tog1.data.checklist.items[0].done_by_name === '小红', tog1);
    const tog2 = await api('POST', `/activities/${clId}/checklist/items/${tentId}/toggle`, c.data.token,
      { done: false });
    assert('取消勾选', tog2.code === 0 && tog2.data.done === false
      && tog2.data.checklist.done_count === 0, tog2);
    const delForbidden = await api('DELETE', `/activities/${clId}/checklist/items/${add1.data.id}`, c.data.token);
    assert('删别人条目被拒 1007', delForbidden.code === 1007, delForbidden);
    const delOwn = await api('DELETE', `/activities/${clId}/checklist/items/${add1.data.id}`, b.data.token);
    assert('删自己条目成功', delOwn.code === 0 && delOwn.data.checklist.total === 2, delOwn);
    const delByCreator = await api('DELETE', `/activities/${clId}/checklist/items/${tentId}`, a.data.token);
    assert('发起人删任意条目', delByCreator.code === 0 && delByCreator.data.checklist.total === 1, delByCreator);
    const myPart = await api('GET', '/my/activities?role=participant', b.data.token);
    assert('我参与的包含共享清单', myPart.code === 0
      && myPart.data.items.some((x) => x.id === clId), myPart.data);
    await api('POST', `/activities/${clId}/close`, a.data.token, {});
    const closedAdd = await api('POST', `/activities/${clId}/checklist/items`, b.data.token, { text: '迟到条目' });
    assert('关闭后添加被拒 1004', closedAdd.code === 1004, closedAdd);

    console.log('== 远程配置只能收窄不能放宽 ==');
    const loosen = await api('PUT', '/admin/configs/app', null, {
      value: {
        interstitialEnabled: true, exportFree: true,
        freeActiveLimit: 999, freeParticipantLimit: 99999, unlockedParticipantLimit: 99999,
        ads: { bannerUnitId: 'adunit-fake', rewardedUnitId: 'adunit-fake2', interstitialUnitId: 'x' },
        newFeatureFlag: true, announcement: '维护通知'
      }
    }, true);
    assert('远程放宽被钳制（开关/额度/广告位/未知字段）', loosen.code === 0
      && loosen.data.interstitialEnabled === false && loosen.data.exportFree === false
      && loosen.data.freeActiveLimit === 5 && loosen.data.freeParticipantLimit === 200
      && loosen.data.unlockedParticipantLimit === 1000
      && loosen.data.ads.bannerUnitId === '' && !('newFeatureFlag' in loosen.data)
      && loosen.data.announcement === '维护通知', loosen.data);
    const cfgAfter = await api('GET', '/config/app');
    assert('下发配置同样钳制', cfgAfter.code === 0 && cfgAfter.data.interstitialEnabled === false
      && cfgAfter.data.freeParticipantLimit === 200 && cfgAfter.data.ads.rewardedUnitId === '', cfgAfter.data);
    const narrow = await api('PUT', '/admin/configs/app', null,
      { value: { createEnabled: false, freeParticipantLimit: 50 } }, true);
    assert('远程收窄生效（关入口/调小额度）', narrow.code === 0
      && narrow.data.createEnabled === false && narrow.data.freeParticipantLimit === 50, narrow.data);
    const blockedCreate = await api('POST', '/activities', a.data.token, {
      type: 'checklist', title: '维护期', config: { kind: 'todo', items: [] }, deadline: future(24)
    });
    assert('kill switch 关闭创建 1007', blockedCreate.code === 1007, blockedCreate);
    const restore = await api('PUT', '/admin/configs/app', null,
      { value: { createEnabled: true, freeParticipantLimit: 200, announcement: '' } }, true);
    assert('恢复只能回到构建上限', restore.code === 0 && restore.data.createEnabled === true
      && restore.data.freeParticipantLimit === 200, restore.data);
    const okCreate = await api('POST', '/activities', a.data.token, {
      type: 'checklist', title: '恢复后清单', config: { kind: 'todo', items: [] }, deadline: future(24)
    });
    assert('恢复后可创建', okCreate.code === 0, okCreate);

    console.log(`\n结果: ${passed} 通过, ${failed} 失败`);
    process.exitCode = failed ? 1 : 0;
  } finally {
    server.kill();
    try { fs.unlinkSync(DB); } catch (e) { /* ignore */ }
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
