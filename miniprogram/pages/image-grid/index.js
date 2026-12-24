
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
  data: { src: '', busy: false, cells: [] },
  async pick() {
    try {
      const files = await pickImages(1);
      this.setData({ src: files[0].tempFilePath, cells: [] });
      this._info = await imageInfo(files[0].tempFilePath);
    } catch (e) { if (!e.errMsg || e.errMsg.indexOf('cancel') < 0) wx.showToast({ title: '选图失败', icon: 'none' }); }
  },
  async cut() {
    if (!this.data.src || this.data.busy) return;
    this.setData({ busy: true });
    try {
      const plan = I.gridPlan(this._info.width, this._info.height);
      const canvas = await getCanvas('#c');
      const ctx = canvas.getContext('2d');
      const img = await loadImg(canvas, this.data.src);
      const outSize = Math.min(720, plan.cell);
      canvas.width = outSize; canvas.height = outSize;
      const cells = [];
      for (const cell of plan.cells) {
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, outSize, outSize);
        ctx.drawImage(img, cell.sx, cell.sy, cell.size, cell.size, 0, 0, outSize, outSize);
        cells.push(await exportCanvas(canvas, outSize, outSize, 0.92));
      }
      this.setData({ cells });
    } catch (e) { wx.showToast({ title: '切图失败，换张图试试', icon: 'none' }); }
    this.setData({ busy: false });
  },
  saveAll() {
    if (!this.data.cells.length) return;
    let done = 0;
    this.data.cells.forEach((p) => wx.saveImageToPhotosAlbum({ filePath: p,
      complete: () => { done++; if (done === 9) wx.showToast({ title: '9 张已保存，按顺序发朋友圈' }); } }));
  },
  onShareAppMessage() { return { title: '九宫格切图：一张图切九张发朋友圈', path: '/pages/image-grid/index' }; }
});
