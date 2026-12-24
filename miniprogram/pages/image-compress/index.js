
const I = require('../../utils/image-tools');

function pickImages(count) {
  return new Promise((resolve, reject) => {
    wx.chooseMedia({ count, mediaType: ['image'], sourceType: ['album', 'camera'],
      success: (res) => resolve(res.tempFiles), fail: reject });
  });
}
function imageInfo(src) {
  return new Promise((resolve, reject) => wx.getImageInfo({ src, success: resolve, fail: reject }));
}
function getCanvas(id) {
  return new Promise((resolve, reject) => {
    wx.createSelectorQuery().select(id).fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) return reject(new Error('画布初始化失败'));
      resolve(res[0].node);
    });
  });
}
function loadImg(canvas, src) {
  return new Promise((resolve, reject) => { const img = canvas.createImage(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
}
function exportCanvas(canvas, width, height, quality) {
  return new Promise((resolve, reject) => wx.canvasToTempFilePath({ canvas, width, height, destWidth: width, destHeight: height, fileType: 'jpg', quality: quality || 0.92, success: (r) => resolve(r.tempFilePath), fail: reject }));
}
function saveImage(path) {
  wx.saveImageToPhotosAlbum({ filePath: path, success: () => wx.showToast({ title: '已保存到相册' }),
    fail: (e) => { if (e.errMsg && e.errMsg.indexOf('auth') >= 0) wx.showModal({ title: '需要相册权限', content: '请在设置中允许保存到相册', showCancel: false }); else wx.showToast({ title: '保存失败', icon: 'none' }); } });
}

Page({
  data: { src: '', origSize: '', origDim: '', levels: [{ name: '轻度', maxSide: 2048, quality: 0.9 }, { name: '均衡', maxSide: 1280, quality: 0.8 }, { name: '强力', maxSide: 800, quality: 0.65 }], level: 1, busy: false, out: '', outSize: '', outDim: '', savedPct: '' },
  async pick() {
    try {
      const files = await pickImages(1); const f = files[0];
      const info = await imageInfo(f.tempFilePath);
      this.setData({ src: f.tempFilePath, origSize: I.formatBytes(f.size), origDim: info.width + '×' + info.height, out: '', outSize: '' });
      this._info = info;
    } catch (e) { if (!e.errMsg || e.errMsg.indexOf('cancel') < 0) wx.showToast({ title: '选图失败', icon: 'none' }); }
  },
  onLevel(e) { this.setData({ level: Number(e.currentTarget.dataset.i), out: '' }); },
  async compress() {
    if (!this.data.src || this.data.busy) return;
    this.setData({ busy: true });
    try {
      const lv = this.data.levels[this.data.level];
      const plan = I.compressPlan(this._info.width, this._info.height, lv.maxSide);
      const canvas = await getCanvas('#c'); canvas.width = plan.width; canvas.height = plan.height;
      const ctx = canvas.getContext('2d');
      const img = await loadImg(canvas, this.data.src);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, plan.width, plan.height);
      ctx.drawImage(img, 0, 0, plan.width, plan.height);
      const out = await exportCanvas(canvas, plan.width, plan.height, lv.quality);
      const fs = wx.getFileSystemManager();
      const st = fs.statSync(out);
      const orig = fs.statSync(this.data.src).size;
      this.setData({ out, outSize: I.formatBytes(st.size), outDim: plan.width + '×' + plan.height,
        savedPct: orig > 0 ? Math.max(0, Math.round((1 - st.size / orig) * 100)) + '%' : '' });
    } catch (e) { wx.showToast({ title: '压缩失败，换张图试试', icon: 'none' }); }
    this.setData({ busy: false });
  },
  save() { if (this.data.out) saveImage(this.data.out); },
  onShareAppMessage() { return { title: '图片压缩：本地处理，不上传', path: '/pages/image-compress/index' }; }
});
