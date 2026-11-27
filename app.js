(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const play = v => { const p = v.play(); if (p) p.catch(() => {}); };
// 进入视口时只触发一次
const once = (el, fn, th = 0.35) => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); if (!document.body.classList.contains('present')) fn(); } }, { threshold: th }); o.observe(el); };

/* ---------- 主题 ---------- */
const root = document.documentElement;
if (store.get('theme') === 'light') root.dataset.theme = 'light';
$('#btn-theme').onclick = () => { const l = root.dataset.theme === 'light'; if (l) delete root.dataset.theme; else root.dataset.theme = 'light'; store.set('theme', l ? 'dark' : 'light'); };

/* ---------- 导航点、进度条、入场动画 ---------- */
const sections = $$('section');
const dots = $('#dots');
sections.forEach(s => { const a = document.createElement('a'); a.href = '#' + s.id; a.innerHTML = `<span>${s.dataset.title}</span>`; a.setAttribute('aria-label', s.dataset.title); dots.appendChild(a); });
let cur = 0;
const secObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const nc = sections.indexOf(e.target); if (nc !== cur) { cur = nc; onSlide(); } $$('a', dots).forEach((a, i) => a.classList.toggle('on', i === cur)); hud(); } }), { rootMargin: '-45% 0px -45% 0px' });
sections.forEach(s => secObs.observe(s));
addEventListener('scroll', () => { const h = document.documentElement; $('#progress').style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%'; }, { passive: true });
const rvObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rvObs.unobserve(e.target); } }), { threshold: 0.12 });
$$('section:not(#hero) .wrap > *').forEach(el => { el.classList.add('rv'); rvObs.observe(el); });

