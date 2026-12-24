const imgTools = require('../../utils/image-tools');
const api = require('../../utils/api');

// 新年祝福图：选模板+祝福语（可自定义、可放照片）→ Canvas 本地生成 → 保存相册。
// 图片不上传、不存储；自定义文字生成前先过后端内容安全检测。
const TEMPLATES = [
  { name: '喜庆红金', bg: '#B91C1C', bg2: '#DC2626', accent: '#FCD34D', title: '#FFF7ED', text: '#FDE68A' },
  { name: '奶黄鸭鸭', bg: '#FFF3C4', bg2: '#FFE9A8', accent: '#F5B301', title: '#7C4A03', text: '#92400E' },
  { name: '深蓝星空', bg: '#1E3A8A', bg2: '#172554', accent: '#FCD34D', title: '#EFF6FF', text: '#BFDBFE' },
  { name: '薄荷清新', bg: '#ECFDF5', bg2: '#D1FAE5', accent: '#10B981', title: '#065F46', text: '#047857' }
];
const BLESSINGS = [
  '新年快乐，万事顺意',
  '恭喜发财，红包拿来',
  '身体健康，心想事成',
  '年年有余，岁岁平安',
  '马到成功，大吉大利',
  '新的一年，鸭鸭陪你一起冲'
];
const W = 750, H = 1000;

Page({
  data: {
    templates: TEMPLATES, tplIndex: 0,
    blessings: BLESSINGS, blessIndex: 0,
    custom: '', signature: '', photoPath: '',
    generating: false, generated: false, tempFilePath: ''
  },
  onLoad() { this.drawPreview(); },
  pickPhoto() {
    imgTools.choosePhoto().then((p) => {
      this.setData({ photoPath: p.path, generated: false, tempFilePath: '' }, () => this.drawPreview());
    }).catch((e) => { if (!imgTools.isCancel(e)) wx.showToast({ title: '选图失败', icon: 'none' }); });
  },
  clearPhoto() { this.setData({ photoPath: '', generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  onTpl(e) { this.setData({ tplIndex: Number(e.currentTarget.dataset.i), generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  onBless(e) { this.setData({ blessIndex: Number(e.currentTarget.dataset.i), generated: false, tempFilePath: '' }, () => this.drawPreview()); },
  onCustom(e) { this.setData({ custom: e.detail.value, generated: false, tempFilePath: '' }); },
  onSignature(e) { this.setData({ signature: e.detail.value, generated: false, tempFilePath: '' }); },
  blessingText() { return this.data.custom.trim() || BLESSINGS[this.data.blessIndex]; },
  generate() {
    if (this.data.generating) return;
    this.setData({ generating: true });
    const toCheck = [this.data.custom.trim(), this.data.signature.trim()].filter(Boolean).join(' ');
    imgTools.checkText(toCheck)
      .then(() => this.drawPreview(true))
      .catch((e) => { this.setData({ generating: false }); api.toastError(e); });
  },
  drawPreview(exportFile) {
    const tpl = TEMPLATES[this.data.tplIndex];
    const blessing = this.blessingText();
    const signature = this.data.signature.trim();
    imgTools.getCanvas(this, '#cardCanvas').then((canvas) => {
      const ctx = canvas.getContext('2d');
      canvas.width = W; canvas.height = H;
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, tpl.bg); grad.addColorStop(1, tpl.bg2);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      // 装饰圆点
      ctx.fillStyle = tpl.accent; ctx.globalAlpha = 0.5;
      for (let i = 0; i < 42; i++) {
        const x = (i * 173) % W, y = (i * 271) % H, r = 4 + (i % 4) * 3;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 内框
      ctx.strokeStyle = tpl.accent; ctx.lineWidth = 5;
      imgTools.roundRect(ctx, 36, 36, W - 72, H - 72, 36); ctx.stroke();
      // 标题
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '110px sans-serif';
      ctx.fillText('🧧', W / 2, 168);
      ctx.font = 'bold 92px sans-serif'; ctx.fillStyle = tpl.title;
      ctx.fillText('新年快乐', W / 2, 300);
      const finish = () => {
        // 祝福语
        ctx.font = 'bold 52px sans-serif'; ctx.fillStyle = tpl.text;
        const lines = imgTools.wrapText(ctx, blessing, W - 170).slice(0, 4);
        lines.forEach((l, i) => ctx.fillText(l, W / 2, 660 + i * 76));
        if (signature) {
          ctx.font = '40px sans-serif'; ctx.fillStyle = tpl.text;
          ctx.fillText('—— ' + signature, W / 2, H - 110);
        }
        if (exportFile) {
          imgTools.canvasToFile(canvas).then((fp) => {
            this.setData({ generated: true, generating: false, tempFilePath: fp });
            wx.showToast({ title: '生成好了' });
          }).catch((e) => { this.setData({ generating: false }); wx.showToast({ title: e.message, icon: 'none' }); });
        }
      };
      if (!this.data.photoPath) {
        ctx.font = '170px sans-serif';
        ctx.fillText('🦆', W / 2, 490);
        return finish();
      }
      imgTools.loadImage(canvas, this.data.photoPath).then((img) => {
        const cx = W / 2, cy = 490, r = 118;
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
        imgTools.drawCover(ctx, img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
        ctx.strokeStyle = tpl.accent; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        finish();
      }).catch(() => { this.setData({ generating: false }); finish(); });
    }).catch(() => { this.setData({ generating: false }); });
  },
  save() {
    if (!this.data.generated || !this.data.tempFilePath) return wx.showToast({ title: '请先生成图片', icon: 'none' });
    imgTools.saveToAlbum(this.data.tempFilePath);
  },
  onShareAppMessage() {
    const msg = { title: '新年祝福图：一键做一张发群里', path: '/pages/newyear-card/index' };
    if (this.data.generated && this.data.tempFilePath) msg.imageUrl = this.data.tempFilePath;
    return msg;
  }
});
