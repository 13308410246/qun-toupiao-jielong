'use strict';
/**
 * 群工具小程序后端（零依赖，Node >=18）
 * 严格按《群工具小程序开发文档》第 5/6 节实现。
 * 合规：无社区/评论/私信/支付/手机号；参与者侧无广告拦截；内容安全全覆盖用户文本。
 */
const http = require('http');
const crypto = require('crypto');
const store = require('./store');
const security = require('./security');
const truthDareBank = require('./truth-dare-bank');

const PORT = parseInt(process.env.PORT || '3000', 10);
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me-in-production';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const MOCK_LOGIN = process.env.ALLOW_MOCK_LOGIN === '1' || process.env.NODE_ENV !== 'production';

store.load();

// ---------- 工具 ----------
const now = () => new Date().toISOString();
const b64u = (buf) => Buffer.from(buf).toString('base64url');
function signToken(userId) {
  const payload = b64u(JSON.stringify({ uid: userId, exp: Date.now() + 7 * 24 * 3600 * 1000 }));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (Date.now() > data.exp) return null;
    return data.uid;
  } catch (e) { return null; }
}
class BizError extends Error { constructor(code, message) { super(message); this.code = code; } }
const err = {
  unauth: () => new BizError(1001, '未登录或登录已过期'),
  param: (m) => new BizError(1002, m || '参数错误'),
  content: () => new BizError(1003, '内容含有违规信息，请修改后重试'),
  deadline: () => new BizError(1004, '活动已截止'),
  participated: () => new BizError(1005, '已参与过，不能重复参与'),
  full: () => new BizError(1006, '名额已满'),
  forbidden: (m) => new BizError(1007, m || '无权限'),
  rate: () => new BizError(1008, '操作太频繁，请稍后再试'),
  notFound: () => new BizError(1009, '活动不存在或已删除'),
  unlock: () => new BizError(1010, '解锁凭证无效或已过期'),
  config: (m) => new BizError(1011, m)
};
function send(res, code, message, data) {
  const body = JSON.stringify({ code, message, data: data === undefined ? null : data });
  res.writeHead(code === 0 ? 200 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 1024 * 1024) reject(err.param('请求体过大')); else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString())); } catch (e) { reject(err.param('JSON 格式错误')); }
    });
    req.on('error', reject);
  });
}
const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;

// ---------- 限流（内存，生产可换 Redis） ----------
const ipHits = new Map(); const userDay = new Map();
function rateLimitIp(ip) {
  const t = Date.now(); const arr = (ipHits.get(ip) || []).filter((x) => t - x < 60000);
  arr.push(t); ipHits.set(ip, arr);
  if (arr.length > 60) throw err.rate();
}
function rateLimitUser(uid, kind, limit) {
  const key = uid + ':' + kind + ':' + new Date().toDateString();
  const n = (userDay.get(key) || 0) + 1; userDay.set(key, n);
  if (n > limit) throw err.rate();
}

// ---------- 鉴权 ----------
function authUser(req) {
  const h = req.headers.authorization || '';
  const uid = verifyToken(h.replace(/^Bearer\s+/i, ''));
  if (!uid) throw err.unauth();
  const user = store.find('users', (u) => u.id === uid);
  if (!user) throw err.unauth();
  if (user.status === 1) throw err.forbidden('账号已被封禁');
  return user;
}
function authAdmin(req) {
  if (!ADMIN_TOKEN) throw err.config('服务端未配置 ADMIN_TOKEN，管理端不可用');
  const h = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (h !== ADMIN_TOKEN && req.headers['x-admin-token'] !== ADMIN_TOKEN) throw err.forbidden('管理员鉴权失败');
}

