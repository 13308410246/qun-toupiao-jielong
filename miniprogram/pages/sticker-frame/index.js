const imgTools = require('../../utils/image-tools');
const api = require('../../utils/api');

// 贴纸边框：选图 → 选边框样式（可加一句话）→ Canvas 本地合成 → 保存相册。
// 图片不上传、不存储；配文生成前先过后端内容安全检测。
const STYLES = [
  { name: '奶黄圆角', bg: '#FFF3C4', accent: '#F5B301', text: '#7C4A03', pattern: 'dots' },
  { name: '薄荷波点', bg: '#D1FAE5', accent: '#34D399', text: '#065F46', pattern: 'dots' },
  { name: '天空条纹', bg: '#DBEAFE', accent: '#60A5FA', text: '#1E40AF', pattern: 'stripes' },
  { name: '蜜桃爱心', bg: '#FFE4E6', accent: '#FB7185', text: '#9F1239', pattern: 'hearts' },
  { name: '胶片黑白', bg: '#1F2937', accent: '#F9FAFB', text: '#F9FAFB', pattern: 'film' },
  { name: '喜庆红金', bg: '#DC2626', accent: '#FCD34D', text: '#FFF7ED', pattern: 'dots' }
];
const SIZE = 900;

Page({
  data: {
    styles: STYLES, styleIndex: 0, caption: '',
    photoPath: '', generating: false, generated: false, tempFilePath: ''
  },
  onLoad() { this.drawPreview(); },
  pickPhoto() {
    imgTools.choosePhoto().then((p) => {
      this.setData({ photoPath: p.path, generated: false, tempFilePath: '' }, () => this.drawPreview());
    }).catch((e) => { if (!imgTools.isCancel(e)) wx.showToast({ title: '选图失败', icon: 'none' }); });
  },
  onStyle(e) { this.setData({ styleIndex: Number(e.currentTarget.dataset.i), generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  onCaption(e) { this.setData({ caption: e.detail.value, generated: false, tempFilePath: '' }); },
  generate() {
    if (!this.data.photoPath) return wx.showToast({ title: '请先选一张图片', icon: 'none' });
    if (this.data.generating) return;
    this.setData({ generating: true });
    imgTools.checkText(this.data.caption)
      .then(() => this.drawPreview(true))
      .catch((e) => { this.setData({ generating: false }); api.toastError(e); });
  },
  drawPreview(exportFile) {
    const style = STYLES[this.data.styleIndex];
    const caption = this.data.caption.trim();
    imgTools.getCanvas(this, '#frameCanvas').then((canvas) => {
      const ctx = canvas.getContext('2d');
      canvas.width = SIZE; canvas.height = SIZE;
      // 边框底
      ctx.fillStyle = style.bg;
      ctx.fillRect(0, 0, SIZE, SIZE);
      this.drawPattern(ctx, style);
      const pad = 64;
      const bottom = caption ? 190 : 110;
      const ix = pad, iy = pad, iw = SIZE - pad * 2, ih = SIZE - pad - bottom;
      const finish = () => {
        if (caption) {
          ctx.font = 'bold 54px sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = style.text;
          let fs = 54;
          while (fs > 30 && ctx.measureText(caption).width > SIZE - 140) {
            fs -= 4; ctx.font = 'bold ' + fs + 'px sans-serif';
          }
          ctx.fillText(caption, SIZE / 2, SIZE - bottom / 2 - 8);
        }
        if (exportFile) {
          imgTools.canvasToFile(canvas).then((fp) => {
            this.setData({ generated: true, generating: false, tempFilePath: fp });
            wx.showToast({ title: '生成好了' });
          }).catch((e) => { this.setData({ generating: false }); wx.showToast({ title: e.message, icon: 'none' }); });
        }
      };
      const drawPlaceholder = () => {
        ctx.save();
        imgTools.roundRect(ctx, ix, iy, iw, ih, 36); ctx.clip();
        ctx.fillStyle = '#FFF9EE'; ctx.fillRect(ix, iy, iw, ih);
        ctx.font = '150px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🦆', SIZE / 2, iy + ih / 2 - 60);
        ctx.font = 'bold 44px sans-serif'; ctx.fillStyle = '#5A6B66';
        ctx.fillText('选一张照片放进来', SIZE / 2, iy + ih / 2 + 70);
        ctx.restore();
        finish();
      };
      if (!this.data.photoPath) return drawPlaceholder();
      imgTools.loadImage(canvas, this.data.photoPath).then((img) => {
        ctx.save();
        imgTools.roundRect(ctx, ix, iy, iw, ih, 36); ctx.clip();
        imgTools.drawCover(ctx, img, ix, iy, iw, ih);
        ctx.restore();
        ctx.strokeStyle = style.accent; ctx.lineWidth = 8;
        imgTools.roundRect(ctx, ix, iy, iw, ih, 36); ctx.stroke();
        finish();
      }).catch(() => { this.setData({ generating: false }); drawPlaceholder(); });
    }).catch(() => { this.setData({ generating: false }); });
  },
  drawPattern(ctx, style) {
    ctx.fillStyle = style.accent;
    ctx.globalAlpha = 0.55;
    if (style.pattern === 'dots') {
      for (let y = 36; y < SIZE; y += 92) {
        for (let x = 36 + ((y / 92) % 2) * 46; x < SIZE; x += 92) {
          ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (style.pattern === 'stripes') {
      ctx.save(); ctx.translate(SIZE / 2, SIZE / 2); ctx.rotate(-Math.PI / 5);
      for (let x = -SIZE; x < SIZE; x += 96) ctx.fillRect(x, -SIZE, 30, SIZE * 2);
      ctx.restore();
    } else if (style.pattern === 'hearts') {
      ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let y = 44; y < SIZE; y += 110) {
        for (let x = 44 + ((y / 110) % 2) * 55; x < SIZE; x += 110) ctx.fillText('♥', x, y);
      }
    } else if (style.pattern === 'film') {
      ctx.globalAlpha = 0.9;
      for (let y = 28; y < SIZE; y += 84) {
        imgTools.roundRect(ctx, 16, y, 34, 48, 8); ctx.fill();
        imgTools.roundRect(ctx, SIZE - 50, y, 34, 48, 8); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },
  save() {
    if (!this.data.generated || !this.data.tempFilePath) return wx.showToast({ title: '请先生成图片', icon: 'none' });
    imgTools.saveToAlbum(this.data.tempFilePath);
  },
  onShareAppMessage() {
    const msg = { title: '贴纸边框：给照片加个好看的框', path: '/pages/sticker-frame/index' };
    if (this.data.generated && this.data.tempFilePath) msg.imageUrl = this.data.tempFilePath;
    return msg;
  }
});
