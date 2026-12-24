const imgTools = require('../../utils/image-tools');

// 图片旋转裁剪：选图 → 旋转角度 + 裁剪比例 → Canvas 本地处理 → 保存相册。
// 图片不上传、不存储。居中裁剪，比例外的内容会被裁掉。
const RATIOS = [
  { name: '原图', value: 0 },
  { name: '1:1', value: 1 },
  { name: '4:3', value: 4 / 3 },
  { name: '3:4', value: 3 / 4 },
  { name: '16:9', value: 16 / 9 },
  { name: '9:16', value: 9 / 16 }
];

Page({
  data: {
    ratios: RATIOS, ratioIndex: 0,
    angle: 0, fineAngle: 0,
    photoPath: '', photoW: 0, photoH: 0,
    outText: '', canvasStyle: '', generating: false, generated: false, tempFilePath: ''
  },
  onLoad() { this.drawPreview(); },
  totalAngle() { return this.data.angle + this.data.fineAngle; },
  pickPhoto() {
    imgTools.choosePhoto().then((p) => {
      this.setData({ photoPath: p.path, photoW: p.width, photoH: p.height, generated: false, tempFilePath: '' },
        () => this.drawPreview());
    }).catch((e) => { if (!imgTools.isCancel(e)) wx.showToast({ title: '选图失败', icon: 'none' }); });
  },
  rotateLeft() { this.setData({ angle: (this.data.angle + 270) % 360, generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  rotateRight() { this.setData({ angle: (this.data.angle + 90) % 360, generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  onFine(e) { this.setData({ fineAngle: e.detail.value, generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  onRatio(e) { this.setData({ ratioIndex: Number(e.currentTarget.dataset.i), generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  generate() {
    if (!this.data.photoPath) return wx.showToast({ title: '请先选一张图片', icon: 'none' });
    if (this.data.generating) return;
    this.setData({ generating: true });
    this.drawPreview(true);
  },
  drawPreview(exportFile) {
    const ratio = RATIOS[this.data.ratioIndex].value;
    const angle = this.totalAngle();
    imgTools.getCanvas(this, '#cropCanvas').then((canvas) => {
      const ctx = canvas.getContext('2d');
      const placeholder = () => {
        canvas.width = 800; canvas.height = 600;
        ctx.fillStyle = '#FFF9EE'; ctx.fillRect(0, 0, 800, 600);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '140px sans-serif'; ctx.fillText('🦆', 400, 240);
        ctx.font = 'bold 42px sans-serif'; ctx.fillStyle = '#5A6B66';
        ctx.fillText('选一张照片开始旋转裁剪', 400, 390);
        this.setData({ outText: '' });
      };
      if (!this.data.photoPath) return placeholder();
      imgTools.loadImage(canvas, this.data.photoPath).then((img) => {
        const iw = img.width, ih = img.height;
        const out = imgTools.cropOutputSize(iw, ih, angle, ratio, 1600);
        canvas.width = out.width; canvas.height = out.height;
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, out.width, out.height);
        // 把原图按输出比例缩放后旋转绘制，超出画布的部分自然被裁掉（居中裁剪）
        const rad = angle * Math.PI / 180;
        const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
        const bw = iw * cos + ih * sin, bh = iw * sin + ih * cos;
        const scale = Math.max(out.width / bw, out.height / bh);
        ctx.save();
        ctx.translate(out.width / 2, out.height / 2);
        ctx.rotate(rad);
        ctx.scale(scale, scale);
        ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
        ctx.restore();
        this.setData({ canvasStyle: 'width:' + Math.round(600 * Math.min(1, out.width / out.height)) + 'rpx;height:' + Math.round(600 * Math.min(1, out.height / out.width)) + 'rpx;', outText: '输出尺寸 ' + out.width + ' × ' + out.height + '，旋转 ' + angle + '°' });
        if (exportFile) {
          imgTools.canvasToFile(canvas).then((fp) => {
            this.setData({ generated: true, generating: false, tempFilePath: fp });
            wx.showToast({ title: '生成好了' });
          }).catch((e) => { this.setData({ generating: false }); wx.showToast({ title: e.message, icon: 'none' }); });
        }
      }).catch(() => { this.setData({ generating: false }); placeholder(); });
    }).catch(() => { this.setData({ generating: false }); });
  },
  save() {
    if (!this.data.generated || !this.data.tempFilePath) return wx.showToast({ title: '请先生成图片', icon: 'none' });
    imgTools.saveToAlbum(this.data.tempFilePath);
  },
  onShareAppMessage() {
    const msg = { title: '图片旋转裁剪：本地处理不上传', path: '/pages/rotate-crop/index' };
    if (this.data.generated && this.data.tempFilePath) msg.imageUrl = this.data.tempFilePath;
    return msg;
  }
});