// ---------- 活动辅助 ----------
function refreshStatus(a) {
  if (a.status === 'active' && a.deadline && Date.now() > new Date(a.deadline).getTime()) {
    a.status = 'closed'; a.updated_at = now(); store.update();
  }
  return a;
}
function getActivityById(id) {
  const a = store.find('activities', (x) => x.id === Number(id));
  if (!a || a.status === 'deleted') throw err.notFound();
  return refreshStatus(a);
}
function hasRedeemedUnlock(uid, scene, activityId, withinMs) {
  return store.filter('ad_unlocks', (u) => u.user_id === uid && u.scene === scene && u.status === 'redeemed'
    && (activityId === undefined || u.activity_id === activityId)
    && (!withinMs || Date.now() - new Date(u.redeemed_at).getTime() < withinMs)).length > 0;
}
// Asia/Shanghai 日期（UTC+8 计算 YYYY-MM-DD，不依赖服务器时区）
function shanghaiDate(ts) {
  return new Date((ts === undefined ? Date.now() : ts) + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function shiftDate(dateStr, days) {
  const t = new Date(dateStr + 'T00:00:00.000Z').getTime() + days * 24 * 3600 * 1000;
  return new Date(t).toISOString().slice(0, 10);
}
// 连续打卡天数：从今日往回数；今日尚未打卡时从昨日往回数（保留昨日为止的连续记录）
function calcStreak(dateSet, today) {
  let cursor = dateSet.has(today) ? today : shiftDate(today, -1);
  if (!dateSet.has(cursor)) return 0;
  let streak = 0;
  while (dateSet.has(cursor)) { streak += 1; cursor = shiftDate(cursor, -1); }
  return streak;
}
function checkinSummary(a, viewer) {
  const today = shanghaiDate();
  const rows = store.filter('checkins', (c) => c.activity_id === a.id)
    .sort((x, y) => x.id - y.id);
  const byUser = new Map();
  for (const r of rows) {
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, { name: r.name, dates: new Set() });
    const u = byUser.get(r.user_id);
    u.name = r.name; u.dates.add(r.date);
  }
  const ranking = [...byUser.values()]
    .map((u) => ({ name: u.name, total_days: u.dates.size, streak: calcStreak(u.dates, today) }))
    .sort((x, y) => y.total_days - x.total_days || y.streak - x.streak);
  const mine = viewer ? byUser.get(viewer.id) : null;
  return {
    today,
    today_list: rows.filter((r) => r.date === today)
      .map((r) => ({ name: r.name, created_at: r.created_at })),
    ranking,
    my_today: !!(mine && mine.dates.has(today)),
    my_streak: mine ? calcStreak(mine.dates, today) : 0,
    my_total: mine ? mine.dates.size : 0
  };
}
// AA 记账汇总：全程整数分计算，分摊余数逐一加给 participants 前几位，保证总和精确
function ledgerSummary(a, viewer) {
  const rows = store.filter('ledger_entries', (e) => e.activity_id === a.id)
    .sort((x, y) => x.id - y.id);
  const centsByName = new Map();
  const add = (name, cents) => centsByName.set(name, (centsByName.get(name) || 0) + cents);
  let totalCents = 0;
  for (const e of rows) {
    totalCents += e.amount_cents;
    add(e.payer, e.amount_cents);
    const n = e.participants.length;
    const base = Math.floor(e.amount_cents / n);
    const remainder = e.amount_cents - base * n;
    e.participants.forEach((name, i) => add(name, -(base + (i < remainder ? 1 : 0))));
  }
  const balances = [...centsByName.entries()]
    .map(([name, cents]) => ({ name, balance: cents / 100, cents }))
    .sort((x, y) => y.cents - x.cents);
  // 贪心最少转账：应付者（负）→ 应收者（正）
  const debtors = balances.filter((b) => b.cents < 0)
    .map((b) => ({ name: b.name, cents: -b.cents })).sort((x, y) => y.cents - x.cents);
  const creditors = balances.filter((b) => b.cents > 0)
    .map((b) => ({ name: b.name, cents: b.cents })).sort((x, y) => y.cents - x.cents);
  const transfers = [];
  let di = 0, ci = 0;
  while (di < debtors.length && ci < creditors.length) {
    const pay = Math.min(debtors[di].cents, creditors[ci].cents);
    if (pay > 0) transfers.push({ from: debtors[di].name, to: creditors[ci].name, amount: pay / 100 });
    debtors[di].cents -= pay; creditors[ci].cents -= pay;
    if (debtors[di].cents === 0) di += 1;
    if (creditors[ci].cents === 0) ci += 1;
  }
  return {
    entries: rows.map((e) => ({
      id: e.id, payer: e.payer, amount: e.amount_cents / 100,
      participants: e.participants, remark: e.remark || '', created_at: e.created_at,
      can_delete: !!(viewer && (viewer.id === a.creator_id || viewer.id === e.creator_user_id))
    })),
    balances: balances.map((b) => ({ name: b.name, balance: b.balance })),
    transfers,
    total: totalCents / 100
  };
}
// 空闲对照汇总：每人一份时段勾选（participations payload.slots），后端算重叠并排序
function freetimeSummary(a, viewer) {
  const cfg = a.config || {};
  const dates = cfg.dates || []; const slotLabels = cfg.slots || [];
  const parts = store.filter('participations', (p) => p.activity_id === a.id);
  const submissions = parts.map((p) => ({
    name: (p.payload && p.payload.name) || '',
    slots: (p.payload && p.payload.slots) || [],
    is_mine: !!(viewer && p.user_id === viewer.id)
  }));
  const mine = submissions.find((s) => s.is_mine);
  // 统计每个「日期|时段」有谁空闲，按人数降序、日期时段顺序排，找最佳时间
  const ranked = [];
  dates.forEach((date) => {
    slotLabels.forEach((slot, slotIdx) => {
      const key = date + '|' + slot;
      const names = submissions.filter((s) => s.slots.includes(key)).map((s) => s.name);
      if (names.length) ranked.push({ date, slot, slot_idx: slotIdx, count: names.length, names });
    });
  });
  ranked.sort((x, y) => y.count - x.count
    || x.date.localeCompare(y.date) || x.slot_idx - y.slot_idx);
  return {
    dates, slots: slotLabels, submissions,
    best: ranked.map(({ date, slot, count, names }) => ({ date, slot, count, names })),
    my_slots: mine ? mine.slots : [],
    submitted: !!mine
  };
}
// 共享清单汇总：条目 + 完成进度，can_delete 按查看者（条目创建人或清单发起人）
function checklistSummary(a, viewer) {
  const rows = store.filter('checklist_items', (i) => i.activity_id === a.id)
    .sort((x, y) => x.id - y.id);
  const doneCount = rows.filter((i) => i.done).length;
  return {
    items: rows.map((i) => ({
      id: i.id, text: i.text, done: !!i.done,
      done_by_name: i.done_by_name || '',
      can_delete: !!(viewer && (viewer.id === a.creator_id || viewer.id === i.creator_user_id)),
      created_at: i.created_at
    })),
    total: rows.length, done_count: doneCount,
    percent: rows.length ? Math.round(doneCount / rows.length * 100) : 0
  };
}
// 首次参与计数（空闲对照/共享清单共用）：写 participations 并维护 participant_count
function ensureParticipation(a, user, payload) {
  let part = store.find('participations', (p) => p.activity_id === a.id && p.user_id === user.id);
  if (!part) {
    if (a.participant_count >= a.participant_limit) throw err.full();
    part = store.insert('participations',
      { activity_id: a.id, user_id: user.id, payload: payload || {}, created_at: now() });
    a.participant_count += 1; a.updated_at = now();
  }
  return part;
}
function publicActivity(a, viewer) {
  const options = store.filter('vote_options', (o) => o.activity_id === a.id).sort((x, y) => x.sort - y.sort);
  const parts = store.filter('participations', (p) => p.activity_id === a.id);
  const mine = viewer ? parts.find((p) => p.user_id === viewer.id) : null;
  const cfg = a.config || {};
  // 结果可见性：vote 且 resultVisibility=after_deadline 且未截止且非发起人 → 不返回票数分布
  const hideVotes = a.type === 'vote' && cfg.resultVisibility === 'after_deadline'
    && a.status === 'active' && (!viewer || viewer.id !== a.creator_id);
  const creator = store.find('users', (u) => u.id === a.creator_id);
  const isCreator = !!(viewer && viewer.id === a.creator_id);
  // 收集表汇总仅发起人可见（隐私），非发起人为空数组
  const formSubmissions = (a.type === 'form' && isCreator)
    ? parts.map((p, i) => ({
      seq: i + 1, answers: (p.payload && p.payload.answers) || [], created_at: p.created_at
    }))
    : [];
  let grouping = null;
  if (a.type === 'grouping') {
    const rec = store.find('group_results', (g) => g.activity_id === a.id);
    grouping = rec ? {
      seed: rec.seed, snapshot: rec.snapshot, groups: rec.groups, created_at: rec.created_at
    } : null;
  }
  return {
    id: a.id, share_token: a.share_token, type: a.type, title: a.title, description: a.description,
    config: cfg, status: a.status, deadline: a.deadline,
    participant_limit: a.participant_limit, participant_count: a.participant_count,
    creator_nickname: creator ? (creator.nickname || '') : '',
    is_creator: isCreator,
    created_at: a.created_at,
    options: options.map((o) => ({
      id: o.id, text: o.text, sort: o.sort,
      vote_count: hideVotes ? null : o.vote_count,
      percent: hideVotes || a.participant_count === 0 ? null : Math.round(o.vote_count / a.participant_count * 100)
    })),
    // form/checkin/grouping/ledger/freetime/checklist 各有专用汇总字段，participants 不再重复下发
    participants: ['vote', 'form', 'checkin', 'grouping', 'ledger', 'freetime', 'checklist'].includes(a.type) ? [] : parts.map((p, i) => ({
      seq: i + 1, name: (p.payload && p.payload.name) || '', count: (p.payload && p.payload.count) || 1,
      remark: (p.payload && p.payload.remark) || '', created_at: p.created_at
    })),
    form_submissions: formSubmissions,
    checkin: a.type === 'checkin' ? checkinSummary(a, viewer) : null,
    grouping,
    ledger: a.type === 'ledger' ? ledgerSummary(a, viewer) : null,
    freetime: a.type === 'freetime' ? freetimeSummary(a, viewer) : null,
    checklist: a.type === 'checklist' ? checklistSummary(a, viewer) : null,
    my_participation: mine ? { id: mine.id, payload: mine.payload, created_at: mine.created_at } : null
  };
}

// ---------- 路由处理 ----------
const routes = [];
function route(method, pattern, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:[^/]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler });
}