/* ---------- 封面数字 ---------- */
$$('[data-count]').forEach(b => { const n = +b.dataset.count, t0 = performance.now() + 1100; (function f(t) { const k = Math.min(1, Math.max(0, (t - t0) / 1200)); b.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(performance.now()); });

/* ---------- 总流程 ---------- */
const JR = [
  { h: '想法', p: '先用一句话说清要拍什么。' },
  { h: '分镜', p: '拆成镜头：景别、运镜、时长。' },
  { h: '关键帧', p: '先出一张图，把画面定住。' },
  { h: '生视频', p: '让这张图动起来。' },
  { h: '检查', p: '每秒抽一帧，逐帧看。' },
  { h: '成片', p: '剪进时间线，配声音和字幕。' }
];
let jr = -1, jrPlaying = true, jrTimer = 0, typeTimer = 0;
const IDEA = '金兵铁骑踏雪南下，水墨风。';
function setStep(i) {
  jr = (i + JR.length) % JR.length;
  $$('.st').forEach((b, k) => { b.classList.toggle('on', k === jr); b.classList.toggle('done', k < jr); });
  $('#track-fill').style.width = (jr / (JR.length - 1) * 100) + '%';
  $$('.jr-pane').forEach(p => p.classList.toggle('on', +p.dataset.i === jr));
  const d = JR[jr]; $('#jr-h').textContent = d.h; $('#jr-p').textContent = d.p;
  clearInterval(typeTimer);
  if (jr === 0) { let n = 0; const el = $('#idea-text'); el.textContent = ''; typeTimer = setInterval(() => { el.textContent = IDEA.slice(0, ++n); if (n >= IDEA.length) clearInterval(typeTimer); }, 110); }
  const v = $('.jr-pane[data-i="3"] video'); if (jr === 3) { v.currentTime = 0; play(v); } else v.pause();
  schedule();
}
function schedule() { clearTimeout(jrTimer); if (jrPlaying && jrVisible && !document.body.classList.contains('present')) jrTimer = setTimeout(() => setStep(jr + 1), jr === 3 ? 5600 : 4200); }
let jrVisible = false;
new IntersectionObserver(es => { jrVisible = es[0].isIntersecting; if (jrVisible && jr < 0) setStep(0); else schedule(); }, { threshold: 0.3 }).observe($('#journey'));
$$('.st').forEach(b => b.onclick = () => setStep(+b.dataset.i));
$('#jr-prev').onclick = () => setStep(jr - 1);
$('#jr-next').onclick = () => setStep(jr + 1);
$('#jr-play').onclick = e => { jrPlaying = !jrPlaying; e.currentTarget.textContent = jrPlaying ? '❚❚ 暂停' : '▶ 自动播放'; schedule(); };

/* ---------- ComfyUI 节点图 ---------- */
const graph = $('#graph'), wires = $('#wires');
const WIRES = [['n-img', 'n-h3', 'r', 'l'], ['n-unet', 'n-lora', 'r', 'l'], ['n-lora', 'n-samp', 'r', 'l', .5, .78], ['n-h3', 'n-samp', 'r', 'l', .5, .3], ['n-samp', 'n-vae', 'b', 't'], ['n-vae', 'n-save', 'r', 'l', .5, .6]];
function anchor(id, side, f = .5) {
  const g = graph.getBoundingClientRect(), r = $('#' + id).getBoundingClientRect();
  const x = side === 'l' ? r.left : side === 'r' ? r.right : r.left + r.width * f;
  const y = side === 't' ? r.top : side === 'b' ? r.bottom : r.top + r.height * f;
  return [(x - g.left) / g.width * 1000, (y - g.top) / g.height * 430];
}
function drawWires() {
  if (!graph.offsetWidth) return;
  wires.innerHTML = WIRES.map(([a, b, sa, sb, fa, fb], i) => {
    const [x1, y1] = anchor(a, sa, fa), [x2, y2] = anchor(b, sb, fb);
    const d = (sa === 'b') ? `M${x1},${y1} C${x1},${y1 + 30} ${x2},${y2 - 30} ${x2},${y2}` : `M${x1},${y1} C${x1 + 60},${y1} ${x2 - 60},${y2} ${x2},${y2}`;
    return `<path d="${d}" data-w="${i}" class="${flowing.has(i) ? 'flow' : ''}"/>`;
  }).join('');
}
const flowing = new Set();
const flow = i => { flowing.add(i); const p = $(`[data-w="${i}"]`, wires); if (p) p.classList.add('flow'); };
new ResizeObserver(drawWires).observe(graph);
// 噪点 → 画面
const cv = $('#noise'), cx = cv.getContext('2d', { willReadFrequently: true });
const src = new Image(); src.src = 'k_tieqi.jpg';
function drawNoise(level) {
  if (src.complete && src.naturalWidth) cx.drawImage(src, 0, 0, cv.width, cv.height); else { cx.fillStyle = '#777'; cx.fillRect(0, 0, cv.width, cv.height); }
  if (level <= 0) return;
  try {
    const im = cx.getImageData(0, 0, cv.width, cv.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = Math.random() * 255; d[i] += (n - d[i]) * level; d[i + 1] += (n - d[i + 1]) * level; d[i + 2] += (n - d[i + 2]) * level; }
    cx.putImageData(im, 0, 0);
  } catch (e) {}
}
src.onload = () => drawNoise(1);
let running = false;
const st = (id, c) => { const n = $('#' + id); n.classList.remove('run', 'done'); if (c) n.classList.add(c); };
async function node(id, ms) { st(id, 'run'); await sleep(ms); st(id, 'done'); }
async function runGraph() {
  if (running) return; running = true;
  const status = $('#g-status'), btn = $('#g-run'); btn.disabled = true; btn.textContent = '运行中…';
  ['n-img', 'n-unet', 'n-lora', 'n-h3', 'n-samp', 'n-vae', 'n-save'].forEach(id => st(id));
  flowing.clear(); drawWires(); drawNoise(1);
  $$('.steps i').forEach(i => i.classList.remove('on')); $('#samp-t').textContent = '等待中'; $('#save-t').textContent = '还没有结果';
  const sv = $('#n-save video'); sv.pause(); sv.currentTime = 0;
  status.textContent = '读取首帧图…'; await node('n-img', 600); flow(0);
  status.textContent = '加载视频大模型…'; await node('n-unet', 800); flow(1);
  status.textContent = '挂上 4 步加速 LoRA…'; await node('n-lora', 600); flow(2);
  status.textContent = '读懂提示词和首帧…'; await node('n-h3', 800); flow(3);
  st('n-samp', 'run');
  for (let s = 1; s <= 4; s++) {
    status.textContent = `采样第 ${s} / 4 步：从噪点里“擦”出画面`; $('#samp-t').textContent = `第 ${s} / 4 步`;
    const from = 1 - (s - 1) / 4, to = 1 - s / 4, t0 = performance.now();
    await new Promise(res => (function f(t) { const k = Math.min(1, (t - t0) / 850); drawNoise((from + (to - from) * k) * .92); k < 1 ? requestAnimationFrame(f) : res(); })(t0));
    $$('.steps i')[s - 1].classList.add('on');
  }
  drawNoise(0); st('n-samp', 'done'); $('#samp-t').textContent = '4 步完成'; flow(4);
  status.textContent = '把压缩画面还原成像素…'; await node('n-vae', 700); flow(5);
  st('n-save', 'done'); play(sv); $('#save-t').textContent = '5 秒视频已保存';
  status.textContent = '完成！真实耗时约 145 秒，这里是快放。';
  btn.disabled = false; btn.textContent = '↻ 再运行一次'; running = false;
}
$('#g-run').onclick = runGraph;
const gReal = $('#g-real');
$$('#g-seg button').forEach(b => b.onclick = () => {
  const real = b.dataset.v === 'real';
  $$('#g-seg button').forEach(x => x.classList.toggle('on', x === b));
  $('.graph-scroll').hidden = real; $('.graph-bar').hidden = real; gReal.hidden = !real;
  if (real) { gReal.classList.remove('pop'); void gReal.offsetWidth; gReal.classList.add('pop'); } else drawWires();
});
gReal.onclick = () => openLb('<img src="ui_comfy.jpg" alt="ComfyUI 里的真实工作流">');
once(graph, runGraph, 0.5);

/* ---------- 远端显卡 ---------- */
const farm = $('#farm'), rack = $('#rack'), flyBox = $('#fly'), flog = $('#f-log');
const MS = [['机器 01', '5060 Ti · 16G', 1], ['机器 02', '5060 Ti · 16G', 1], ['机器 03 · 卡 0', '双卡之一', 1], ['机器 03 · 卡 1', '双卡之一', 1], ['机器 04', '3070 · 较慢', .6], ['机器 05', '5060 Ti · 16G', 1]]
  .map(([n, g, sp]) => ({ n, g, sp, on: true, q: 0, coming: 0, cur: false, prog: 0 }));
let doneN = 0;
MS.forEach(m => {
  const el = document.createElement('div'); el.className = 'mc';
  el.innerHTML = `<div class="mc-h"><span>${m.n}<br><small>${m.g}</small></span><i></i></div><div class="mc-bar"><b></b></div><div class="mc-q"></div>`;
  rack.appendChild(el); m.el = el; m.bar = $('.mc-bar b', el); m.qel = $('.mc-q', el);
});
const load = m => m.q + m.coming + (m.cur ? 1 : 0);
function paint(m) {
  m.el.classList.toggle('off', !m.on); m.el.classList.toggle('busy', m.on && m.cur);
  m.bar.style.width = (m.cur ? m.prog : 0) + '%';
  m.qel.innerHTML = !m.on ? '离线' : (m.q ? '排队 ' + '<u></u>'.repeat(m.q) : (m.cur ? '生成中…' : '空闲'));
}
function flyDot(a, b, cls, cb) {
  const f = farm.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), k = f.width / farm.offsetWidth || 1;
  const p = r => [(r.left - f.left + r.width / 2) / k - 8, (r.top - f.top + r.height / 2) / k - 8];
  const [x1, y1] = p(ra), [x2, y2] = p(rb), d = document.createElement('b');
  if (cls) d.className = cls; d.style.transform = `translate(${x1}px,${y1}px)`; flyBox.appendChild(d);
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transform = `translate(${x2}px,${y2}px)`; }));
  setTimeout(() => { d.remove(); cb && cb(); }, 720);
}
function dispatch(fromEl) {
  const ok = MS.filter(m => m.on); if (!ok.length) return false;
  const m = ok.reduce((a, b) => (load(b) / b.sp < load(a) / a.sp ? b : a));
  m.coming++; flyDot(fromEl, m.el, '', () => { m.coming--; if (m.on) { m.q++; paint(m); } else dispatch(m.el); });
  return true;
}
const lap = $('.lap-screen');
$('#f-add').onclick = async () => { flog.textContent = '6 个任务一次交上去，各自找最早能出结果的机器。'; for (let i = 0; i < 6; i++) { dispatch(lap); await sleep(170); } };
$('#f-kill').onclick = () => {
  const ok = MS.filter(m => m.on);
  if (ok.length <= 1) { flog.textContent = '只剩一台了，再拔就没法干活了。点“重置”恢复。'; return; }
  const m = ok.reduce((a, b) => (load(b) > load(a) ? b : a)); const n = m.q + (m.cur ? 1 : 0);
  m.on = false; m.q = 0; m.cur = false; m.prog = 0; paint(m);
  for (let i = 0; i < n; i++) setTimeout(() => dispatch(m.el), i * 150);
  flog.textContent = n ? `${m.n} 掉线了：它身上的 ${n} 个任务自动改派给别的机器。` : `${m.n} 掉线了，它正好空着，不影响别人。`;
};
$('#f-reset').onclick = () => { MS.forEach(m => { Object.assign(m, { on: true, q: 0, coming: 0, cur: false, prog: 0 }); paint(m); }); doneN = 0; $('#done-n').textContent = 0; flog.textContent = '已重置。'; };
setInterval(() => MS.forEach(m => {
  if (!m.on) return;
  if (!m.cur && m.q) { m.q--; m.cur = true; m.prog = 0; }
  if (m.cur) { m.prog += 1.7 * m.sp; if (m.prog >= 100) { m.cur = false; flyDot(m.el, lap, 'back', () => { $('#done-n').textContent = ++doneN; }); } }
  paint(m);
}), 60);
MS.forEach(paint);
once(farm, () => $('#f-add').click(), 0.5);

