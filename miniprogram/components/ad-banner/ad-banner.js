const config = require('../../utils/config');
Component({
  data: { unitId: config.ads.bannerUnitId },
  // 未开通流量主（unitId 为空）时不渲染、不占位；开通后填 config.ads.bannerUnitId 即生效
});