route('GET', '/v1/health', async (req, res) => send(res, 0, 'ok', { status: 'up', mockLogin: MOCK_LOGIN }));

route('POST', '/v1/auth/login', async (req, res, params, body) => {
  let openid = '';
  if (body.code && String(body.code).startsWith('mock:')) {
    if (!MOCK_LOGIN) throw err.forbidden('正式环境不允许 mock 登录');
    openid = 'mock_' + String(body.code).slice(5).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (openid === 'mock_') throw err.param('mock code 不能为空');
  } else if (body.code) {
    const appid = process.env.WX_APPID, secret = process.env.WX_APPSECRET;
    if (!appid || !secret) throw err.config('服务端未配置 WX_APPID/WX_APPSECRET，无法用 code 换 openid（开发模式请用 mock: 前缀 code）');
    const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${encodeURIComponent(appid)}&secret=${encodeURIComponent(secret)}&js_code=${encodeURIComponent(body.code)}&grant_type=authorization_code`;
    const data = await (await fetch(url)).json();
    if (!data.openid) throw err.param('微信登录失败：' + (data.errmsg || data.errcode));
    openid = data.openid;
  } else throw err.param('缺少 code');

  let user = store.find('users', (u) => u.openid === openid);
  if (!user) user = store.insert('users', { openid, nickname: '', status: 0, created_at: now(), last_active_at: now() });
  if (user.status === 1) throw err.forbidden('账号已被封禁');
  user.last_active_at = now(); store.update();
  send(res, 0, 'ok', { token: signToken(user.id), user: { id: user.id, nickname: user.nickname } });
});

route('GET', '/v1/config/app', async (req, res) => send(res, 0, 'ok', store.getConfig('app')));

route('POST', '/v1/activities', async (req, res, params, body) => {
  const user = authUser(req);
  const cfgApp = store.getConfig('app');
  if (!cfgApp.createEnabled) throw err.forbidden('创建入口维护中，请稍后再试');
  rateLimitUser(user.id, 'create', 20);
  const { type, title, description, config, deadline } = body;
  if (!['vote', 'signup', 'draw', 'form', 'checkin', 'grouping', 'ledger', 'freetime', 'checklist'].includes(type)) {
    throw err.param('type 必须是 vote/signup/draw/form/checkin/grouping/ledger/freetime/checklist');
  }
  if (!str(title, 50)) throw err.param('标题必填且不超过 50 字');
  if (description && !str(description, 200) && description !== '') throw err.param('说明不超过 200 字');
  // 打卡/记账/共享清单是长周期工具，截止上限放宽到 90 天，其他类型仍 30 天
  const maxDays = ['checkin', 'ledger', 'checklist'].includes(type) ? 90 : 30;
  const dl = deadline ? new Date(deadline) : new Date(Date.now() + 24 * 3600 * 1000);
  if (isNaN(dl) || dl.getTime() < Date.now() + 10 * 60 * 1000 || dl.getTime() > Date.now() + maxDays * 24 * 3600 * 1000) {
    throw err.param(`截止时间需在 10 分钟后至 ${maxDays} 天内`);
  }
  let cfg = config || {};
  const texts = [title, description || ''];
  let participantLimit = cfgApp.freeParticipantLimit;

  if (type === 'vote') {
    if (!Array.isArray(cfg.options) || cfg.options.length < 2 || cfg.options.length > 20) throw err.param('投票选项需 2-20 个');
    for (const o of cfg.options) { if (!str(o, 30)) throw err.param('每个选项必填且不超过 30 字'); texts.push(o); }
    cfg.mode = cfg.mode === 'multiple' ? 'multiple' : 'single';
    cfg.maxChoices = cfg.mode === 'multiple' ? Math.min(Math.max(parseInt(cfg.maxChoices || 2, 10), 1), cfg.options.length) : 1;
    cfg.anonymous = !!cfg.anonymous;
    cfg.resultVisibility = cfg.resultVisibility === 'after_deadline' ? 'after_deadline' : 'after_vote';
  }
  if (type === 'signup') {
    cfg.fields = { name: true, count: !!(cfg.fields && cfg.fields.count), remark: !!(cfg.fields && cfg.fields.remark) };
    const cap = parseInt(cfg.capacity || 0, 10);
    if (cap > 0) participantLimit = cap;
  }
  if (type === 'draw') {
    cfg.mode = cfg.mode === 'list' ? 'list' : 'signup';
    if (!Array.isArray(cfg.prizes) || !cfg.prizes.length) throw err.param('抽奖需至少一个奖项');
    for (const p of cfg.prizes) {
      if (!str(p.name, 30) || !(parseInt(p.count, 10) >= 1)) throw err.param('奖项名称必填、名额至少 1');
      texts.push(p.name);
    }
    if (cfg.mode === 'list') {
      if (!Array.isArray(cfg.names) || cfg.names.length < 1) throw err.param('名单抽奖需提供名单');
      for (const n of cfg.names) { if (!str(n, 20)) throw err.param('名单每项不超过 20 字'); texts.push(n); }
    }
  }
  if (type === 'form') {
    if (!Array.isArray(cfg.fields) || cfg.fields.length < 1 || cfg.fields.length > 8) {
      throw err.param('收集表字段需 1-8 个');
    }
    const fields = cfg.fields.map((f) => {
      if (!f || typeof f !== 'object') throw err.param('字段格式错误');
      if (!str(f.label, 20)) throw err.param('字段名称必填且不超过 20 字');
      if (!['text', 'number', 'choice'].includes(f.type)) throw err.param('字段类型必须是 text/number/choice');
      texts.push(f.label.trim());
      let options = [];
      if (f.type === 'choice') {
        if (!Array.isArray(f.options) || f.options.length < 2 || f.options.length > 10) {
          throw err.param('单选字段选项需 2-10 项');
        }
        options = f.options.map((o) => {
          if (!str(o, 30)) throw err.param('每个选项必填且不超过 30 字');
          texts.push(o.trim());
          return o.trim();
        });
      }
      return { label: f.label.trim(), type: f.type, options, required: !!f.required };
    });
    cfg = { fields };
  }
  if (type === 'checkin') {
    const days = Number(cfg.days);
    if (!Number.isInteger(days) || days < 1 || days > 90) throw err.param('打卡天数需 1-90 的整数');
    cfg = { days };
  }
  if (type === 'grouping') {
    if (!Array.isArray(cfg.names) || cfg.names.length < 2 || cfg.names.length > 200) {
      throw err.param('分组名单需 2-200 项');
    }
    const names = cfg.names.map((n) => {
      if (!str(n, 20)) throw err.param('名单每项必填且不超过 20 字');
      texts.push(n.trim());
      return n.trim();
    });
    const groupCount = Number(cfg.group_count);
    if (!Number.isInteger(groupCount) || groupCount < 2 || groupCount > names.length) {
      throw err.param('组数需在 2 与名单人数之间');
    }
    cfg = { names, group_count: groupCount };
  }
  if (type === 'ledger') {
    let members = [];
    if (cfg.members !== undefined && cfg.members !== null) {
      if (!Array.isArray(cfg.members) || cfg.members.length > 50) throw err.param('预设成员最多 50 人');
      members = [...new Set(cfg.members.map((m) => {
        if (!str(m, 20)) throw err.param('成员名必填且不超过 20 字');
        texts.push(m.trim());
        return m.trim();
      }))];
    }
    cfg = { members };
  }
  if (type === 'freetime') {
    // 空闲对照：发起人定日期范围与时段，群友手动勾选（不碰真实日历、不获取位置）
    if (!Array.isArray(cfg.dates) || cfg.dates.length < 1 || cfg.dates.length > 14) {
      throw err.param('日期需 1-14 天');
    }
    const dates = cfg.dates.map((d) => {
      const parsed = typeof d === 'string' ? new Date(d + 'T00:00:00.000Z') : null;
      if (!parsed || !/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(parsed)
        || parsed.toISOString().slice(0, 10) !== d) {
        throw err.param('日期格式需为 YYYY-MM-DD');
      }
      return d;
    });
    if (new Set(dates).size !== dates.length) throw err.param('日期不能重复');
    dates.sort();
    if (!Array.isArray(cfg.slots) || cfg.slots.length < 1 || cfg.slots.length > 8) {
      throw err.param('时段需 1-8 个');
    }
    const slots = cfg.slots.map((s) => {
      if (!str(s, 10)) throw err.param('每个时段必填且不超过 10 字');
      texts.push(s.trim());
      return s.trim();
    });
    if (new Set(slots).size !== slots.length) throw err.param('时段不能重复');
    cfg = { dates, slots };
  }
  let checklistInitialItems = null;
  if (type === 'checklist') {
    const kind = cfg.kind === 'todo' ? 'todo' : 'shopping';
    let items = [];
    if (cfg.items !== undefined && cfg.items !== null) {
      if (!Array.isArray(cfg.items) || cfg.items.length > 50) throw err.param('初始条目最多 50 条');
      items = cfg.items.map((t) => {
        if (!str(t, 50)) throw err.param('每条条目必填且不超过 50 字');
        texts.push(t.trim());
        return t.trim();
      });
    }
    checklistInitialItems = items;
    cfg = { kind };
  }
  if (participantLimit > cfgApp.freeParticipantLimit
    && !hasRedeemedUnlock(user.id, 'limit', undefined, 7 * 24 * 3600 * 1000)) {
    throw err.forbidden('参与人数上限超过免费额度，需先解锁扩容');
  }
  participantLimit = Math.min(participantLimit, cfgApp.unlockedParticipantLimit);

  // 同时进行中活动额度（分组创建即定版关闭，不占用进行中名额）
  if (type !== 'grouping') {
    const activeCount = store.filter('activities', (a) => a.creator_id === user.id && refreshStatus(a).status === 'active').length;
    const activeLimit = hasRedeemedUnlock(user.id, 'activity_limit', undefined, 7 * 24 * 3600 * 1000)
      ? cfgApp.unlockedActiveLimit : cfgApp.freeActiveLimit;
    if (activeCount >= activeLimit) throw err.forbidden('同时进行中的活动已达上限，可关闭旧活动或解锁扩容');
  }

  const check = await security.checkTexts(texts, user.openid);
  if (!check.pass) throw err.content();

  const options = type === 'vote' ? cfg.options : null;
  if (options) delete cfg.options;
  const activity = store.insert('activities', {
    share_token: crypto.randomBytes(16).toString('hex'),
    creator_id: user.id, type, title: title.trim(), description: (description || '').trim(),
    config: cfg, status: type === 'grouping' ? 'closed' : 'active', deadline: dl.toISOString(),
    participant_limit: participantLimit, participant_count: 0,
    created_at: now(), updated_at: now()
  });
  if (options) options.forEach((text, i) => store.insert('vote_options',
    { activity_id: activity.id, text: text.trim(), sort: i, vote_count: 0 }));
  if (type === 'grouping') {
    // 创建时立即后端分组：种子留痕 + 确定性洗牌 + 轮流发牌（各组人数差 ≤1），结果定版
    const snapshot = cfg.names.slice();
    const seed = crypto.randomBytes(32).toString('hex');
    const shuffled = seededShuffle(snapshot, seed);
    const groups = Array.from({ length: cfg.group_count }, (_, i) => ({ name: `第${i + 1}组`, members: [] }));
    shuffled.forEach((name, i) => groups[i % cfg.group_count].members.push(name));
    store.insert('group_results', {
      activity_id: activity.id, snapshot, seed, groups, created_at: now()
    });
  }
  if (type === 'checklist' && checklistInitialItems) {
    for (const text of checklistInitialItems) {
      store.insert('checklist_items', {
        activity_id: activity.id, creator_user_id: user.id, text,
        done: false, done_by_user_id: null, done_by_name: '', done_at: null, created_at: now()
      });
    }
  }
  send(res, 0, 'ok', { id: activity.id, share_token: activity.share_token });
});

route('GET', '/v1/activities/:share_token', async (req, res, params) => {
  const user = authUser(req);
  const a = store.find('activities', (x) => x.share_token === params.share_token);
  if (!a || a.status === 'deleted') throw err.notFound();
  refreshStatus(a);
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  send(res, 0, 'ok', publicActivity(a, user));
});

route('POST', '/v1/activities/:id/close', async (req, res, params) => {
  const user = authUser(req); const a = getActivityById(params.id);
  if (a.creator_id !== user.id) throw err.forbidden('只有发起人可以关闭');
  if (a.status === 'active') { a.status = 'closed'; a.updated_at = now(); store.update(); }
  send(res, 0, 'ok', { id: a.id, status: a.status });
});

route('DELETE', '/v1/activities/:id', async (req, res, params) => {
  const user = authUser(req); const a = getActivityById(params.id);
  if (a.creator_id !== user.id) throw err.forbidden('只有发起人可以删除');
  a.status = 'deleted'; a.updated_at = now(); store.update();
  send(res, 0, 'ok', { id: a.id, status: a.status });
});

route('GET', '/v1/my/activities', async (req, res, params, body, query) => {
  const user = authUser(req);
  const role = query.get('role') || 'creator';
  const page = Math.max(parseInt(query.get('page') || '1', 10), 1);
  const size = 20;
  let list;
  if (role === 'participant') {
    // 打卡/空闲对照/共享清单首次参与写 participations 已覆盖；记过账的账本靠 ledger_entries 并入
    const ids = new Set(store.filter('participations', (p) => p.user_id === user.id).map((p) => p.activity_id));
    for (const e of store.filter('ledger_entries', (x) => x.creator_user_id === user.id)) ids.add(e.activity_id);
    for (const i of store.filter('checklist_items',
      (x) => x.creator_user_id === user.id || x.done_by_user_id === user.id)) ids.add(i.activity_id);
    list = store.filter('activities', (a) => ids.has(a.id) && a.status !== 'deleted');
  } else {
    list = store.filter('activities', (a) => a.creator_id === user.id && a.status !== 'deleted');
  }
  list = list.map(refreshStatus).sort((x, y) => y.id - x.id);
  send(res, 0, 'ok', {
    total: list.length, page,
    items: list.slice((page - 1) * size, page * size).map((a) => publicActivity(a, user))
  });
});

route('POST', '/v1/activities/:id/participate', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'participate', 100);
  const a = getActivityById(params.id);
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  if (['checkin', 'ledger', 'grouping', 'freetime', 'checklist'].includes(a.type)) throw err.param('该类型请使用专用方式参与');
  if (a.status !== 'active') throw err.deadline();
  if (a.participant_count >= a.participant_limit) throw err.full();
  // 唯一约束等价逻辑（生产 MySQL 用 UNIQUE(activity_id,user_id) 兜底并发）
  if (store.find('participations', (p) => p.activity_id === a.id && p.user_id === user.id)) throw err.participated();

  const cfg = a.config || {}; let payload = {}; const texts = [];
  if (a.type === 'vote') {
    const ids = Array.isArray(body.option_ids) ? body.option_ids.map(Number) : [];
    const valid = store.filter('vote_options', (o) => o.activity_id === a.id).map((o) => o.id);
    if (!ids.length || ids.some((i) => !valid.includes(i))) throw err.param('请选择有效选项');
    if (cfg.mode === 'single' && ids.length !== 1) throw err.param('单选只能选一项');
    if (cfg.mode === 'multiple' && ids.length > (cfg.maxChoices || 1)) throw err.param('超过最多可选数');
    payload = { option_ids: [...new Set(ids)] };
  } else if (a.type === 'signup') {
    if (!str(body.name, 20)) throw err.param('姓名必填且不超过 20 字');
    payload = { name: body.name.trim() }; texts.push(payload.name);
    if (cfg.fields && cfg.fields.count) {
      const c = parseInt(body.count || 1, 10);
      if (!(c >= 1 && c <= 10)) throw err.param('人数需 1-10');
      payload.count = c;
    }
    if (cfg.fields && cfg.fields.remark && body.remark) {
      if (!str(body.remark, 50)) throw err.param('备注不超过 50 字');
      payload.remark = body.remark.trim(); texts.push(payload.remark);
    }
  } else if (a.type === 'draw') {
    if (cfg.mode === 'list') throw err.param('名单抽奖无需报名，等待发起人开奖');
    if (!str(body.name, 20)) throw err.param('姓名必填且不超过 20 字');
    payload = { name: body.name.trim() }; texts.push(payload.name);
  } else if (a.type === 'form') {
    const fields = Array.isArray(cfg.fields) ? cfg.fields : [];
    if (!Array.isArray(body.answers) || body.answers.length !== fields.length) {
      throw err.param('填写内容与字段数量不一致');
    }
    const answers = fields.map((f, i) => {
      const v = body.answers[i];
      const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
      if (empty) {
        if (f.required) throw err.param(`「${f.label}」必填`);
        return f.type === 'number' ? null : '';
      }
      if (f.type === 'number') {
        const ok = (typeof v === 'number' && Number.isFinite(v))
          || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()));
        if (!ok) throw err.param(`「${f.label}」必须是数字`);
        return Number(v);
      }
      if (typeof v !== 'string') throw err.param(`「${f.label}」格式错误`);
      const text = v.trim();
      if (f.type === 'choice') {
        if (!(f.options || []).includes(text)) throw err.param(`「${f.label}」请选择有效选项`);
        return text;
      }
      if (text.length > 200) throw err.param(`「${f.label}」不超过 200 字`);
      texts.push(text);
      return text;
    });
    payload = { answers };
  }
  const check = await security.checkTexts(texts, user.openid);
  if (!check.pass) throw err.content();

  const part = store.insert('participations',
    { activity_id: a.id, user_id: user.id, payload, created_at: now() });
  a.participant_count += 1; a.updated_at = now();
  if (a.type === 'vote') {
    for (const oid of payload.option_ids) {
      const o = store.find('vote_options', (x) => x.id === oid);
      if (o) o.vote_count += 1;
    }
  }
  store.update();
  send(res, 0, 'ok', { participation_id: part.id, result_summary: publicActivity(a, user) });
});

// 确定性洗牌：种子留痕后任何人可用 snapshot+seed 复算结果
function seededShuffle(arr, seedHex) {
  const a = arr.slice(); let state = crypto.createHash('sha256').update(seedHex).digest();
  let idx = 0;
  const rand = () => { if (idx >= state.length) { state = crypto.createHash('sha256').update(state).digest(); idx = 0; } return state[idx++] / 256; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

route('POST', '/v1/activities/:id/draw', async (req, res, params) => {
  const user = authUser(req); const a = getActivityById(params.id);
  if (a.type !== 'draw') throw err.param('该活动不是抽奖');
  if (a.creator_id !== user.id) throw err.forbidden('只有发起人可以开奖');
  if (store.find('draws', (d) => d.activity_id === a.id)) throw err.param('已开奖，不能重复开奖');
  const cfg = a.config || {};
  const snapshot = cfg.mode === 'list'
    ? (cfg.names || []).slice()
    : store.filter('participations', (p) => p.activity_id === a.id).map((p) => p.payload.name);
  if (!snapshot.length) throw err.param('参与名单为空，无法开奖');
  const seed = crypto.randomBytes(32).toString('hex');
  const shuffled = seededShuffle(snapshot, seed);
  const winners = []; let cursor = 0;
  for (const prize of cfg.prizes) {
    const names = shuffled.slice(cursor, cursor + parseInt(prize.count, 10));
    cursor += parseInt(prize.count, 10);
    winners.push({ prize: prize.name, names });
  }
  const draw = store.insert('draws',
    { activity_id: a.id, snapshot, seed, winners, drawn_at: now() });
  a.status = 'closed'; a.updated_at = now(); store.update();
  send(res, 0, 'ok', draw);
});

route('GET', '/v1/activities/:id/draw-result', async (req, res, params) => {
  authUser(req); const a = getActivityById(params.id);
  const draw = store.find('draws', (d) => d.activity_id === a.id);
  if (!draw) throw err.param('尚未开奖');
  send(res, 0, 'ok', draw);
});

// ---------- 群打卡 ----------
route('POST', '/v1/activities/:id/checkin', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'checkin', 100);
  const a = getActivityById(params.id);
  if (a.type !== 'checkin') throw err.param('该活动不是打卡');
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  if (a.status !== 'active') throw err.deadline();
  if (!str(body.name, 20)) throw err.param('姓名必填且不超过 20 字');
  const name = body.name.trim();
  const date = shanghaiDate();
  if (store.find('checkins', (c) => c.activity_id === a.id && c.user_id === user.id && c.date === date)) {
    throw err.participated();
  }
  const check = await security.checkTexts([name], user.openid);
  if (!check.pass) throw err.content();
  // 首次打卡写 participations 并计数，保证「我参与的」与人数正确；后续天数不重复计数
  if (!store.find('participations', (p) => p.activity_id === a.id && p.user_id === user.id)) {
    if (a.participant_count >= a.participant_limit) throw err.full();
    store.insert('participations',
      { activity_id: a.id, user_id: user.id, payload: { name }, created_at: now() });
    a.participant_count += 1; a.updated_at = now();
  }
  store.insert('checkins',
    { activity_id: a.id, user_id: user.id, name, date, created_at: now() });
  store.update();
  const dates = new Set(store.filter('checkins',
    (c) => c.activity_id === a.id && c.user_id === user.id).map((c) => c.date));
  send(res, 0, 'ok', { date, streak: calcStreak(dates, date), total_days: dates.size });
});

// ---------- 随机分组结果 ----------
route('GET', '/v1/activities/:id/group-result', async (req, res, params) => {
  authUser(req); const a = getActivityById(params.id);
  const rec = store.find('group_results', (g) => g.activity_id === a.id);
  if (!rec) throw err.param('暂无分组结果');
  send(res, 0, 'ok', rec);
});

// ---------- AA 记账（仅记账计算，无任何资金往来） ----------
route('POST', '/v1/activities/:id/ledger/entries', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'ledger_entry', 500);
  const a = getActivityById(params.id);
  if (a.type !== 'ledger') throw err.param('该活动不是记账本');
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  if (a.status !== 'active') throw err.deadline();
  if (!str(body.payer, 20)) throw err.param('付款人必填且不超过 20 字');
  const amount = body.amount;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1000000
    || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
    throw err.param('金额需大于 0、不超过 1000000 且最多 2 位小数');
  }
  if (!Array.isArray(body.participants) || body.participants.length < 1 || body.participants.length > 50) {
    throw err.param('分摊人数需 1-50 人');
  }
  // 同名分摊成员去重，避免同一人被重复计费
  const participants = [...new Set(body.participants.map((n) => {
    if (!str(n, 20)) throw err.param('分摊成员名必填且不超过 20 字');
    return n.trim();
  }))];
  let remark = '';
  if (body.remark !== undefined && body.remark !== null && body.remark !== '') {
    if (!str(body.remark, 50)) throw err.param('备注不超过 50 字');
    remark = body.remark.trim();
  }
  const payer = body.payer.trim();
  const check = await security.checkTexts([payer, ...participants, remark], user.openid);
  if (!check.pass) throw err.content();
  const entry = store.insert('ledger_entries', {
    activity_id: a.id, creator_user_id: user.id, payer,
    amount_cents: Math.round(amount * 100), participants, remark, created_at: now()
  });
  send(res, 0, 'ok', {
    id: entry.id, activity_id: entry.activity_id, creator_user_id: entry.creator_user_id,
    payer: entry.payer, amount: entry.amount_cents / 100, amount_cents: entry.amount_cents,
    participants: entry.participants, remark: entry.remark, created_at: entry.created_at,
    can_delete: true
  });
});

route('DELETE', '/v1/activities/:id/ledger/entries/:entry_id', async (req, res, params) => {
  const user = authUser(req); const a = getActivityById(params.id);
  if (a.type !== 'ledger') throw err.param('该活动不是记账本');
  const entry = store.find('ledger_entries',
    (e) => e.id === Number(params.entry_id) && e.activity_id === a.id);
  if (!entry) throw new BizError(1009, '账目不存在或已删除');
  if (user.id !== a.creator_id && user.id !== entry.creator_user_id) {
    throw err.forbidden('只有账本发起人或记账人可以删除');
  }
  store.remove('ledger_entries', (e) => e.id === entry.id);
  send(res, 0, 'ok', { id: entry.id, deleted: true });
});

// ---------- 空闲对照（手动填时段，后端算重叠；不碰日历/位置） ----------
route('POST', '/v1/activities/:id/freetime', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'freetime', 100);
  const a = getActivityById(params.id);
  if (a.type !== 'freetime') throw err.param('该活动不是空闲对照');
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  if (a.status !== 'active') throw err.deadline();
  if (!str(body.name, 20)) throw err.param('姓名必填且不超过 20 字');
  const cfg = a.config || {};
  const valid = new Set();
  (cfg.dates || []).forEach((d) => (cfg.slots || []).forEach((s) => valid.add(d + '|' + s)));
  if (!Array.isArray(body.slots) || body.slots.length > valid.size) throw err.param('时段选择无效');
  const slots = [...new Set(body.slots)];
  if (slots.some((s) => typeof s !== 'string' || !valid.has(s))) throw err.param('时段不在可选范围内');
  const name = body.name.trim();
  const check = await security.checkTexts([name], user.openid);
  if (!check.pass) throw err.content();
  // 同一人可修改自己的时段（覆盖更新），不算重复参与
  const part = ensureParticipation(a, user, { name, slots });
  part.payload = { name, slots };
  store.update();
  send(res, 0, 'ok', { freetime: freetimeSummary(a, user) });
});

// ---------- 共享清单（共同添加/勾选，只删自己或发起人删） ----------
route('POST', '/v1/activities/:id/checklist/items', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'checklist_add', 500);
  const a = getActivityById(params.id);
  if (a.type !== 'checklist') throw err.param('该活动不是共享清单');
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  if (a.status !== 'active') throw err.deadline();
  if (!str(body.text, 50)) throw err.param('条目必填且不超过 50 字');
  const text = body.text.trim();
  const check = await security.checkTexts([text], user.openid);
  if (!check.pass) throw err.content();
  if (store.filter('checklist_items', (i) => i.activity_id === a.id).length >= 200) {
    throw err.param('清单条目已达上限（200 条）');
  }
  ensureParticipation(a, user, {});
  const item = store.insert('checklist_items', {
    activity_id: a.id, creator_user_id: user.id, text,
    done: false, done_by_user_id: null, done_by_name: '', done_at: null, created_at: now()
  });
  store.update();
  send(res, 0, 'ok', {
    id: item.id, text: item.text, done: false, can_delete: true,
    checklist: checklistSummary(a, user)
  });
});

route('POST', '/v1/activities/:id/checklist/items/:item_id/toggle', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'checklist_toggle', 500);
  const a = getActivityById(params.id);
  if (a.type !== 'checklist') throw err.param('该活动不是共享清单');
  if (a.status === 'banned') throw new BizError(1009, '内容已下架');
  if (a.status !== 'active') throw err.deadline();
  const item = store.find('checklist_items',
    (i) => i.id === Number(params.item_id) && i.activity_id === a.id);
  if (!item) throw new BizError(1009, '条目不存在或已删除');
  const done = body.done === undefined ? !item.done : !!body.done;
  let doneByName = '';
  if (done && body.name !== undefined && body.name !== null && body.name !== '') {
    if (!str(body.name, 20)) throw err.param('姓名不超过 20 字');
    doneByName = body.name.trim();
    const check = await security.checkTexts([doneByName], user.openid);
    if (!check.pass) throw err.content();
  }
  ensureParticipation(a, user, {});
  item.done = done;
  item.done_by_user_id = done ? user.id : null;
  item.done_by_name = done ? doneByName : '';
  item.done_at = done ? now() : null;
  store.update();
  send(res, 0, 'ok', { id: item.id, done: item.done, checklist: checklistSummary(a, user) });
});

route('DELETE', '/v1/activities/:id/checklist/items/:item_id', async (req, res, params) => {
  const user = authUser(req); const a = getActivityById(params.id);
  if (a.type !== 'checklist') throw err.param('该活动不是共享清单');
  const item = store.find('checklist_items',
    (i) => i.id === Number(params.item_id) && i.activity_id === a.id);
  if (!item) throw new BizError(1009, '条目不存在或已删除');
  if (user.id !== a.creator_id && user.id !== item.creator_user_id) {
    throw err.forbidden('只有清单发起人或条目添加者可以删除');
  }
  store.remove('checklist_items', (i) => i.id === item.id);
  send(res, 0, 'ok', { id: item.id, deleted: true, checklist: checklistSummary(a, user) });
});

// ---------- 真心话大冒险（自制干净题库，不开放投稿，后端抽题防连抽重复） ----------
route('POST', '/v1/truth-dare/draw', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'truth_dare', 300);
  let kind = body.kind;
  if (kind === 'random' || kind === undefined) {
    kind = crypto.randomInt(2) === 0 ? 'truth' : 'dare';
  }
  if (!['truth', 'dare'].includes(kind)) throw err.param('kind 必须是 truth/dare/random');
  const bank = truthDareBank[kind];
  let idx = crypto.randomInt(bank.length);
  // 防连抽同一题：前端传上一题 id，命中则顺延一题
  if (body.exclude_id === kind + '-' + idx) idx = (idx + 1) % bank.length;
  send(res, 0, 'ok', { id: kind + '-' + idx, kind, text: bank[idx] });
});

// ---------- 文字内容检测（文字表情包本地生成前调用；只检测不存储用户文字） ----------
route('POST', '/v1/content/check', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'content_check', 300);
  if (!str(body.text, 100)) throw err.param('文字必填且不超过 100 字');
  const check = await security.checkTexts([body.text.trim()], user.openid);
  if (!check.pass) throw err.content();
  send(res, 0, 'ok', { pass: true });
});

// ---------- 决定转盘（不建活动，后端随机选一项） ----------
route('POST', '/v1/wheel/spin', async (req, res, params, body) => {
  const user = authUser(req);
  rateLimitUser(user.id, 'wheel', 200);
  if (!Array.isArray(body.options) || body.options.length < 2 || body.options.length > 20) {
    throw err.param('选项需 2-20 项');
  }
  const options = body.options.map((o) => {
    if (!str(o, 30)) throw err.param('每个选项必填且不超过 30 字');
    return o.trim();
  });
  const check = await security.checkTexts(options, user.openid);
  if (!check.pass) throw err.content();
  // 种子留痕且可复算：index 由 seed 的哈希确定
  const seed = crypto.randomBytes(32).toString('hex');
  const digest = crypto.createHash('sha256').update(seed).digest();
  const index = digest.readUInt32BE(0) % options.length;
  send(res, 0, 'ok', { index, option: options[index], seed });
});

// ---------- 激励视频解锁 ----------
route('POST', '/v1/ad/unlock/issue', async (req, res, params, body) => {
  const user = authUser(req);
  const scene = body.scene;
  if (!['export', 'limit', 'theme', 'activity_limit'].includes(scene)) throw err.param('scene 无效');
  const rec = store.insert('ad_unlocks', {
    user_id: user.id, scene, activity_id: body.activity_id ? Number(body.activity_id) : null,
    nonce: crypto.randomBytes(16).toString('hex'), status: 'issued',
    issued_at: now(), redeemed_at: null,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString()
  });
  send(res, 0, 'ok', { nonce: rec.nonce, expires_at: rec.expires_at });
});

route('POST', '/v1/ad/unlock/redeem', async (req, res, params, body) => {
  const user = authUser(req);
  const rec = store.find('ad_unlocks', (u) => u.nonce === body.nonce && u.user_id === user.id);
  if (!rec || rec.status !== 'issued' || Date.now() > new Date(rec.expires_at).getTime()) throw err.unlock();
  rec.status = 'redeemed'; rec.redeemed_at = now(); store.update();
  send(res, 0, 'ok', { scene: rec.scene, activity_id: rec.activity_id, redeemed_at: rec.redeemed_at });
});

// 导出名单：开发版直接返回 CSV 文本；生产版生成 Excel 临时文件+签名 URL（24h 过期），见 README
route('GET', '/v1/activities/:id/export', async (req, res, params) => {
  const user = authUser(req); const a = getActivityById(params.id);
  if (a.creator_id !== user.id) throw err.forbidden('只有发起人可以导出');
  const cfgApp = store.getConfig('app');
  if (!cfgApp.exportFree && !hasRedeemedUnlock(user.id, 'export', a.id)) {
    throw err.forbidden('导出需先看激励视频解锁');
  }
  const parts = store.filter('participations', (p) => p.activity_id === a.id);
  const esc = (v) => '"' + String(v === undefined || v === null ? '' : v).replace(/"/g, '""') + '"';
  let csv;
  if (a.type === 'form') {
    const fields = (a.config && a.config.fields) || [];
    csv = '﻿' + ['序号', ...fields.map((f) => esc(f.label)), '提交时间'].join(',') + '\n';
    parts.forEach((p, i) => {
      const answers = (p.payload && p.payload.answers) || [];
      csv += [i + 1, ...fields.map((f, j) => esc(answers[j])), esc(p.created_at)].join(',') + '\n';
    });
  } else {
    csv = '﻿序号,姓名,人数,备注,参与时间\n';
    parts.forEach((p, i) => {
      csv += [i + 1, esc(p.payload.name), p.payload.count || 1, esc(p.payload.remark), esc(p.created_at)].join(',') + '\n';
    });
  }
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="activity-${a.id}.csv"`
  });
  res.end(csv);
});