/* ---------- AI 工坊演示 ---------- */
const MODES = [
  ['视频', '首帧生视频', '给一张图当第一帧，按提示词动起来。最常用。'], ['视频', '首尾帧生视频', '给开头和结尾两张图，生成中间的过渡。'], ['视频', '文字生视频', '只写提示词直接出视频。画面不可控，建议先出图。'], ['视频', '参考图生视频', '给 1~4 张参考图（人物、服装、场景），慢 4~5 倍。'],
  ['图片', 'H3 文生图', '用视频模型出一张图，和后面生视频的质感最搭。'], ['图片', '多图编辑', '给几张参考图：换装、合影、换背景、保持人脸。'], ['图片', '千问文生图', '中文理解好，能在图里写中文字。'], ['图片', '千问改图', '在原图上按文字改：去掉东西、改颜色、换背景。'],
  ['放大', '图片放大', '几秒一张，不改内容。'], ['放大', '视频放大', '把视频变清晰，保留原声音。'], ['放大', '精细放大', '逐块重画补细节，效果最好但很慢。'],
  ['配音', '配音克隆', '传一段 5~15 秒人声，输入文字，用这个声音念出来。']
];
const app = $('#app'), modesEl = $('#app-modes'), cursor = $('#cursor');
let lastG = '';
MODES.forEach(([g, n, d], i) => {
  if (g !== lastG) { const s = document.createElement('small'); s.textContent = g; modesEl.appendChild(s); lastG = g; }
  const b = document.createElement('button'); b.textContent = n; b.onclick = () => pickMode(i); modesEl.appendChild(b);
});
function pickMode(i) { $$('button', modesEl).forEach((b, k) => b.classList.toggle('on', k === i)); $('#app-desc').textContent = MODES[i][2]; }
let demoId = 0;
async function moveTo(el, id) {
  const a = app.getBoundingClientRect(), r = el.getBoundingClientRect(), k = a.width / app.offsetWidth || 1;
  cursor.style.transform = `translate(${(r.left - a.left + r.width / 2) / k}px,${(r.top - a.top + r.height / 2) / k}px)`;
  await sleep(900); if (id !== demoId) throw 0;
}
async function press(el, id) { await moveTo(el, id); el.classList.add('press'); await sleep(160); el.classList.remove('press'); }
async function demo() {
  const id = ++demoId, cap = $('#app-cap'), job = $('#job'), drop = $('#app-drop'), typed = $('#app-typed'), jv = $('#job-thumb video');
  const step = async ms => { await sleep(ms); if (id !== demoId) throw 0; };
  try {
    job.className = 'job'; $('#job-t').textContent = '还没有任务'; $('#job-s').textContent = '提交后会出现在这里'; $('#job-bar').style.width = 0;
    drop.classList.remove('has'); drop.style.backgroundImage = ''; typed.textContent = ''; $('#app-machine b').textContent = '自动'; jv.pause();
    pickMode(4); cursor.style.transform = 'translate(40px,300px)'; await step(500);
    cap.textContent = '① 选模式：首帧生视频'; await moveTo($$('button', modesEl)[0], id); pickMode(0); await step(500);
    cap.textContent = '② 放一张首帧图'; await moveTo(drop, id); drop.style.backgroundImage = 'url(k_tieqi.jpg)'; drop.classList.add('has'); await step(600);
    cap.textContent = '③ 写一句话：怎么动、镜头怎么走'; await moveTo($('#app-prompt'), id);
    const text = '金兵铁骑自右向左奔袭，战旗翻卷，大雪纷飞，镜头横向跟拍';
    for (let i = 1; i <= text.length; i++) { typed.textContent = text.slice(0, i); await step(55); }
    cap.textContent = '④ 机器选“自动”，点生成'; await press($('#app-go'), id);
    job.classList.add('live'); $('#job-t').textContent = '首帧生视频 · 720p 5 秒'; $('#job-s').textContent = '排队中 · 前面还有 1 个'; $('#app-machine b').textContent = '自动 → 机器 03 · 卡 1'; await step(1300);
    cap.textContent = '⑤ 实时进度，预计还要多久';
    for (let p = 0; p <= 100; p += 2) { $('#job-bar').style.width = p + '%'; $('#job-s').textContent = `生成中 ${p}% · 预计还要 ${Math.max(1, Math.round((100 - p) * 1.45))} 秒`; await step(55); }
    job.classList.add('ok'); play(jv); $('#job-s').textContent = '完成 · 用时 2 分 25 秒'; cap.textContent = '⑥ 出片了，直接预览、下载'; await step(2600);
    cap.textContent = '⑦ 接力续拍：最后一帧变成下一条的首帧'; await press($('#job-relay'), id);
    drop.style.backgroundImage = 'url(tieqi_last.jpg)'; typed.textContent = ''; await step(400);
    cap.textContent = '演示结束。左边 12 种模式可以点点看。';
  } catch (e) {}
}
$('#app-replay').onclick = demo;
once(app, demo, 0.45);

