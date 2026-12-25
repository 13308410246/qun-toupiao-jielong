const love = require('../../utils/love-tools.js');
const COUNT = 10;
Page({
  data: { stage: 'intro', idx: 0, total: COUNT, q: null, answers1: [], answers2: [], result: null, verdict: '', detail: [] },
  start() {
    const qs = love.QUESTIONS.slice().sort(() => Math.random() - 0.5).slice(0, COUNT);
    this.qs = qs;
    this.setData({ stage: 'p1', idx: 0, q: qs[0], answers1: [], answers2: [], result: null, detail: [] });
  },
  choose(e) {
    const v = Number(e.currentTarget.dataset.i);
    const stage = this.data.stage;
    const key = stage === 'p1' ? 'answers1' : 'answers2';
    const answers = this.data[key].concat([v]);
    const idx = this.data.idx + 1;
    if (idx < COUNT) { this.setData({ [key]: answers, idx, q: this.qs[idx] }); return; }
    if (stage === 'p1') { this.setData({ answers1: answers, stage: 'handoff' }); return; }
    const result = love.scoreMatch(this.data.answers1, answers);
    const detail = this.qs.map((q, i) => ({
      q: q.q, a1: q.options[this.data.answers1[i]], a2: q.options[answers[i]],
      same: this.data.answers1[i] === answers[i]
    }));
    this.setData({ answers2: answers, stage: 'result', result, verdict: love.verdict(result.percent), detail });
  },
  nextPlayer() { this.setData({ stage: 'p2', idx: 0, q: this.qs[0] }); },
  onShareAppMessage() { return { title: '有点用鸭：情侣默契小测', path: '/pages/couple-quiz/index' }; }
});
