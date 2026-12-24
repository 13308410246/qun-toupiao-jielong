// 图片工具共享逻辑：选图、Canvas 本地绘制、保存相册。
// 图片只在手机本地处理，不上传服务器、不存储用户图片。

function choosePhoto() {
  return new Promise((resolve, reject) => {
    const onPath = (path) => {
      if (!path) return reject({ message: '没有选到图片' });
      wx.getImageInfo({
        src: path,
        success: (info) => resolve({ path, width: info.width, height: info.height }),
        fail: () => resolve({ path, width: 0, height: 0 })
      });
    };
    if (wx.chooseMedia) {
      wx.chooseMedia({
        count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['original'],
        success: (r) => onPath(r.tempFiles && r.tempFiles[0] && r.tempFiles[0].tempFilePath),
        fail: reject
      });
    } else {
      wx.chooseImage({
        count: 1, sourceType: ['album', 'camera'],
        success: (r) => onPath(r.tempFilePaths && r.tempFilePaths[0]),
        fail: reject
      });
    }
  });
}

function isCancel(e) {
  return !!(e && e.errMsg && e.errMsg.indexOf('cancel') > -1);
}

// 文字先过后端内容安全检测（/content/check，只检测不存储）；空文字直接通过
function checkText(text) {
  const t = (text || '').trim();
  if (!t) return Promise.resolve();
  return require('./api').request('POST', '/content/check', { text: t });
}

function getCanvas(page, selector) {
  return new Promise((resolve, reject) => {
    wx.createSelectorQuery().in(page).select(selector).fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) return reject({ message: '画布初始化失败' });
      resolve(res[0].node);
    });
  });
}

function loadImage(canvas, path) {
  return new Promise((resolve, reject) => {
    const img = canvas.createImage();
    img.onload = () => resolve(img);
    img.onerror = () => reject({ message: '图片读取失败，换一张试试' });
    img.src = path;
  });
}

// 把图片按 cover 方式填满目标矩形（居中裁切，不变形）
function drawCover(ctx, img, x, y, w, h) {
  const iw = img.width, ih = img.height;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale, dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 按宽度逐字换行，返回行数组
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const ch of String(text)) {
    if (ch === '\n') { lines.push(line); line = ''; continue; }
    if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ch; }
    else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}

function canvasToFile(canvas) {
  return new Promise((resolve, reject) => {
    wx.canvasToTempFilePath({
      canvas, fileType: 'jpg', quality: 0.92,
      success: (r) => resolve(r.tempFilePath),
      fail: () => reject({ message: '生成失败，请重试' })
    });
  });
}

function saveToAlbum(filePath) {
  wx.saveImageToPhotosAlbum({
    filePath,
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
}

// 纯逻辑：旋转+裁剪后的输出尺寸。ratio 为宽/高，0 表示原图比例。
function cropOutputSize(imgW, imgH, angleDeg, ratio, maxSide) {
  const rad = Math.abs(angleDeg) * Math.PI / 180;
  const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
  // 旋转后图片的外接框
  const bw = imgW * cos + imgH * sin;
  const bh = imgW * sin + imgH * cos;
  let w, h;
  if (!ratio) { w = bw; h = bh; }
  else if (bw / bh > ratio) { h = bh; w = bh * ratio; }
  else { w = bw; h = bw / ratio; }
  const cap = maxSide || 1600;
  const scale = Math.min(1, cap / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

// 本地图片工具几何计算（纯函数，可测）：压缩尺寸 / 长图拼接布局 / 九宫格切图
function compressPlan(width, height, maxSide) {
  if (!(width > 0) || !(height > 0) || !(maxSide > 0)) return null;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), scale };
}
function stitchPlan(images, targetWidth, gap) {
  if (!images || !images.length || !(targetWidth > 0)) return null;
  const g = Math.max(0, gap || 0);
  const rows = [];
  let y = 0;
  for (const im of images) {
    if (!(im.width > 0) || !(im.height > 0)) return null;
    const h = Math.round(targetWidth * im.height / im.width);
    rows.push({ y, width: targetWidth, height: h });
    y += h + g;
  }
  return { width: targetWidth, height: y - g, rows };
}
function gridPlan(width, height) {
  if (!(width > 0) || !(height > 0)) return null;
  const side = Math.min(width, height);
  const ox = Math.round((width - side) / 2);
  const oy = Math.round((height - side) / 2);
  const cell = Math.floor(side / 3);
  const cells = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    cells.push({ index: r * 3 + c, sx: ox + c * cell, sy: oy + r * cell, size: cell });
  }
  return { side, offsetX: ox, offsetY: oy, cell, cells };
}
function formatBytes(n) {
  if (!(n >= 0)) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

module.exports = {
  choosePhoto, isCancel, checkText, getCanvas, loadImage,
  drawCover, roundRect, wrapText, canvasToFile, saveToAlbum, cropOutputSize,
  compressPlan, stitchPlan, gridPlan, formatBytes
};
