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
module.exports = { compressPlan, stitchPlan, gridPlan, formatBytes };
