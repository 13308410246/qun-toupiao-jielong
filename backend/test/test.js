'use strict';
/** 自动化测试：创建投票→参与→防重复→名额/截止→抽奖→解锁核销→导出→举报下架→封禁→远程开关 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3107;
const BASE = `http://127.0.0.1:${PORT}/v1`;
const DB = path.join(os.tmpdir(), 'group-tools-test-' + Date.now() + '.json');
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
    console.log('== 登录 ==');
    const a = await api('POST', '/auth/login', null, { code: 'mock:alice' });
    const b = await api('POST', '/auth/login', null, { code: 'mock:bob' });
    const c = await api('POST', '/auth/login', null, { code: 'mock:carol' });
    assert('mock 登录成功', a.code === 0 && !!a.data.token, a);
    const noAuth = await api('GET', '/my/activities');
    assert('未登录被拒 1001', noAuth.code === 1001, noAuth);

    console.log('== 投票全流程 ==');
    const vote = await api('POST', '/activities', a.data.token, {
      type: 'vote', title: '周末聚餐吃什么', description: '大家投票决定',
      config: { options: ['火锅', '烧烤', '日料'], mode: 'single' }, deadline: future(24)
    });
    assert('创建投票', vote.code === 0 && !!vote.data.share_token, vote);
    const detail = await api('GET', '/activities/' + vote.data.share_token, b.data.token);
    assert('详情含 3 个选项', detail.code === 0 && detail.data.options.length === 3, detail);
    const optId = detail.data.options[0].id;
    const p1 = await api('POST', `/activities/${vote.data.id}/participate`, b.data.token, { option_ids: [optId] });
    assert('参与投票成功', p1.code === 0, p1);
    const p2 = await api('POST', `/activities/${vote.data.id}/participate`, b.data.token, { option_ids: [optId] });
    assert('防重复投票 1005', p2.code === 1005, p2);
    const detail2 = await api('GET', '/activities/' + vote.data.share_token, c.data.token);
    assert('票数统计正确', detail2.data.options[0].vote_count === 1 && detail2.data.participant_count === 1, detail2.data);

    console.log('== 内容安全 ==');
    const bad = await api('POST', '/activities', a.data.token, {
      type: 'vote', title: '刷单返利活动', config: { options: ['是', '否'] }, deadline: future(24)
    });
    assert('违规词标题被拦截 1003', bad.code === 1003, bad);

    console.log('== 接龙名额与截止 ==');
    const signup = await api('POST', '/activities', a.data.token, {
      type: 'signup', title: '周六羽毛球报名', config: { capacity: 1, fields: { count: true, remark: true } }, deadline: future(24)
    });
    assert('创建接龙（名额1）', signup.code === 0, signup);
    const s1 = await api('POST', `/activities/${signup.data.id}/participate`, b.data.token, { name: '小明', count: 1 });
    assert('报名成功', s1.code === 0, s1);
    const s2 = await api('POST', `/activities/${signup.data.id}/participate`, c.data.token, { name: '小红', count: 1 });
    assert('名额已满 1006', s2.code === 1006, s2);
    await api('POST', `/activities/${signup.data.id}/close`, a.data.token, {});
    const d = await api('POST', '/auth/login', null, { code: 'mock:dave' });
    const s3 = await api('POST', `/activities/${signup.data.id}/participate`, d.data.token, { name: '小刚' });
    assert('关闭后参与被拒 1004/1006', [1004, 1006].includes(s3.code), s3);

    console.log('== 激励视频解锁与导出 ==');
    const expBefore = await api('GET', `/activities/${signup.data.id}/export`, a.data.token);
    assert('未解锁导出被拒 1007', expBefore.code === 1007, expBefore);
    const issue = await api('POST', '/ad/unlock/issue', a.data.token, { scene: 'export', activity_id: signup.data.id });
    assert('发放解锁凭证', issue.code === 0 && !!issue.data.nonce, issue);
    const redeem = await api('POST', '/ad/unlock/redeem', a.data.token, { nonce: issue.data.nonce });
    assert('核销成功', redeem.code === 0, redeem);
    const redeem2 = await api('POST', '/ad/unlock/redeem', a.data.token, { nonce: issue.data.nonce });
    assert('凭证不可重复核销 1010', redeem2.code === 1010, redeem2);
    const expAfter = await api('GET', `/activities/${signup.data.id}/export`, a.data.token);
    assert('解锁后导出 CSV 含名单', typeof expAfter.raw === 'string' && expAfter.raw.includes('小明'), expAfter);

    console.log('== 抽奖 ==');
    const drawAct = await api('POST', '/activities', a.data.token, {
      type: 'draw', title: '年会抽奖',
      config: { mode: 'list', names: ['张三', '李四', '王五', '赵六'], prizes: [{ name: '一等奖', count: 1 }, { name: '二等奖', count: 2 }] },
      deadline: future(24)
    });
    assert('创建名单抽奖', drawAct.code === 0, drawAct);
    const drawRes = await api('POST', `/activities/${drawAct.data.id}/draw`, a.data.token, {});
    assert('开奖成功且留痕种子/快照', drawRes.code === 0 && drawRes.data.seed && drawRes.data.snapshot.length === 4
      && drawRes.data.winners[0].names.length === 1 && drawRes.data.winners[1].names.length === 2, drawRes);
    const drawAgain = await api('POST', `/activities/${drawAct.data.id}/draw`, a.data.token, {});
    assert('不可重复开奖', drawAgain.code !== 0, drawAgain);
    const drawResult = await api('GET', `/activities/${drawAct.data.id}/draw-result`, b.data.token);
    assert('结果可查询复核', drawResult.code === 0 && drawResult.data.seed === drawRes.data.seed, drawResult);

    console.log('== 举报与管理端 ==');
    const report = await api('POST', '/reports', b.data.token, { activity_id: vote.data.id, reason: '违规内容', detail: '测试举报' });
    assert('提交举报', report.code === 0, report);
    const noAdmin = await api('GET', '/admin/reports');
    assert('无管理员 token 被拒', noAdmin.code === 1007, noAdmin);
    const reports = await api('GET', '/admin/reports?status=pending', null, null, true);
    assert('管理员看举报列表', reports.code === 0 && reports.data.length >= 1, reports);
    const ban = await api('POST', `/admin/activities/${vote.data.id}/ban`, null, {}, true);
    assert('管理员下架活动', ban.code === 0 && ban.data.status === 'banned', ban);
    const bannedDetail = await api('GET', '/activities/' + vote.data.share_token, b.data.token);
    assert('下架后详情不可见', bannedDetail.code === 1009, bannedDetail);
    const stats = await api('GET', '/admin/stats', null, null, true);
    assert('统计接口', stats.code === 0 && stats.data.users >= 4, stats);

    console.log('== 封禁用户与远程开关 ==');
    await api('POST', `/admin/users/${c.data.user.id}/ban`, null, {}, true);
    const bannedCreate = await api('POST', '/activities', c.data.token, {
      type: 'vote', title: '测试', config: { options: ['a', 'b'] }, deadline: future(24)
    });
    assert('封禁用户不能创建 1007', bannedCreate.code === 1007, bannedCreate);
    await api('PUT', '/admin/configs/app', null, { value: { createEnabled: false } }, true);
    const closedCreate = await api('POST', '/activities', a.data.token, {
      type: 'vote', title: '维护期测试', config: { options: ['a', 'b'] }, deadline: future(24)
    });
    assert('远程开关关闭创建', closedCreate.code === 1007, closedCreate);
    await api('PUT', '/admin/configs/app', null, { value: { createEnabled: true } }, true);

    // 注：服务端 IP 限流 60 次/分钟，前面已用 37 次，本段请求数控制在 23 次内
    console.log('== 收集表 form ==');
    const formAct = await api('POST', '/activities', a.data.token, {
      type: 'form', title: '团服尺码收集', description: '请填写尺码',
      config: { fields: [
        { label: '姓名', type: 'text', required: true },
        { label: '年龄', type: 'number', required: true },
        { label: '尺码', type: 'choice', options: ['M', 'L'], required: true },
        { label: '备注', type: 'text', required: false }
      ] },
      deadline: future(24)
    });
    assert('创建收集表', formAct.code === 0 && !!formAct.data.share_token, formAct);
    const formPart = await api('POST', `/activities/${formAct.data.id}/participate`, b.data.token,
      { answers: ['小明', '20', 'M', '不吃辣'] });
    assert('提交收集表且数字字段存为 number', formPart.code === 0
      && formPart.data.result_summary.my_participation.payload.answers[1] === 20, formPart);
    assert('非发起人看不到收集汇总', formPart.data.result_summary.form_submissions.length === 0
      && formPart.data.result_summary.participants.length === 0
      && formPart.data.result_summary.config.fields.length === 4, formPart.data.result_summary);
    const formNoReq = await api('POST', `/activities/${formAct.data.id}/participate`, d.data.token,
      { answers: ['', 22, 'L', ''] });
    assert('必填字段为空被拒 1002', formNoReq.code === 1002, formNoReq);
    const formBadChoice = await api('POST', `/activities/${formAct.data.id}/participate`, d.data.token,
      { answers: ['小红', 22, 'X', ''] });
    assert('单选值不在选项内被拒 1002', formBadChoice.code === 1002, formBadChoice);
    const formDetail = await api('GET', '/activities/' + formAct.data.share_token, a.data.token);
    assert('发起人可见收集汇总', formDetail.code === 0 && formDetail.data.form_submissions.length === 1
      && formDetail.data.form_submissions[0].seq === 1
      && formDetail.data.form_submissions[0].answers[0] === '小明'
      && formDetail.data.participants.length === 0, formDetail.data);
    const formIssue = await api('POST', '/ad/unlock/issue', a.data.token,
      { scene: 'export', activity_id: formAct.data.id });
    const formRedeem = await api('POST', '/ad/unlock/redeem', a.data.token, { nonce: formIssue.data.nonce });
    assert('收集表导出解锁核销', formIssue.code === 0 && formRedeem.code === 0, formRedeem);
    const formExport = await api('GET', `/activities/${formAct.data.id}/export`, a.data.token);
    assert('解锁后导出 CSV 含字段表头与值', typeof formExport.raw === 'string'
      && formExport.raw.includes('姓名') && formExport.raw.includes('尺码')
      && formExport.raw.includes('小明') && formExport.raw.includes('20'), formExport);

    console.log('== 群打卡 checkin ==');
    const checkinAct = await api('POST', '/activities', a.data.token, {
      type: 'checkin', title: '晨跑打卡', config: { days: 7 }, deadline: future(24 * 7)
    });
    assert('创建打卡（7 天）', checkinAct.code === 0, checkinAct);
    const ci1 = await api('POST', `/activities/${checkinAct.data.id}/checkin`, b.data.token, { name: '小明' });
    assert('打卡成功返回日期/连续/累计', ci1.code === 0 && /^\d{4}-\d{2}-\d{2}$/.test(ci1.data.date)
      && ci1.data.streak === 1 && ci1.data.total_days === 1, ci1);
    const ci2 = await api('POST', `/activities/${checkinAct.data.id}/checkin`, b.data.token, { name: '小明' });
    assert('同日重复打卡被拒 1005', ci2.code === 1005, ci2);
    const ciDetail = await api('GET', '/activities/' + checkinAct.data.share_token, b.data.token);
    assert('打卡详情含今日名单/排行榜/我的状态', ciDetail.code === 0
      && ciDetail.data.checkin.today === ci1.data.date
      && ciDetail.data.checkin.today_list.length === 1
      && ciDetail.data.checkin.today_list[0].name === '小明'
      && ciDetail.data.checkin.ranking.length === 1
      && ciDetail.data.checkin.ranking[0].total_days === 1
      && ciDetail.data.checkin.ranking[0].streak === 1
      && ciDetail.data.checkin.my_today === true
      && ciDetail.data.checkin.my_streak === 1 && ciDetail.data.checkin.my_total === 1
      && ciDetail.data.participants.length === 0 && ciDetail.data.participant_count === 1, ciDetail.data);

    console.log('== 随机分组 grouping ==');
    const groupAct = await api('POST', '/activities', a.data.token, {
      type: 'grouping', title: '比赛分组',
      config: { names: ['阿一', '阿二', '阿三', '阿四', '阿五', '阿六', '阿七'], group_count: 3 },
      deadline: future(24)
    });
    assert('创建分组', groupAct.code === 0, groupAct);
    const groupDetail = await api('GET', '/activities/' + groupAct.data.share_token, b.data.token);
    const groupSizes = groupDetail.data.grouping
      ? groupDetail.data.grouping.groups.map((g) => g.members.length).sort((x, y) => x - y) : [];
    assert('分组详情可见且人数守恒/均衡/种子留痕', groupDetail.code === 0
      && groupDetail.data.status === 'closed'
      && groupDetail.data.grouping.groups.length === 3
      && groupSizes.join(',') === '2,2,3'
      && groupDetail.data.grouping.snapshot.length === 7
      && !!groupDetail.data.grouping.seed
      && groupDetail.data.participants.length === 0, groupDetail.data);

    console.log('== AA 记账 ledger ==');
    const ledgerAct = await api('POST', '/activities', a.data.token, {
      type: 'ledger', title: '聚餐记账', config: { members: ['小明', '小红', '小刚'] },
      deadline: future(24 * 60)
    });
    assert('创建记账本（截止 60 天内）', ledgerAct.code === 0, ledgerAct);
    const entry1 = await api('POST', `/activities/${ledgerAct.data.id}/ledger/entries`, b.data.token,
      { payer: '小明', amount: 90, participants: ['小明', '小红', '小刚'], remark: '聚餐' });
    assert('记账第一笔', entry1.code === 0 && entry1.data.amount === 90, entry1);
    const entry2 = await api('POST', `/activities/${ledgerAct.data.id}/ledger/entries`, d.data.token,
      { payer: '小红', amount: 30, participants: ['小红', '小刚'], remark: '打车' });
    assert('记账第二笔', entry2.code === 0 && entry2.data.amount === 30, entry2);
    const ledgerDetail = await api('GET', '/activities/' + ledgerAct.data.share_token, b.data.token);
    const bal = {};
    (ledgerDetail.data.ledger ? ledgerDetail.data.ledger.balances : [])
      .forEach((x) => { bal[x.name] = x.balance; });
    assert('记账 balances 正负正确', ledgerDetail.code === 0
      && bal['小明'] === 60 && bal['小红'] === -15 && bal['小刚'] === -45
      && ledgerDetail.data.ledger.total === 120
      && ledgerDetail.data.participants.length === 0, ledgerDetail.data.ledger);
    assert('记账 transfers 金额正确', ledgerDetail.data.ledger.transfers.length === 2
      && ledgerDetail.data.ledger.transfers[0].from === '小刚'
      && ledgerDetail.data.ledger.transfers[0].to === '小明'
      && ledgerDetail.data.ledger.transfers[0].amount === 45
      && ledgerDetail.data.ledger.transfers[1].from === '小红'
      && ledgerDetail.data.ledger.transfers[1].amount === 15, ledgerDetail.data.ledger.transfers);
    assert('记账 can_delete 按查看者判断', ledgerDetail.data.ledger.entries[0].can_delete === true
      && ledgerDetail.data.ledger.entries[1].can_delete === false, ledgerDetail.data.ledger.entries);
    const delForbidden = await api('DELETE',
      `/activities/${ledgerAct.data.id}/ledger/entries/${entry2.data.id}`, b.data.token);
    assert('无权限删账目被拒 1007', delForbidden.code === 1007, delForbidden);
    const myPart = await api('GET', '/my/activities?role=participant', b.data.token);
    assert('我参与的包含记过账的账本', myPart.code === 0
      && myPart.data.items.some((x) => x.id === ledgerAct.data.id), myPart.data);

    console.log('== 决定转盘 wheel 与新类型内容安全 ==');
    const wheelOptions = ['火锅', '烧烤', '日料', '面条'];
    const spin = await api('POST', '/wheel/spin', b.data.token, { options: wheelOptions });
    assert('转盘返回 index 与对应选项', spin.code === 0
      && spin.data.index >= 0 && spin.data.index < wheelOptions.length
      && spin.data.option === wheelOptions[spin.data.index] && !!spin.data.seed, spin);
    const spinBad = await api('POST', '/wheel/spin', b.data.token, { options: ['火锅'] });
    assert('转盘选项太少被拒 1002', spinBad.code === 1002, spinBad);
    const groupBad = await api('POST', '/activities', a.data.token, {
      type: 'grouping', title: '分组测试',
      config: { names: ['刷单返利', '小明'], group_count: 2 }, deadline: future(24)
    });
    assert('新类型违规词被拦截 1003', groupBad.code === 1003, groupBad);

    console.log(`\n结果: ${passed} 通过, ${failed} 失败`);
    process.exitCode = failed ? 1 : 0;
  } finally {
    server.kill();
    try { fs.unlinkSync(DB); } catch (e) { /* ignore */ }
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