/* ---------- 翻车对比、翻牌 ---------- */
$('#vs-play').onclick = () => $$('.vs video').forEach(v => { v.currentTime = 0; play(v); });

/* ---------- 作品：3D 胶片转盘 ---------- */
const GAL = [
  ['k_scroll.jpg', '开场长图'], ['v_tieqi', '铁骑压境'], ['v_huidao', '挥刀攻城'], ['v_eye', '灾民到龙女眼睛'], ['k_eye.jpg', '龙女眼睛特写'],
  ['v_dragon', '龙女吐息'], ['v_exam', '现代考场'], ['v_energy', '能源基地'], ['k_energy.jpg', '能源基地 · 关键帧']
];
const reel = $('#reel'), reelWrap = reel.parentElement;
let rAng = 0, rDrag = false, rMoved = 0, rLast = 0, rVel = -0.12;
const rItems = GAL.map(([f, n], i) => {
  const vid = !f.endsWith('.jpg'), d = document.createElement('div'); d.className = 'reel-item'; d.dataset.i = i;
  d.innerHTML = `<img src="${vid ? f + '.jpg' : f}" alt="${n}" draggable="false">` + (vid ? '<em>▶ 视频</em>' : '') + `<span>${n}</span>`;
  reel.appendChild(d); return d;
});
function layReel() { const w = rItems[0].offsetWidth; if (!w) return; const R = Math.round(w / 2 / Math.tan(Math.PI / rItems.length)) + 26; rItems.forEach((d, i) => { d.style.transform = `rotateY(${i * 360 / rItems.length}deg) translateZ(${R}px)`; }); reel.style.setProperty('--R', R + 'px'); }
layReel(); addEventListener('resize', layReel); new ResizeObserver(layReel).observe(reelWrap);
reelWrap.addEventListener('pointerdown', e => { rDrag = true; rMoved = 0; rLast = e.clientX; reelWrap.setPointerCapture(e.pointerId); });
reelWrap.addEventListener('pointermove', e => { if (!rDrag) return; const dx = e.clientX - rLast; rLast = e.clientX; rMoved += Math.abs(dx); rAng += dx * .25; rVel = dx * .08; });
reelWrap.addEventListener('pointerup', e => {
  rDrag = false; if (rMoved > 6) return;
  const hit = document.elementFromPoint(e.clientX, e.clientY), it = hit && hit.closest('.reel-item'); if (!it) return;
  const [f, n] = GAL[+it.dataset.i], vid = !f.endsWith('.jpg');
  openLb(vid ? `<video src="${f}.mp4" controls autoplay loop playsinline></video>` : `<img src="${f}" alt="${n}">`);
});
let reelVis = false; new IntersectionObserver(e => { reelVis = e[0].isIntersecting; }).observe(reelWrap);
(function spin() { requestAnimationFrame(spin); if (!reelVis || document.hidden) return; if (!rDrag) { rAng += rVel; rVel += (-0.12 - rVel) * .02; } reel.style.transform = `translateZ(calc(var(--R, 400px) * -1)) rotateY(${rAng}deg)`; })();

