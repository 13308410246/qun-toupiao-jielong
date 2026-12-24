const api = require('./utils/api');
App({
  globalData: { appConfig: null },
  onLaunch() {
    api.login().catch(() => {});
    api.request('GET', '/config/app').then((c) => { this.globalData.appConfig = c; }).catch(() => {});
  }
});
