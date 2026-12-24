const api = require('../../utils/api');

// 文字表情包：Canvas 本地生成图片，不上传服务器、不存储用户内容。
// 生成前文字先走后端内容安全检测接口（/content/check，只检测不存储）。
const TEMPLATES = [
  { name: '奶黄', bg: '#FFF3C4', color: '#7C4A03', stroke: '' },
  { name: '薄荷', bg: '#D1FAE5', color: '#065F46', stroke: '' },
  { name: '天蓝', bg: '#DBEAFE', color: '#1E40AF', stroke: '' },
  { name: '蜜桃', bg: '#FFE4E6', color: '#9F1239', stroke: '' },
  { name: '葡萄', bg: '#EDE9FE', color: '#5B21B6', stroke: '' },
  { name: '黑底白字', bg: '#1F2937', color: '#FFFFFF', stroke: '' },
  { name: '白底描边', bg: '#FFFFFF', color: '#111827', stroke: '#F59E0B' },
  { name: '喜庆红', bg: '#DC2626', color: '#FFF7ED', stroke: '' }
];
const FONT_SIZES = [56, 72, 92];

Page({
  data: {
    text: '', templates: TEMPLATES, tplIndex: 0,
    fontSizes: FONT_SIZES, fontIndex: 1,
    generated: false, generating: false, tempFilePath: ''
  },
  onText(e) { this.setData({ text: e.detail.value, generated: false, tempFilePath: '' }); },
  onTpl(e) { this.setData({ tplIndex: Number(e.currentTarget.dataset.i), generated: false, tempFilePath: '' }); },
  onFont(e) { this.setData({ fontIndex: Number(e.currentTarget.dataset.i), generated: false, tempFilePath: '' }); },
  generate() {
    const text = this.data.text.trim();
    if (!text) return wx.showToast({ title: '请先输入文字', icon: 'none' });
    if (this.data.generating) return;
    this.setData({ generating: true });
    // 先过内容安全检测，通过后才本地绘图
    api.request('POST', '/content/check', { text }).then(() => this.draw(text))
      .catch((e) => { this.setData({ generating: false }); api.toastError(e); });
  },
  draw(text) {
    const tpl = TEMPLATES[this.data.tplIndex];
    const fontSize = FONT_SIZES[this.data.fontIndex];
    const query = wx.createSelectorQuery();
    query.select('#emojiCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) {
        this.setData({ generating: false });
        return wx.showToast({ title: '画布初始化失败', icon: 'none' });
      }
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const size = 600;
      const dpr = (wx.getSystemInfoSync && wx.getSystemInfoSync().pixelRatio) || 2;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.scale(dpr, dpr);
      ctx.fillStyle = tpl.bg;
      ctx.fillRect(0, 0, size, size);
      ctx.font = 'bold ' + fontSize + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // 按宽度逐字换行
      const maxWidth = size - 80;
      const lines = [];
      let line = '';
      for (const ch of text) {
        if (ch === '\n') { lines.push(line); line = ''; continue; }
        if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ch; }
        else line += ch;
      }
      if (line) lines.push(line);
      // 文字多时自动缩小字号，避免超出画布被裁切
      let fitSize = fontSize;
      while (fitSize > 28 && lines.length * fitSize * 1.35 > size - 80) {
        fitSize -= 4;
        ctx.font = 'bold ' + fitSize + 'px sans-serif';
      }
      const lineHeight = fitSize * 1.35;
      const startY = size / 2 - (lines.length - 1) * lineHeight / 2;
      lines.forEach((l, i) => {
        const y = startY + i * lineHeight;
        if (tpl.stroke) {
          ctx.lineWidth = Math.max(4, fitSize / 10);
          ctx.strokeStyle = tpl.stroke;
          ctx.strokeText(l, size / 2, y);
        }
        ctx.fillStyle = tpl.color;
        ctx.fillText(l, size / 2, y);
      });
      wx.canvasToTempFilePath({
        canvas,
        success: (r) => this.setData({ generated: true, generating: false, tempFilePath: r.tempFilePath }),
        fail: () => {
          this.setData({ generating: false });
          wx.showToast({ title: '生成失败，请重试', icon: 'none' });
        }
      });
    });
  },
  save() {
    if (!this.data.generated || !this.data.tempFilePath) {
      return wx.showToast({ title: '请先生成表情包', icon: 'none' });
    }
    wx.saveImageToPhotosAlbum({
      filePath: this.data.tempFilePath,
      success: () => wx.showToast({ title: '已保存到相册' }),
      fail: (e) => {
        if (e && e.errMsg && e.errMsg.indexOf('auth') > -1) {
          wx.showModal({
            title: '需要相册权限', content: '保存图片需要相册权限，去设置里打开？',
            success: (r) => { if (r.confirm) wx.openSetting(); }
          });
        } else wx.showToast({ title: '保存失败', icon: 'none' });
      }
    });
  },
  onShareAppMessage() {
    const msg = { title: '文字表情包：打字就能做', path: '/pages/text-emoji/index' };
    if (this.data.generated && this.data.tempFilePath) msg.imageUrl = this.data.tempFilePath;
    return msg;
  }
});
