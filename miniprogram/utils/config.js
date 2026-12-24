// 全局配置：API 地址与广告位集中管理
module.exports = {
  // 开发地址：本地后端。正式版必须换成已 ICP 备案的 HTTPS 域名，
  // 并在小程序后台「开发管理-服务器域名」配置 request/downloadFile 合法域名。
  apiBase: 'http://127.0.0.1:3000/v1',
  // 开发 mock 登录：true 时用 mock code 登录本地后端；正式版必须改 false，走 wx.login 真实 code。
  devMockLogin: true,
  // 流量主广告位 ID：累计 UV 达标开通流量主后，在公众平台创建广告位并填入。
  // 留空时广告组件不渲染、不占位（合规：未开通不展示假广告）。
  ads: { bannerUnitId: '', rewardedUnitId: '', interstitialUnitId: '' }
};
