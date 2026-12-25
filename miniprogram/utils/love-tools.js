// 爱你鸭纯本地逻辑：恋爱纪念日计算 + 情侣默契题库/判分。不联网、不上传。
function parseDay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
  return d;
}
function fmtDay(d) {
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
// 在一起第几天：开始当天算第 1 天；未来日期返回负数由页面拦截
function daysTogether(startStr, today) {
  const s = parseDay(startStr); if (!s) return null;
  const t = today ? new Date(today) : new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((t - s) / 86400000) + 1;
}
// 下几个里程碑：整百天（100/200/…/1000/1314/2000…）与周年，按日期排序取前 count 个
function milestones(startStr, today, count) {
  const s = parseDay(startStr); if (!s) return [];
  const t = today ? new Date(today) : new Date(); t.setHours(0, 0, 0, 0);
  const list = [];
  const marks = [];
  for (let n = 100; n <= 10000; n += 100) marks.push(n);
  [520, 1314, 3344].forEach((n) => { if (!marks.includes(n)) marks.push(n); });
  marks.forEach((n) => {
    const d = addDays(s, n - 1);
    if (d >= t) list.push({ label: '在一起 ' + n + ' 天', date: fmtDay(d), inDays: Math.round((d - t) / 86400000) });
  });
  for (let y = 1; y <= 60; y++) {
    const d = new Date(s); d.setFullYear(s.getFullYear() + y);
    if (d >= t) list.push({ label: y + ' 周年纪念日', date: fmtDay(d), inDays: Math.round((d - t) / 86400000) });
  }
  list.sort((a, b) => a.inDays - b.inDays);
  return list.slice(0, count || 4);
}
const QUESTIONS = [
  { q: '周末更想怎么过？', options: ['宅家追剧', '出门逛逛', '睡到自然醒', '约朋友聚会'] },
  { q: '吵架后通常谁先开口？', options: ['我先', '对方先', '看谁错', '冷静一会儿再说'] },
  { q: '最喜欢的约会项目？', options: ['吃好吃的', '看电影', '散步聊天', '一起运动'] },
  { q: '礼物更看重什么？', options: ['实用', '惊喜感', '亲手做的', '价格'] },
  { q: '旅行更想去哪？', options: ['海边', '山里', '大城市', '小镇慢游'] },
  { q: '早餐通常吃什么？', options: ['包子豆浆', '面包牛奶', '粥和鸡蛋', '不吃早餐'] },
  { q: '手机没电时最先想？', options: ['找充电宝', '找对方', '回家', '无所谓'] },
  { q: '更喜欢哪种惊喜？', options: ['突然出现', '手写信', '一顿大餐', '小礼物'] },
  { q: '下雨天想做什么？', options: ['窝在沙发', '听雨发呆', '煮火锅', '照常出门'] },
  { q: '十年后希望住在哪？', options: ['现在的城市', '老家', '海边小城', '还没想好'] },
  { q: '谁更会管钱？', options: ['我', '对方', '一起管', '各管各的'] },
  { q: '最受不了对方什么？', options: ['迟到', '不回消息', '乱放东西', '没什么受不了'] },
];
function scoreMatch(a, b) {
  const n = Math.min(a.length, b.length);
  if (!n) return { same: 0, total: 0, percent: 0 };
  let same = 0;
  for (let i = 0; i < n; i++) if (a[i] === b[i]) same++;
  return { same, total: n, percent: Math.round((same / n) * 100) };
}
function verdict(percent) {
  if (percent >= 90) return '心有灵犀，鸭鸭都羡慕';
  if (percent >= 70) return '默契满满，继续保持';
  if (percent >= 50) return '挺合拍，还有小惊喜';
  if (percent >= 30) return '互补型选手，各有想法';
  return '差异也是魅力，多聊聊就懂了';
}
module.exports = { parseDay, fmtDay, daysTogether, milestones, QUESTIONS, scoreMatch, verdict };