route('POST', '/v1/reports', async (req, res, params, body) => {
  const user = authUser(req);
  const a = getActivityById(body.activity_id);
  const reasons = ['违规内容', '骚扰', '诈骗', '侵权', '其他'];
  if (!reasons.includes(body.reason)) throw err.param('举报原因无效');
  if (body.detail && !str(body.detail, 200)) throw err.param('举报详情不超过 200 字');
  const check = await security.checkTexts([body.detail || ''], user.openid);
  if (!check.pass) throw err.content();
  const rec = store.insert('reports', {
    activity_id: a.id, reporter_id: user.id, reason: body.reason,
    detail: (body.detail || '').trim(), status: 'pending', created_at: now(), handled_at: null
  });
  send(res, 0, 'ok', { id: rec.id });
});

// ---------- 管理端 ----------
function adminLog(action, target, detail) {
  store.insert('admin_logs', { admin: 'admin', action, target, detail: detail || {}, created_at: now() });
}
route('GET', '/v1/admin/reports', async (req, res, params, body, query) => {
  authAdmin(req);
  const status = query.get('status');
  const list = store.filter('reports', (r) => !status || r.status === status)
    .sort((x, y) => y.id - x.id)
    .map((r) => {
      const a = store.find('activities', (x) => x.id === r.activity_id);
      return { ...r, activity_title: a ? a.title : '', activity_status: a ? a.status : '' };
    });
  send(res, 0, 'ok', list);
});
route('POST', '/v1/admin/reports/:id/handle', async (req, res, params) => {
  authAdmin(req);
  const r = store.find('reports', (x) => x.id === Number(params.id));
  if (!r) throw err.notFound();
  r.status = 'handled'; r.handled_at = now(); store.update();
  adminLog('report_handle', 'report:' + r.id);
  send(res, 0, 'ok', r);
});
route('POST', '/v1/admin/activities/:id/ban', async (req, res, params) => {
  authAdmin(req); const a = getActivityById(params.id);
  a.status = 'banned'; a.updated_at = now(); store.update();
  adminLog('activity_ban', 'activity:' + a.id);
  send(res, 0, 'ok', { id: a.id, status: a.status });
});
route('POST', '/v1/admin/activities/:id/restore', async (req, res, params) => {
  authAdmin(req);
  const a = store.find('activities', (x) => x.id === Number(params.id));
  if (!a) throw err.notFound();
  a.status = 'closed'; a.updated_at = now(); store.update();
  adminLog('activity_restore', 'activity:' + a.id);
  send(res, 0, 'ok', { id: a.id, status: a.status });
});
route('POST', '/v1/admin/users/:id/ban', async (req, res, params, body) => {
  authAdmin(req);
  const u = store.find('users', (x) => x.id === Number(params.id));
  if (!u) throw err.notFound();
  u.status = body && body.unban ? 0 : 1; store.update();
  adminLog(u.status ? 'user_ban' : 'user_unban', 'user:' + u.id);
  send(res, 0, 'ok', { id: u.id, status: u.status });
});
route('PUT', '/v1/admin/configs/:key', async (req, res, params, body) => {
  authAdmin(req);
  if (params.key !== 'app') throw err.param('仅支持 app 配置');
  // 合规：远程配置只能收窄不能放宽。合并后经 store.setConfig 钳制到构建上限：
  // 可关闭入口/调小额度（kill switch），不能打开构建时未放行的功能、不能调大额度、
  // 不能塞广告位 ID、未知字段被丢弃。详见 store.js BUILD_APP_CONFIG 注释。
  const merged = { ...store.getConfig('app'), ...(body.value || body) };
  store.setConfig('app', merged);
  const effective = store.getConfig('app');
  adminLog('config_update', 'config:app', effective);
  send(res, 0, 'ok', effective);
});
route('GET', '/v1/admin/stats', async (req, res) => {
  authAdmin(req);
  const today = new Date().toDateString();
  send(res, 0, 'ok', {
    users: store.filter('users', () => true).length,
    activities: store.filter('activities', (a) => a.status !== 'deleted').length,
    participations: store.filter('participations', () => true).length,
    todayActivities: store.filter('activities', (a) => new Date(a.created_at).toDateString() === today).length,
    unlocksRedeemed: store.filter('ad_unlocks', (u) => u.status === 'redeemed').length,
    pendingReports: store.filter('reports', (r) => r.status === 'pending').length
  });
});

// 到期自动关闭（每分钟扫描；访问时也会 refreshStatus 兜底）
setInterval(() => {
  let changed = false;
  for (const a of store.filter('activities', (x) => x.status === 'active')) {
    if (a.deadline && Date.now() > new Date(a.deadline).getTime()) { a.status = 'closed'; changed = true; }
  }
  if (changed) store.update();
}, 60000).unref();

const server = http.createServer(async (req, res) => {
  try {
    rateLimitIp(req.socket.remoteAddress || 'unknown');
    const url = new URL(req.url, 'http://localhost');
    const body = ['POST', 'PUT', 'DELETE'].includes(req.method) ? await readBody(req) : {};
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.re);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      await r.handler(req, res, params, body, url.searchParams);
      return;
    }
    send(res, 1009, '接口不存在', null);
  } catch (e) {
    if (e instanceof BizError) send(res, e.code, e.message, null);
    else { console.error(e); send(res, 5000, '服务器内部错误', null); }
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`group-tools backend listening on http://127.0.0.1:${PORT}/v1 mockLogin=${MOCK_LOGIN}`));
}
module.exports = server;