/* ---------- 大图 ---------- */
const lb = $('#lightbox');
function openLb(html) { $('#lb-in').innerHTML = html; lb.hidden = false; }
function closeLb() { lb.hidden = true; $('#lb-in').innerHTML = ''; }
lb.onclick = e => { if (e.target === lb || e.target.id === 'lb-x') closeLb(); };

/* ---------- 讲解模式 ---------- */
let present = false;
function hud() { if (present) { $('#hud-text').textContent = `${cur + 1} / ${sections.length} · ${sections[cur].dataset.title}`; hudSteps(); } }
function setPresent(on) {
  present = on; stepIdx = 0; document.body.classList.toggle('present', on); document.documentElement.classList.toggle('present', on); if (!on) document.body.classList.remove('idle'); fitSlides(); $('#hud').hidden = !on; $('#btn-present').textContent = on ? '✕' : '▶'; hud();
  if (on) { const r = document.documentElement.requestFullscreen; if (r) r.call(document.documentElement).catch(() => {}); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setTimeout(() => sections[cur].scrollIntoView(), 80);
}
$('#btn-present').onclick = () => setPresent(!present);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && present) setPresent(false); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!lb.hidden) closeLb(); else if (present) setPresent(false); return; }
  if (!present || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const go = d => { e.preventDefault(); flip(d); };
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) go(1);
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) go(-1);
});

/* ---------- 图片：积木生图 ---------- */
const PRE = [
  ['水墨 · 战场', '水墨写意，大片留白', '铁骑在雪原上奔袭，红黑战旗', '超宽画幅，大远景', 'k_tieqi.jpg'],
  ['水墨 · 特写', '水墨淡彩，细腻线条', '一只眼睛，瞳孔里映着洪水', '超近特写', 'k_eye.jpg'],
  ['水墨 · 长卷', '水墨长卷，苍茫厚重', '洪水、长堤，远处是现代城市', '3 比 1 横幅', 'k_scroll.jpg'],
  ['写实 · 航拍', '写实摄影，清晨的光', '海边的能源基地：风机、光伏、电厂', '高空俯瞰，大景别', 'k_energy.jpg']
];
const frame = $('#frame'), tImg = $('#t2i-img');
let genId = 0;
async function gen(i) {
  const id = ++genId, p = PRE[i];
  $$('#presets button').forEach((b, k) => b.classList.toggle('on', k === i));
  frame.classList.remove('show', 'busy'); $('#t2i-chip').textContent = '读提示词…';
  const blks = $$('.blk');
  blks.forEach(b => b.classList.remove('in'));
  await sleep(60);
  for (let k = 0; k < 3; k++) { if (id !== genId) return; $('span', blks[k]).textContent = p[k + 1]; blks[k].classList.add('in'); await sleep(380); }
  if (id !== genId) return;
  frame.classList.add('busy'); $('#t2i-chip').textContent = '生成中…';
  await new Promise(r => { tImg.onload = r; tImg.onerror = r; tImg.src = p[4]; if (tImg.complete) r(); });
  await sleep(700); if (id !== genId) return;
  frame.classList.remove('busy'); void frame.offsetWidth; frame.classList.add('show'); $('#t2i-chip').textContent = '生成完成';
}
PRE.forEach((p, i) => { const b = document.createElement('button'); b.textContent = p[0]; b.onclick = () => gen(i); $('#presets').appendChild(b); });
once(frame, () => gen(0), 0.4);

