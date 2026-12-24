'use strict';
/**
 * 数据层抽象（开发版：JSON 文件存储）。
 * 生产迁移 MySQL 时，只需按开发文档第 4 节建表，并用同名方法替换本文件实现：
 * users / activities / vote_options / participations(唯一约束 activity_id+user_id)
 * draws / reports / ad_unlocks / configs / admin_logs
 * checkins(唯一约束 activity_id+user_id+date) / group_results(唯一约束 activity_id)
 * ledger_entries(金额以 amount_cents 整数分存储) / checklist_items(共享清单条目)。
 * 业务层（server.js）只调用 store 的方法，不直接读写文件。
 */
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'db.json');

const EMPTY = {
  seq: {
    users: 0, activities: 0, vote_options: 0, participations: 0, draws: 0, reports: 0,
    ad_unlocks: 0, admin_logs: 0, checkins: 0, group_results: 0, ledger_entries: 0,
    checklist_items: 0
  },
  users: [], activities: [], vote_options: [], participations: [],
  draws: [], reports: [], ad_unlocks: [], admin_logs: [],
  checkins: [], group_results: [], ledger_entries: [], checklist_items: [],
  configs: { app: null } // 实际默认值见下方 BUILD_APP_CONFIG，load 时填充
};

/**
 * 合规改造（远程配置只能收窄、不能放宽）：
 * BUILD_APP_CONFIG 是随构建/版本发布并经审核的配置上限（天花板）。
 * 远程下发（管理端 PUT /admin/configs/app）只能在此基础上收紧：
 * - 布尔开关：effective = 构建值 && 远程值。构建时关着的功能，远程永远打不开；
 *   构建时开着的，远程可关闭（kill switch 紧急下线），恢复时也只能回到构建值。
 * - 数值额度：effective = min(构建值, 远程值)，远程只能调小不能调大。
 * - 广告位 ID：属于构建时配置，远程下发一律忽略，不能远程塞入未审核广告位。
 * - 未知字段：一律丢弃，远程不能新增功能开关（防远程开未放行功能、藏功能躲审核）。
 * - announcement 是纯文案展示，不控制功能，允许远程修改。
 * 读配置时同样过一遍钳制，旧数据里若有被放宽的值也会被压回上限内。
 */
const BUILD_APP_CONFIG = {
  createEnabled: true,          // 创建入口：远程可关闭（违规处置/维护），不可越过构建值
  interstitialEnabled: false,   // 插屏构建时未放行：远程不能开启，开通流量主后随版本放行
  interstitialPerDay: 1,
  freeActiveLimit: 5,           // 同时进行中活动免费上限
  unlockedActiveLimit: 20,
  freeParticipantLimit: 200,
  unlockedParticipantLimit: 1000,
  exportFree: false,            // 导出需激励视频解锁；远程不能改成免费
  announcement: '',
  ads: { bannerUnitId: '', rewardedUnitId: '', interstitialUnitId: '' }
};
function sanitizeAppConfig(remote) {
  const r = (remote && typeof remote === 'object') ? remote : {};
  const boolNarrow = (key) => BUILD_APP_CONFIG[key] && r[key] !== false;
  const numNarrow = (key) => {
    const v = Number(r[key]);
    return Number.isFinite(v) && v >= 0 ? Math.min(BUILD_APP_CONFIG[key], Math.floor(v)) : BUILD_APP_CONFIG[key];
  };
  return {
    createEnabled: boolNarrow('createEnabled'),
    interstitialEnabled: boolNarrow('interstitialEnabled'),
    interstitialPerDay: numNarrow('interstitialPerDay'),
    freeActiveLimit: numNarrow('freeActiveLimit'),
    unlockedActiveLimit: numNarrow('unlockedActiveLimit'),
    freeParticipantLimit: numNarrow('freeParticipantLimit'),
    unlockedParticipantLimit: numNarrow('unlockedParticipantLimit'),
    exportFree: boolNarrow('exportFree'),
    announcement: typeof r.announcement === 'string' ? r.announcement.slice(0, 200) : '',
    // 广告位 ID 只认构建值，忽略远程下发
    ads: { ...BUILD_APP_CONFIG.ads }
  };
}

let db = null;
function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    for (const k of Object.keys(EMPTY)) if (!(k in db)) db[k] = JSON.parse(JSON.stringify(EMPTY[k]));
    // 旧数据文件可能缺新集合的 seq 子键，逐个补默认值，避免 nextId 算出 NaN
    if (!db.seq || typeof db.seq !== 'object') db.seq = {};
    for (const k of Object.keys(EMPTY.seq)) {
      if (!Number.isFinite(db.seq[k])) db.seq[k] = EMPTY.seq[k];
    }
    if (!db.configs || typeof db.configs !== 'object') db.configs = {};
    // 读入即钳制：旧数据中的远程配置也不能越过构建上限
    db.configs.app = sanitizeAppConfig(db.configs.app);
  } catch (e) {
    db = JSON.parse(JSON.stringify(EMPTY));
    db.configs.app = sanitizeAppConfig(null);
    save();
  }
  return db;
}
function save() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH); // 原子替换，避免写一半损坏
}
function nextId(table) {
  if (!Number.isFinite(db.seq[table])) db.seq[table] = 0;
  db.seq[table] += 1; return db.seq[table];
}
function insert(table, row) { row.id = nextId(table); db[table].push(row); save(); return row; }
function find(table, pred) { return db[table].find(pred); }
function filter(table, pred) { return db[table].filter(pred); }
function remove(table, pred) {
  const before = db[table].length;
  db[table] = db[table].filter((row) => !pred(row));
  if (db[table].length !== before) save();
  return before - db[table].length;
}
function update() { save(); }
function getConfig(key) {
  // app 配置每次读出都钳制到构建上限内（只能收窄不能放宽）
  if (key === 'app') return sanitizeAppConfig(db.configs.app);
  return db.configs[key];
}
function setConfig(key, value) {
  // app 配置写入前钳制；未知字段与越界值在此被丢弃/压回
  db.configs[key] = key === 'app' ? sanitizeAppConfig(value) : value;
  save();
}

module.exports = {
  load, save, insert, find, filter, remove, update, getConfig, setConfig, DB_PATH,
  BUILD_APP_CONFIG, sanitizeAppConfig
};
