const api = require('./api');
const config = require('./config');
/**
 * 激励视频解锁流程（按开发文档）：后端发凭证 -> 看完激励视频 -> 后端核销 -> 执行解锁。
 * 仅用于发起人侧高级功能（导出/扩容/主题）；参与者侧永不设广告门槛。
 * 未填 rewardedUnitId 时：开发模式模拟看完（仅本地联调），正式版直接提示未开通，绝不假装解锁。
 */
async function unlockByRewardedVideo(scene, activityId) {
  const issued = await api.request('POST', '/ad/unlock/issue', { scene, activity_id: activityId || null });
  const watched = await showRewardedVideo();
  if (!watched) throw { message: '未看完视频，未解锁' };
  return api.request('POST', '/ad/unlock/redeem', { nonce: issued.nonce });
}
function showRewardedVideo() {
  return new Promise((resolve) => {
    if (!config.ads.rewardedUnitId) {
      if (config.devMockLogin) {
        wx.showModal({ title: '开发模拟', content: '未配置激励视频广告位，本地联调模拟看完。正式版填入广告位 ID 后走真实广告。',
          success: (r) => resolve(!!r.confirm), fail: () => resolve(false) });
      } else {
        wx.showToast({ title: '该功能暂未开通', icon: 'none' }); resolve(false);
      }
      return;
    }
    const ad = wx.createRewardedVideoAd({ adUnitId: config.ads.rewardedUnitId });
    const onClose = (res) => { ad.offClose(onClose); resolve(!!(res && res.isEnded)); };
    ad.onClose(onClose);
    ad.show().catch(() => ad.load().then(() => ad.show()).catch(() => resolve(false)));
  });
}
module.exports = { unlockByRewardedVideo };
