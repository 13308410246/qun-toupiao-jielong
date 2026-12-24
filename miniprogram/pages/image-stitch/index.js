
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
  data: { images: [], gap: 0, busy: false, out: '' },
  async pick() {
    try {
      const files = await pickImages(9);
      const images = [];
      for (const f of files) { const info = await imageInfo(f.tempFilePath); images.push({ src: f.tempFilePath, width: info.width, height: info.height }); }
      this.setData({ images: this.data.images.concat(images).slice(0, 9), out: '' });
    } catch (e) { if (!e.errMsg || e.errMsg.indexOf('cancel') < 0) wx.showToast({ title: '选图失败', icon: 'none' }); }
  },
  del(e) { const images = this.data.images.slice(); images.splice(e.currentTarget.dataset.i, 1); this.setData({ images, out: '' }); },
  onGap(e) { this.setData({ gap: Number(e.currentTarget.dataset.g), out: '' }); },
  async stitch() {
    if (this.data.images.length < 2 || this.data.busy) return;
    this.setData({ busy: true });
    try {
      const targetW = Math.min(1080, Math.max.apply(null, this.data.images.map((i) => i.width)));
      const plan = I.stitchPlan(this.data.images, targetW, this.data.gap);
      if (!plan || plan.height > 12000) throw new Error('too tall');
      const canvas = await getCanvas('#c'); canvas.width = plan.width; canvas.height = plan.height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, plan.width, plan.height);
      for (let i = 0; i < this.data.images.length; i++) {
        const img = await loadImg(canvas, this.data.images[i].src);
        ctx.drawImage(img, 0, plan.rows[i].y, plan.rows[i].width, plan.rows[i].height);
      }
      const out = await exportCanvas(canvas, plan.width, plan.height, 0.92);
      this.setData({ out });
    } catch (e) { wx.showToast({ title: '拼接失败，图片可能太长', icon: 'none' }); }
    this.setData({ busy: false });
  },
  save() { if (this.data.out) saveImage(this.data.out); },
  onShareAppMessage() { return { title: '长图拼接：多张图拼成长图，本地处理', path: '/pages/image-stitch/index' }; }
});