/* ---------- 图片：改图对比滑块 ---------- */
const cmp = $('#cmp'), cmpTop = $('#cmp-top'), cmpBar = $('#cmp-bar');
function setCmp(x) { x = Math.max(4, Math.min(96, x)); cmpTop.style.clipPath = `inset(0 ${100 - x}% 0 0)`; cmpBar.style.left = x + '%'; }
let dragging = false, cmpTouched = false;
const cmpMove = e => { const r = cmp.getBoundingClientRect(); setCmp((e.clientX - r.left) / r.width * 100); };
cmp.addEventListener('pointerdown', e => { dragging = true; cmpTouched = true; cmp.setPointerCapture(e.pointerId); cmpMove(e); });
cmp.addEventListener('pointermove', e => { if (dragging) cmpMove(e); });
cmp.addEventListener('pointerup', () => { dragging = false; });
setCmp(96);
once(cmp, () => { const t0 = performance.now(); (function f(t) { if (cmpTouched) return; const k = Math.min(1, (t - t0) / 2400); setCmp(96 - 46 * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0); }, 0.6);

/* ---------- AI 智能体 ---------- */
const AG = [
  ['📖', '读规矩', '先读人写好的做事规矩', '', '读规矩：出图用什么、视频多大、怎么检查，先看一遍。', 17, 30],
  ['🎨', '出图', '开浏览器，让模型画关键帧', 'k_tieqi.jpg', '出图：打开浏览器，把提示词交给出图模型，下载关键帧。', 50, 13],
  ['🖥️', '派任务', '把视频排进远端显卡', 'v_huidao.jpg', '派任务：6 条视频一次排进远端显卡的队列。', 83, 30],
  ['🔍', '自检', '每秒抽一帧，自己先查', 'sheet_tieqi.jpg', '自检：每秒抽一帧，看有没有跳变、变脸。不合格的自己重跑。', 83, 70],
  ['🌐', '做网页', '做成能直接播放的预览页', 'k_scroll.jpg', '做网页：把结果排成预览页，写清每条用在哪。', 50, 87],
  ['👤', '人拍板', '人看完说行，才算数', '', '交给人：你看一眼，说“可以”。', 17, 70]
];
const ring = $('#ag-ring'), agLines = $('#ag-lines'), orb = $('#orb');
agLines.innerHTML = AG.map((n, i) => `<path d="M50,50 L${n[5]},${n[6]}"/><path class="pulse" data-p="${i}" pathLength="100" d="M50,50 L${n[5]},${n[6]}"/>`).join('');
const agNodes = AG.map(n => {
  const d = document.createElement('div'); d.className = 'ag-node'; d.style.left = n[5] + '%'; d.style.top = n[6] + '%';
  d.innerHTML = `<em>${n[0]}</em><b>${n[1]}</b><small>${n[2]}</small>` + (n[3] ? `<div class="ag-res" style="background-image:url(${n[3]})"></div>` : '') + '<u>✓</u>';
  ring.appendChild(d); return d;
});
let agId = 0;
async function typeInto(el, text, id, ms) { el.textContent = ''; for (let i = 1; i <= text.length; i++) { if (id !== agId) throw 0; el.textContent = text.slice(0, i); await sleep(ms); } }
async function agent() {
  const id = ++agId, log = $('#ag-log');
  const step = async ms => { await sleep(ms); if (id !== agId) throw 0; };
  try {
    agNodes.forEach(n => n.classList.remove('run', 'done')); $$('.pulse', agLines).forEach(p => p.classList.remove('go')); orb.classList.remove('think', 'ok'); log.textContent = '';
    await typeInto($('#ag-say'), '把这 6 个镜头做出来，做成预览网页给我看。', id, 60);
    await step(500);
    for (let i = 0; i < AG.length; i++) {
      orb.classList.add('think');
      const p = $(`[data-p="${i}"]`, agLines); p.classList.remove('go'); void p.getBoundingClientRect(); p.classList.add('go');
      typeInto(log, AG[i][4], id, 28).catch(() => {});
      await step(750); agNodes[i].classList.add('run');
      await step(i === 5 ? 1500 : 1300); agNodes[i].classList.remove('run'); agNodes[i].classList.add('done');
      await step(350);
    }
    orb.classList.remove('think'); orb.classList.add('ok');
    await typeInto(log, '完成。你只说了一句话，拍了一次板。', id, 40);
  } catch (e) {}
}
$('#ag-replay').onclick = agent;
once(ring, agent, 0.45);

/* ---------- 印章序号 ---------- */
const NUM = i => String(i + 1).padStart(2, '0');
const chapters = sections.filter(s => s.id !== 'hero' && s.id !== 'end');
chapters.forEach((s, i) => { const k = $('.kicker', s), w = $('.wrap', s); if (w) w.dataset.n = NUM(i); if (k) k.innerHTML = `<span class="slate"><i></i><span><small>SCENE</small><b>${NUM(i)}</b><small>TAKE</small><b>01</b></span></span><span class="sl-t">${k.textContent}</span>`; });

/* ---------- 目录 ---------- */
const toc = $('#toc'), tocList = $('#toc-list');
chapters.forEach((s, i) => { const li = document.createElement('li'); li.innerHTML = `<a href="#${s.id}" style="animation-delay:${i * 60}ms"><span class="seal">${NUM(i)}</span>${s.dataset.title}</a>`; tocList.appendChild(li); });
function setToc(on) { toc.hidden = !on; if (on) $$('a', tocList).forEach((a, i) => { a.classList.toggle('on', chapters[i] === sections[cur]); a.style.animationName = 'none'; void a.offsetWidth; a.style.animationName = ''; }); }
$('#btn-toc').onclick = () => setToc(toc.hidden);
const heroToc = $('#hero-toc'); if (heroToc) heroToc.onclick = () => setToc(true);
toc.onclick = e => { if (e.target === toc || e.target.id === 'toc-x' || e.target.closest('a')) setToc(false); };

/* ---------- 按钮收起、空闲自动隐藏 ---------- */
const bar = $('#toolbar');
const setMin = on => { bar.classList.toggle('min', on); store.set('barmin', on ? '1' : '0'); };
if (store.get('barmin') === '1') bar.classList.add('min');
$('#btn-hide').onclick = () => setMin(!bar.classList.contains('min'));
let idleT = 0;
const wake = () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (present) document.body.classList.add('idle'); }, 2500); };
addEventListener('pointermove', wake, { passive: true }); addEventListener('pointerdown', wake, { passive: true }); addEventListener('keydown', wake);
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'm' || e.key === 'M') setToc(toc.hidden);
  if (e.key === 'h' || e.key === 'H') setMin(!bar.classList.contains('min'));
  if (e.key === 'Escape' && !toc.hidden) setToc(false);
});

/* ---------- 封面视差 ---------- */
const heroBg = $('.hero-bg');
addEventListener('scroll', () => { const y = scrollY; if (y < innerHeight) heroBg.style.transform = `translateY(${y * .3}px) scale(${1 + y / 2600})`; }, { passive: true });

