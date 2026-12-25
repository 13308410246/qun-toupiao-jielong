// 约会灵感：本地想法库，按预算/场景筛选随机抽（纯本地，无用户文本存储）
const BUDGETS = [
  { key: 'free', label: '免费', max: 0 },
  { key: 'low', label: '100元内', max: 100 },
  { key: 'mid', label: '300元内', max: 300 },
  { key: 'high', label: '不限预算', max: Infinity }
];
const SCENES = [
  { key: 'any', label: '随便' },
  { key: 'outdoor', label: '户外' },
  { key: 'indoor', label: '室内' },
  { key: 'food', label: '吃吃喝喝' },
  { key: 'quiet', label: '安静慢节奏' },
  { key: 'active', label: '动起来' }
];
// cost: 两人预估花费（元）；scene 可多选
const IDEAS = [
  { title: '公园野餐', desc: '带块野餐垫和水果，在草坪上晒太阳聊天', cost: 60, scenes: ['outdoor', 'quiet', 'food'] },
  { title: '沿河骑行', desc: '租两辆共享单车，沿着河边慢慢骑到日落', cost: 20, scenes: ['outdoor', 'active'] },
  { title: '爬一座小山', desc: '登顶看城市全景，带瓶水和一点零食', cost: 0, scenes: ['outdoor', 'active'] },
  { title: '逛菜市场做饭', desc: '一起挑菜回家下厨，输的人洗碗', cost: 80, scenes: ['food', 'indoor'] },
  { title: '夜市扫街', desc: '一人选三样小吃，互相投喂评分', cost: 100, scenes: ['food', 'outdoor'] },
  { title: '咖啡馆读书', desc: '各带一本书，读完交换讲给对方听', cost: 70, scenes: ['quiet', 'indoor'] },
  { title: '看一场老电影', desc: '在家投影或电视，爆米花配经典片', cost: 30, scenes: ['indoor', 'quiet'] },
  { title: '双人桌游夜', desc: '合作类桌游，输赢都一起承担', cost: 0, scenes: ['indoor'] },
  { title: '手作陶艺', desc: '捏一对杯子，烧好后互相赠送', cost: 280, scenes: ['indoor', 'quiet'] },
  { title: '拼一幅拼图', desc: '1000片拼图，拼完裱起来挂墙上', cost: 90, scenes: ['indoor', 'quiet'] },
  { title: '城市漫步拍照', desc: '随机坐一站地铁，在陌生街区散步拍照', cost: 10, scenes: ['outdoor'] },
  { title: '看日出', desc: '早起去高处等日出，带热豆浆', cost: 15, scenes: ['outdoor', 'quiet'] },
  { title: '羽毛球对打', desc: '公园空地打一小时，输的请喝水', cost: 0, scenes: ['active', 'outdoor'] },
  { title: '游泳馆双人游', desc: '游完再去吃碗热汤面', cost: 120, scenes: ['active', 'indoor'] },
  { title: '烘焙小蛋糕', desc: '照着教程做一次，丑也要拍照留念', cost: 70, scenes: ['indoor', 'food'] },
  { title: '逛花市', desc: '一人挑一束花送给对方，回家插瓶', cost: 60, scenes: ['outdoor', 'quiet'] },
  { title: '博物馆半日', desc: '选一个展慢慢看，各选一件最喜欢的展品', cost: 0, scenes: ['indoor', 'quiet'] },
  { title: '天台看星星', desc: '带毯子和热饮，找找星座讲讲故事', cost: 0, scenes: ['outdoor', 'quiet'] },
  { title: '火锅局', desc: '鸳鸯锅底，一人点三样菜不许重复', cost: 220, scenes: ['food', 'indoor'] },
  { title: '日料小馆', desc: '找一家没去过的小店，点招牌套餐', cost: 300, scenes: ['food'] },
  { title: '露营一晚', desc: '近郊营地搭帐篷，篝火边烤棉花糖', cost: 500, scenes: ['outdoor', 'quiet'] },
  { title: '温泉半日', desc: '泡汤放松，再吃一顿清淡的', cost: 460, scenes: ['quiet', 'indoor'] },
  { title: '话剧/音乐会', desc: '选一场演出，散场后慢慢走回家聊剧情', cost: 400, scenes: ['indoor', 'quiet'] },
  { title: '游乐园一日', desc: '过山车摩天轮全打卡，拍搞怪合影', cost: 500, scenes: ['outdoor', 'active'] },
  { title: '滑冰/轮滑', desc: '互相扶着滑，摔倒了就笑一场', cost: 160, scenes: ['active', 'indoor'] },
  { title: 'DIY香薰蜡烛', desc: '调一款属于两个人的香味', cost: 180, scenes: ['indoor', 'quiet'] },
  { title: '农家乐摘果子', desc: '去郊区果园摘当季水果，带回家做果酱', cost: 150, scenes: ['outdoor', 'food'] },
  { title: '旧书店淘书', desc: '各选一本旧书，在扉页写句话送给对方', cost: 50, scenes: ['quiet', 'indoor'] },
  { title: '放风筝', desc: '大草坪放风筝，比赛谁飞得高', cost: 40, scenes: ['outdoor', 'active'] },
  { title: '在家调酒/调饮', desc: '用果汁气泡水调两杯专属饮品并命名', cost: 60, scenes: ['indoor', 'food'] },
  { title: '晨跑加早餐', desc: '一起晨跑三公里，再去吃豆浆油条', cost: 25, scenes: ['active', 'food'] },
  { title: '拍一组情侣照', desc: '手机三脚架自拍，换三个场景拍九宫格', cost: 0, scenes: ['outdoor'] },
  { title: '学一道新菜', desc: '随机抽一个菜系，照教程完整复刻', cost: 90, scenes: ['indoor', 'food'] },
  { title: '桌游咖啡馆', desc: '点两杯喝的，玩一下午双人游戏', cost: 130, scenes: ['indoor'] },
  { title: '湖边喂鸭子', desc: '带点面包屑，在湖边发呆聊天', cost: 10, scenes: ['outdoor', 'quiet'] },
  { title: '冰箱清仓料理', desc: '只用冰箱现有食材做一顿饭，创意摆盘拍照', cost: 0, scenes: ['food', 'indoor'] },
  { title: '短途自驾', desc: '开车去周边小镇，吃当地小吃逛老街', cost: 600, scenes: ['outdoor', 'food'] }
];
function filterIdeas(budgetKey, sceneKey) {
  const budget = BUDGETS.find((b) => b.key === budgetKey) || BUDGETS[3];
  return IDEAS.filter((i) => i.cost <= budget.max && (!sceneKey || sceneKey === 'any' || i.scenes.indexOf(sceneKey) >= 0));
}
function drawIdea(budgetKey, sceneKey, excludeTitle, rand) {
  const pool = filterIdeas(budgetKey, sceneKey);
  if (!pool.length) return null;
  let candidates = pool.filter((i) => i.title !== excludeTitle);
  if (!candidates.length) candidates = pool;
  const r = typeof rand === 'function' ? rand() : Math.random();
  return candidates[Math.min(candidates.length - 1, Math.floor(r * candidates.length))];
}
module.exports = { BUDGETS, SCENES, IDEAS, filterIdeas, drawIdea };
