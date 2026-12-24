# 有点用鸭首页材料（供群投票接龙改名复刻参考）

Miles 已同意全发：首页源码 + 卡片图标 + 吉祥物。

## 目录
- `home/` — 首页源码 index.wxml / index.wxss / index.ts / index.json
- `shared-ui/` — 设计令牌与基础样式 tokens.wxss / base.wxss / interactive.wxss
- `components/ui-duck/` — 鸭鸭吉祥物组件（纯 CSS，variant: cap/glasses/headphone/scarf，mood: idle/welcome/success/error）
- `components/ui-tool-icon/` — 工具卡片图标组件
- `tool-icons/` — 每个工具的图标定义（index.ts + fragments/ 分组，emoji + 马卡龙色砖）
- `assets/home/` — hero-duck.webp 头图 + 8 张分类卡图（play/love/create/record/life/study/office/mine）
- `assets/tab/` — 底部导航图标（home/tools/records/mine，各含 active 态）

## 首页布局参数（与源码一致）
- 顺序固定：品牌 hero → 胶囊搜索 → 四个主动作（一行等宽卡）→ 一个动态位（至多一张卡）→ 最近使用 chips → 分类手风琴卡 → 查看全部工具
- 页面：gutter 32rpx，内容宽 686rpx，区块 gap 32rpx，顶部 padding 24rpx，底部安全区
- 间距阶梯：8/16/24/32/48/64rpx；两列 gap 24rpx；卡片 padding 40rpx
- 圆角：field 32 / choice 40 / card 48 / hero 64 / button 52 / pill 全圆
- 字阶：标题 48/64rpx 700，正文 32/48，说明 28/42，金额 64/80 tabular
- 主按钮高 104rpx，次按钮 ≥88rpx，触摸目标 ≥88rpx
- 品牌黄 #FFD94D，墨绿 #193532，奶油底 #FFF9EE，橙点缀 #FF9039
- 图标规则：每工具唯一 emoji、六色马卡龙砖、圆角约 32%、高光+橙色鸭嘴点；星标只给收藏，鸭只给吉祥物
- 吉祥物克制使用：不出现在计费/隐私页，不指向广告
- 12 工具版取舍：保留骨架与参数，去掉搜索/手风琴/最近使用/全部工具页，首页 = hero → 4 主动作 → 动态位 → 12 工具两列网格
