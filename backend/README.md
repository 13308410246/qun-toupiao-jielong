# 群工具小程序后端

零依赖 Node.js（>=18）实现，严格按 `../../research/群工具小程序开发文档.md` 第 5/6 节。
合规：无社区/评论/私信/支付/手机号获取；参与者侧无广告拦截；用户文本全过内容安全。

## 本地启动

```bash
cd backend
ALLOW_MOCK_LOGIN=1 ADMIN_TOKEN=改成你的管理token node src/server.js
# 健康检查
curl http://127.0.0.1:3000/v1/health
```

开发登录：`POST /v1/auth/login {"code":"mock:alice"}`（仅非生产环境或 ALLOW_MOCK_LOGIN=1）。
正式登录：前端 wx.login 拿 code，后端用 WX_APPID/WX_APPSECRET 调 jscode2session 换 openid；
未配置凭证时接口明确报 1011，不假装成功。

## 测试

```bash
npm test   # 自动起临时服务+临时数据文件，跑完自动关闭清理
```
覆盖：登录、投票全流程、防重复、内容安全拦截、接龙名额/关闭、激励视频解锁凭证发放/核销/防重用、
导出 CSV、抽奖开奖留痕/防重抽、举报、管理员下架/封禁/远程开关、统计；
收集表/群打卡/随机分组/AA记账/决定转盘（test.js）；
真心话大冒险抽题防连抽、文字内容检测、空闲对照重叠排序、共享清单增删勾选、
远程配置只能收窄不能放宽（test-batch2.js）；
前后端联调：静态核对全部 api.request 与后端路由 + 前端实际参数走完整链路（integration-batch2.js）。

## 远程配置合规原则（只能收窄、不能放宽）

构建时配置上限写死在 `src/store.js` 的 `BUILD_APP_CONFIG`，随版本发布审核。
管理端远程下发只能在此基础上收紧：可关闭创建入口（kill switch）、调小额度/频率；
不能打开构建时未放行的功能（如插屏、导出免费）、不能调大额度、不能塞广告位 ID、
未知字段被丢弃。读配置时同样钳制，旧数据中的越界值会被压回上限内。

## 环境变量

见 `.env.example`：PORT、NODE_ENV、ALLOW_MOCK_LOGIN、JWT_SECRET、ADMIN_TOKEN、
WX_APPID、WX_APPSECRET、WX_ACCESS_TOKEN（可选）、DB_PATH。
生产必须：NODE_ENV=production、ALLOW_MOCK_LOGIN=0、JWT_SECRET 与 ADMIN_TOKEN 改随机长字符串。

## 数据层与生产迁移

开发版 JSON 文件存储（data/db.json，原子写），数据层抽象在 `src/store.js`。
生产换 MySQL 8：按开发文档第 4 节建 9 张表，`participations` 加唯一约束
`UNIQUE(activity_id, user_id)` 兜底并发防重，计数更新放事务内；
只需替换 store.js 同名方法实现，业务层不改。

## 内容安全正式接入

1. 公众平台后台开通「内容安全」；
2. 后端配置 WX_APPID/WX_APPSECRET（AppSecret 只放后端环境变量）；
3. 代码已预留 msgSecCheck v2 调用（src/security.js）：本地敏感词先拦截，
   再调微信接口，suggest 非 pass 或接口异常一律保守拦截；
4. 未配置凭证时仅本地词表拦截（开发版），上线前必须完成第 1-2 步。

## 导出升级点

开发版 `GET /v1/activities/:id/export` 直接返回 CSV。
生产版升级：生成 Excel 临时文件 + 签名 URL + 24 小时过期删除（开发文档 5.5/6.4）。

## 正式部署/备案/合法域名清单

1. 注册正式小程序（个人主体，工具-投票/预约报名类目），微信认证；
2. 域名实名 + ICP 备案（主体与小程序一致，约 1-2 周）；小程序备案（短信核验 24 小时内）；
3. 云服务器 2 核 2G 起步，Nginx 反代 + HTTPS 证书（自动续期），PM2/systemd 守护后端；
4. 小程序后台配置服务器合法域名：request / downloadFile 填备案 HTTPS 域名（不带端口/IP）；
5. 前端 utils/config.js：apiBase 换备案域名、devMockLogin 改 false；
6. 隐私指引与隐私政策一致后提审；审核备注说明工具定位与内容安全机制；
7. 累计 UV 达标后开通流量主，创建广告位，把 adUnitId 填入前端 config.ads，
   广告组件审核通过后发版；插屏等未放行功能需在构建配置中放行后随版本发布，
   远程配置只能收窄（关入口/调小额度），不能远程开启。