/* ---------- 讲解模式：每页缩放到一屏、翻页按钮 ---------- */
function fitSlides() {
  sections.forEach(s => {
    const w = $('.wrap', s); if (!w) return;
    if (!present) { w.style.transform = ''; return; }
    const k = Math.min((innerHeight - 104) / w.offsetHeight, (innerWidth - 40) / w.offsetWidth, 1.7);
    w.style.transform = `scale(${k.toFixed(4)})`;
  });
}
addEventListener('resize', fitSlides);
const fitObs = new ResizeObserver(() => { if (present) fitSlides(); });
sections.forEach(s => { const w = $('.wrap', s); if (w) fitObs.observe(w); });
$('#pg-prev').onclick = () => flip(-1);
$('#pg-next').onclick = () => flip(1);

/* ---------- 片场：时间码、倒计时片头、闪白 ---------- */
const tcEl = $('#tc'), tcStart = performance.now();
setInterval(() => { const f = Math.floor((performance.now() - tcStart) / 1000 * 24), p = n => String(n).padStart(2, '0'); tcEl.textContent = `${p(Math.floor(f / 86400) % 24)}:${p(Math.floor(f / 1440) % 60)}:${p(Math.floor(f / 24) % 60)}:${p(f % 24)}`; }, 83);
const flashEl = $('#flash');
function flashNow() { flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go'); }
let stepIdx = 0;
function onSlide() { stepIdx = 0; if (present) flashNow(); hudSteps(); }
(() => {
  const L = $('#leader'); let seen = false;
  try { seen = sessionStorage.getItem('leader') === '1'; sessionStorage.setItem('leader', '1'); } catch (e) {}
  if (seen || location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) { L.remove(); return; }
  const n = $('b', L); let k = 3; L.classList.add('tick'); L.onclick = () => L.remove();
  const t = setInterval(() => { k--; if (k <= 0) { clearInterval(t); L.classList.add('out'); setTimeout(() => L.remove(), 500); } else { n.textContent = k; L.classList.remove('tick'); void L.offsetWidth; L.classList.add('tick'); } }, 640);
})();

/* ---------- 讲解模式：按一下走一步（Action） ---------- */
const tabTo = (seg, v) => { const b = $(`#${seg} [data-v="${v}"]`); if (b) b.click(); };
function sweepCmp() { cmpTouched = true; const t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / 1600); setCmp(96 - 76 * k); if (k < 1) requestAnimationFrame(f); })(t0); }
const STEPS = {
  journey: [1, 2, 3, 4, 5].map(i => () => setStep(i)),
  image: [() => gen(0), () => gen(1), () => gen(2), () => gen(3), sweepCmp],
  comfy: [() => { tabTo('g-seg', 'demo'); runGraph(); }, () => tabTo('g-seg', 'real')],
  remote: [() => { tabTo('r-seg', 'farm'); $('#f-add').click(); }, () => $('#f-kill').click(), () => tabTo('r-seg', 'game'), () => tabTo('r-seg', 'chart')],
  studio: [() => demo()],
  agent: [() => agent()],
  check: [() => $('#vs-play').click()]
};
const actEl = $('#action');
function hudSteps() { const a = STEPS[sections[cur].id] || []; $('#hud-steps').innerHTML = a.map((_, i) => `<i class="${i < stepIdx ? 'on' : ''}"></i>`).join(''); }
function flip(d) {
  const a = STEPS[sections[cur].id];
  if (present && d > 0 && a && stepIdx < a.length) { a[stepIdx++](); hudSteps(); actEl.classList.remove('go'); void actEl.offsetWidth; actEl.classList.add('go'); return; }
  sections[Math.max(0, Math.min(sections.length - 1, cur + d))].scrollIntoView({ behavior: 'smooth' });
}

