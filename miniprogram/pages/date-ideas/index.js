
const D = require('../../utils/date-ideas');
Page({
  data: { budgets: D.BUDGETS, scenes: D.SCENES, budget: 'low', scene: 'any', idea: null, poolCount: 0, rolling: false },
  onLoad() { this.refresh(); },
  refresh() { this.setData({ poolCount: D.filterIdeas(this.data.budget, this.data.scene).length }); },
  onBudget(e) { this.setData({ budget: e.currentTarget.dataset.k, idea: null }, () => this.refresh()); },
  onScene(e) { this.setData({ scene: e.currentTarget.dataset.k, idea: null }, () => this.refresh()); },
  draw() {
    if (this.data.rolling) return;
    const last = this.data.idea ? this.data.idea.title : '';
    if (!D.filterIdeas(this.data.budget, this.data.scene).length) {
      wx.showToast({ title: '这个组合暂时没灵感，放宽一点试试', icon: 'none' }); return;
    }
    this.setData({ rolling: true });
    let n = 0;
    const tick = () => {
      n++;
      this.setData({ idea: D.drawIdea(this.data.budget, this.data.scene, '') });
      if (n < 10) setTimeout(tick, 55 + n * 16);
      else this.setData({ idea: D.drawIdea(this.data.budget, this.data.scene, last), rolling: false });
    };
    tick();
  },
  sceneLabels(idea) {
    return idea.scenes.map((k) => { const s = D.SCENES.find((x) => x.key === k); return s ? s.label : k; }).join(' · ');
  },
  onShareAppMessage() { return { title: '约会灵感：今天去哪玩，抽一个', path: '/pages/date-ideas/index' }; }
});
