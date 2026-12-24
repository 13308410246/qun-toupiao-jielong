'use strict';
/**
 * 内容安全：本地敏感词第一道过滤 + 微信 msgSecCheck（正式接入）。
 * 原则（合规）：绝不默认放行。本地词表命中直接拦截；
 * 配置了 WX_APPID/WX_APPSECRET 后调用 msgSecCheck，接口异常时保守拦截。
 * 未配置微信凭证时仅靠本地词表（开发版），README 写明正式接入步骤。
 */
const LOCAL_WORDS = [
  // 涉政/暴恐/色情/赌博/诈骗等类别的示例词表，正式版以 msgSecCheck 为主、词表为辅并持续扩充
  '赌博', '博彩', '六合彩', '时时彩', '色情', '裸聊', '约炮', '毒品', '冰毒', '枪支', '代开发票',
  '刷单返利', '兼职刷单', '杀猪盘', '裸贷', '套现', '洗钱', '传销', '法轮', '台独', '港独', '藏独',
  '疆独', '恐怖袭击', '自杀方法', '代考', '办假证', '出售答案', '一夜情', '援交', '卖淫', '嫖娼'
];

function localCheck(text) {
  if (!text) return { pass: true };
  const t = String(text).replace(/[\s\-_*·.]/g, '');
  for (const w of LOCAL_WORDS) if (t.includes(w)) return { pass: false, word: w };
  return { pass: true };
}

let tokenCache = { value: '', expiresAt: 0 };
async function getAccessToken() {
  if (process.env.WX_ACCESS_TOKEN) return process.env.WX_ACCESS_TOKEN;
  const appid = process.env.WX_APPID, secret = process.env.WX_APPSECRET;
  if (!appid || !secret) return '';
  if (tokenCache.value && Date.now() < tokenCache.expiresAt) return tokenCache.value;
  const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${encodeURIComponent(appid)}&secret=${encodeURIComponent(secret)}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!data.access_token) throw new Error('get access_token failed: ' + JSON.stringify(data));
  tokenCache = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 300) * 1000 };
  return tokenCache.value;
}

/** scene: 1资料 2评论 3论坛 4社交日志，本工具用户文本用 2（保守） */
async function checkText(text, openid, scene) {
  const local = localCheck(text);
  if (!local.pass) return { pass: false, reason: 'local_word' };
  const hasWx = !!(process.env.WX_ACCESS_TOKEN || (process.env.WX_APPID && process.env.WX_APPSECRET));
  if (!hasWx) return { pass: true, reason: 'local_only_dev' };
  try {
    const token = await getAccessToken();
    const res = await fetch(`https://api.weixin.qq.com/wxa/msg_sec_check?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 2, openid: openid || '', scene: scene || 2, content: String(text) })
    });
    const data = await res.json();
    if (data.errcode !== 0) { console.error('[msgSecCheck] err', data); return { pass: false, reason: 'api_error' }; }
    const suggest = data.result && data.result.suggest;
    return { pass: suggest === 'pass', reason: suggest || 'unknown' };
  } catch (e) {
    console.error('[msgSecCheck] exception', e.message);
    return { pass: false, reason: 'api_exception' }; // 保守拦截，宁可误拦不可放行
  }
}

async function checkTexts(texts, openid) {
  for (const t of texts) {
    if (t === undefined || t === null || t === '') continue;
    const r = await checkText(t, openid);
    if (!r.pass) return r;
  }
  return { pass: true };
}

module.exports = { checkText, checkTexts, localCheck, getAccessToken };
