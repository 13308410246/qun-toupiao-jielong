const config = require('./config');
let token = wx.getStorageSync('token') || '';
let loginPromise = null;

function rawRequest(method, path, data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: config.apiBase + path, method, data: data || {},
      header: { 'Content-Type': 'application/json', Authorization: token ? 'Bearer ' + token : '' },
      success: (res) => {
        if (res.data && res.data.code === 0) resolve(res.data.data);
        else reject(res.data || { code: -1, message: '网络异常' });
      },
      fail: () => reject({ code: -1, message: '无法连接服务器，请检查后端是否启动' })
    });
  });
}
function login() {
  if (loginPromise) return loginPromise;
  loginPromise = new Promise((resolve, reject) => {
    const doLogin = (code) => rawRequest('POST', '/auth/login', { code })
      .then((d) => { token = d.token; wx.setStorageSync('token', token); resolve(d.user); })
      .catch(reject);
    if (config.devMockLogin) {
      let devId = wx.getStorageSync('devUserId');
      if (!devId) { devId = 'dev' + Math.random().toString(36).slice(2, 8); wx.setStorageSync('devUserId', devId); }
      doLogin('mock:' + devId);
    } else {
      wx.login({ success: (r) => doLogin(r.code), fail: reject });
    }
  }).finally(() => { loginPromise = null; });
  return loginPromise;
}
async function request(method, path, data) {
  if (!token) await login();
  try { return await rawRequest(method, path, data); }
  catch (e) {
    if (e.code === 1001) { token = ''; await login(); return rawRequest(method, path, data); }
    throw e;
  }
}
function toastError(e) { wx.showToast({ title: (e && e.message) || '操作失败', icon: 'none' }); }
module.exports = { request, login, toastError, config };