/* ---------- 算力：调度演示 / 弹球游戏 / 实测数据 ---------- */
const rPanels = { farm: [$('#farm'), $('#farm').nextElementSibling], game: [$('#r-game')], chart: [$('#r-chart')] };
$$('#r-seg button').forEach(b => b.onclick = () => {
  $$('#r-seg button').forEach(x => x.classList.toggle('on', x === b));
  for (const k in rPanels) rPanels[k].forEach(el => { el.hidden = k !== b.dataset.v; });
  if (b.dataset.v === 'chart') { const bs = $$('#r-chart .bars i'); bs.forEach(i => { i.style.transition = 'none'; i.style.width = '0'; }); setTimeout(() => bs.forEach(i => { i.style.transition = ''; i.style.width = i.dataset.w + '%'; }), 60); }
});
(() => {
  const c = $('#pk'), g = c.getContext('2d'), names = ['机器 01', '机器 02', '机器 03', '机器 04', '机器 05'], bkEl = $('#pk-bk');
  bkEl.innerHTML = names.map(n => `<span>${n}<u>0</u></span>`).join('');
  const bk = $$('span', bkEl), cnt = names.map(() => 0), N = names.length;
  let W = 0, H = 0, D = 1, balls = [], score = 0, busy = 2, lastT = 0, lastAuto = 0, lastUser = -9, lastBusy = -9;
  const size = () => { if (!c.offsetWidth) return; D = Math.min(2, devicePixelRatio || 1); W = c.offsetWidth; H = c.offsetHeight; c.width = W * D; c.height = H * D; };
  new ResizeObserver(size).observe(c);
  const drop = x => balls.push({ x, y: H * .2, vx: (Math.random() - .5) * 40, vy: 0, h: [44, 20, 190, 150, 320][balls.length % 5] });
  c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(); drop((e.clientX - r.left) / r.width * W); lastUser = performance.now() / 1000; });
  const SIM = location.search.includes('sim'), raf = SIM ? (fn => setTimeout(() => fn(performance.now()), 16)) : requestAnimationFrame.bind(window);
  (function f(ms) {
    raf(f); if (!c.offsetWidth || (!SIM && document.hidden)) return; if (!W) size(); const t = ms / 1000;
    if (t - lastBusy > 4) { lastBusy = t; busy = (busy + 1 + Math.floor(Math.random() * (N - 1))) % N; bk.forEach((b, i) => b.classList.toggle('busy', i === busy)); }
    if (t - lastUser > 3 && t - lastAuto > .9) { lastAuto = t; drop(W * (.15 + Math.random() * .7)); }
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
    const top = H * .22, bot = H * .84, pr = Math.max(3, W * .006), br = Math.max(6, W * .012), pegs = [];
    for (let r = 0; r < 5; r++) for (let k = 0; k < (r % 2 ? 11 : 12); k++) pegs.push([W * (.06 + (k + (r % 2 ? .5 : 0)) * .08), top + (bot - top) * (.1 + r * .19)]);
    g.fillStyle = 'rgba(242,233,216,.5)'; for (const [x, y] of pegs) { g.beginPath(); g.arc(x, y, pr, 0, 6.3); g.fill(); }
    const dt = 1 / 60, steps = Math.max(1, Math.min(60, Math.round((t - (lastT || t)) * 60))); lastT = t;
    for (let s = 0; s < steps; s++) for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i]; b.vy += H * 1.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      for (const [x, y] of pegs) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy), m = pr + br; if (d < m && d > 0) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = x + nx * m; b.y = y + ny * m; if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vx += (Math.random() - .5) * 30; } } }
      if (b.x < W * .03) { b.x = W * .03; b.vx = Math.abs(b.vx); } if (b.x > W * .97) { b.x = W * .97; b.vx = -Math.abs(b.vx); }
      if (b.y > bot) { const k = Math.max(0, Math.min(N - 1, Math.floor(b.x / W * N))); cnt[k]++; score += k === busy ? -5 : 10; $('u', bk[k]).textContent = cnt[k]; bk[k].classList.add('hit'); setTimeout(() => bk[k].classList.remove('hit'), 160); $('#pk-score').textContent = score + ' 分'; balls.splice(i, 1); }
    }
    for (const b of balls) { g.fillStyle = `hsl(${b.h} 95% 60%)`; g.beginPath(); g.arc(b.x, b.y, br, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(b.x - br * .3, b.y - br * .3, br * .3, 0, 6.3); g.fill(); }
  })(0);
})();

/* ---------- 现场调节面板 ---------- */
const tw = $('#tweaks');
$('#btn-tw').onclick = () => { tw.hidden = !tw.hidden; };
const setAc = c => { root.style.setProperty('--accent2', c); store.set('ac', c); $$('#tw-ac button').forEach(b => b.classList.toggle('on', b.dataset.c === c)); };
$$('#tw-ac button').forEach(b => { b.style.background = b.dataset.c; b.onclick = () => setAc(b.dataset.c); });
const twR = $('#tw-r'), twG = $('#tw-g');
twR.oninput = () => { root.style.setProperty('--r', twR.value + 'px'); store.set('rad', twR.value); };
twG.onchange = () => { document.body.classList.toggle('nograin', !twG.checked); store.set('grain', twG.checked ? '1' : '0'); };
setAc(store.get('ac') || '#ffb000');
if (store.get('rad')) { twR.value = store.get('rad'); twR.oninput(); }
if (store.get('grain') === '0') { twG.checked = false; twG.onchange(); }

/* ---------- 飘雪背景、鼠标光晕、卡片光效 ---------- */
(() => {
  const c = $('#fx'), g = c.getContext('2d'), glow = $('#glow');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { glow.remove(); return; }
  let W, H, ps = [], mx = innerWidth / 2, my = innerHeight / 2, gx = mx, gy = my;
  const mk = () => ({ x: Math.random() * W, y: Math.random() * H, r: .6 + Math.random() * 2.2, v: .04 + Math.random() * .22, a: .08 + Math.random() * .3, w: Math.random() * 6.3 });
  const fit = () => { W = c.width = innerWidth; H = c.height = innerHeight; ps = Array.from({ length: Math.min(60, Math.round(W * H / 26000)) }, mk); };
  fit(); addEventListener('resize', fit);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; const card = e.target.closest && e.target.closest('.card'); if (card) { const r = card.getBoundingClientRect(); const k = r.width / card.offsetWidth || 1; card.style.setProperty('--mx', (e.clientX - r.left) / k + 'px'); card.style.setProperty('--my', (e.clientY - r.top) / k + 'px'); } }, { passive: true });
  (function tick() {
    requestAnimationFrame(tick); if (document.hidden) return;
    gx += (mx - gx) * .12; gy += (my - gy) * .12; glow.style.transform = `translate(${gx}px,${gy}px)`;
    g.clearRect(0, 0, W, H);
    const col = root.dataset.theme === 'light' ? '60,45,20' : '255,214,140', wind = (mx / W - .5) * 1.2;
    for (const p of ps) {
      p.w += .012; p.y += p.v; p.x += Math.sin(p.w) * .35 + wind * p.v;
      if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; } if (p.x > W + 4) p.x = -4; if (p.x < -4) p.x = W + 4;
      g.fillStyle = `rgba(${col},${p.a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill();
    }
  })();
})();
})();
