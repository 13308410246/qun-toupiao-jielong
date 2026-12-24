const api = require('../../utils/api');

// 真心话大冒险：题库在后端（自制干净版），不开放投稿；抽题走后端防连抽重复
Page({
  data: { kind: 'random', current: null, drawing: false },
  onLoad(q) {
    // 分享卡片带题目进来：直接展示该题，可继续换一题
    if (q.text && (q.kind === 'truth' || q.kind === 'dare')) {
      this.setData({
        kind: q.kind,
        current: { id: q.id || '', kind: q.kind, text: decodeURIComponent(q.text) }
      });
    }
  },
  onKind(e) { this.setData({ kind: e.currentTarget.dataset.kind }); },
  draw() {
    if (this.data.drawing) return;
    this.setData({ drawing: true });
    api.request('POST', '/truth-dare/draw', {
      kind: this.data.kind,
      exclude_id: this.data.current ? this.data.current.id : ''
    }).then((d) => {
      this.setData({ current: d, drawing: false });
    }).catch((e) => { this.setData({ drawing: false }); api.toastError(e); });
  },
  onShareAppMessage() {
    const cur = this.data.current;
    if (!cur) return { title: '真心话大冒险：群聚会来一题', path: '/pages/truth-dare/index' };
    return {
      title: (cur.kind === 'truth' ? '真心话：' : '大冒险：') + cur.text,
      path: '/pages/truth-dare/index?kind=' + cur.kind + '&id=' + cur.id
        + '&text=' + encodeURIComponent(cur.text)
    };
  }
});
