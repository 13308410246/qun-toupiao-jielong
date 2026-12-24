const api = require('../../utils/api');

const COLORS = ['#F43F5E','#F59E0B','#10B981','#3B82F6','#8B5CF6','#EC4899','#14B8A6','#F97316','#6366F1','#84CC16'];
const DEFAULT_OPTIONS = ['火锅', '烧烤', '日料', '面条'];

function cleaned(options) { return options.map((s) => (s || '').trim()).filter(Boolean); }
function buildWheel(options) {
  const list = cleaned(options);
  const n = Math.max(list.length, 1);
  const seg = 360 / n;
  const fontSize = n <= 6 ? 30 : (n <= 10 ? 26 : 22);
  const segments = list.map((text, i) => ({
    text,
    color: COLORS[i % COLORS.length],
    angle: i * seg + seg / 2,
    fontSize
  }));
  const bg = list.length
    ? 'conic-gradient(' + segments.map((s, i) => s.color + ' ' + (i * seg) + 'deg ' + ((i + 1) * seg) + 'deg').join(', ') + ')'
    : '#EEF1F5';
  return { segments, wheelBg: bg };
}

Page({
  data: { options: DEFAULT_OPTIONS.slice(), segments: [], wheelBg: '#EEF1F5',
          rotation: 0, spinning: false, result: '', seed: '' },
  onLoad(q) {
    let options = DEFAULT_OPTIONS.slice();
    if (q.options) {
      try {
        const parsed = JSON.parse(decodeURIComponent(q.options));
        if (Array.isArray(parsed)) {
          const list = parsed.filter((s) => typeof s === 'string' && s.trim()).slice(0, 20);
          if (list.length >= 2) options = list;
        }
      } catch (e) { /* 参数不合法时用默认选项 */ }
    }
    this.setData(Object.assign({ options }, buildWheel(options)));
  },
  refresh(options) { this.setData(Object.assign({ options, result: '', seed: '' }, buildWheel(options))); },
  onOption(e){const o=this.data.options.slice();o[e.currentTarget.dataset.i]=e.detail.value;this.refresh(o);},
  addOption(){if(this.data.options.length<20)this.refresh(this.data.options.concat(''));
              else wx.showToast({title:'最多 20 个选项',icon:'none'});},
  delOption(e){if(this.data.options.length>2){const o=this.data.options.slice();o.splice(e.currentTarget.dataset.i,1);this.refresh(o);}
               else wx.showToast({title:'至少保留 2 个选项',icon:'none'});},
  spin() {
    if (this.data.spinning) return;
    const options = cleaned(this.data.options);
    if (options.length < 2) return wx.showToast({title:'至少填写 2 个选项',icon:'none'});
    this.setData({ spinning: true, result: '', seed: '' });
    api.request('POST', '/wheel/spin', { options }).then((d) => {
      const n = options.length;
      const seg = 360 / n;
      const center = d.index * seg + seg / 2;
      const jitter = (Math.random() * 2 - 1) * Math.max(seg / 2 - 6, 0);
      const desiredMod = ((-(center + jitter)) % 360 + 360) % 360;
      const currentMod = ((this.data.rotation % 360) + 360) % 360;
      const delta = ((desiredMod - currentMod) % 360 + 360) % 360;
      const rotation = this.data.rotation + 5 * 360 + delta;
      this.setData({ rotation });
      setTimeout(() => {
        this.setData({ spinning: false, result: d.option, seed: d.seed || '' });
      }, 3800);
    }).catch((e) => { this.setData({ spinning: false }); api.toastError(e); });
  },
  onShareAppMessage() {
    const options = cleaned(this.data.options);
    return {
      title: '决定转盘：选不出来就转一下',
      path: '/pages/wheel/index?options=' + encodeURIComponent(JSON.stringify(options))
    };
  }
});
