(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const play = v => { const p = v.play(); if (p) p.catch(() => {}); };
// 进入视口时只触发一次
const once = (el, fn, th = 0.35) => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { threshold: th }); o.observe(el); };

/* ---------- 主题 ---------- */
const root = document.documentElement;
if (store.get('theme') === 'light') root.dataset.theme = 'light';
$('#btn-theme').onclick = () => { const l = root.dataset.theme === 'light'; if (l) delete root.dataset.theme; else root.dataset.theme = 'light'; store.set('theme', l ? 'dark' : 'light'); };

/* ---------- 导航点、进度条、入场动画 ---------- */
const sections = $$('section');
const dots = $('#dots');
sections.forEach(s => { const a = document.createElement('a'); a.href = '#' + s.id; a.innerHTML = `<span>${s.dataset.title}</span>`; a.setAttribute('aria-label', s.dataset.title); dots.appendChild(a); });
let cur = 0;
const secObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cur = sections.indexOf(e.target); $$('a', dots).forEach((a, i) => a.classList.toggle('on', i === cur)); hud(); } }), { rootMargin: '-45% 0px -45% 0px' });
sections.forEach(s => secObs.observe(s));
addEventListener('scroll', () => { const h = document.documentElement; $('#progress').style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%'; }, { passive: true });
const rvObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rvObs.unobserve(e.target); } }), { threshold: 0.12 });
$$('section:not(#hero) .wrap > *').forEach(el => { el.classList.add('rv'); rvObs.observe(el); });

/* ---------- 封面数字 ---------- */
$$('[data-count]').forEach(b => { const n = +b.dataset.count, t0 = performance.now() + 1100; (function f(t) { const k = Math.min(1, Math.max(0, (t - t0) / 1200)); b.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(performance.now()); });

/* ---------- 总流程 ---------- */
const JR = [
  { h: '想法：先用一句话说清楚', p: '这个镜头要拍什么、什么风格。说不清楚，后面每一步都会跑偏。', tool: '脚本、参考片', tip: '一句话只讲一个画面。' },
  { h: '分镜：拆成一个个镜头', p: '把想法拆成镜头，写清景别、运镜、时长，并决定哪些实拍、哪些用 AI。', tool: '分镜表', tip: 'AI 镜头清单定下来，就先全部排队生成。' },
  { h: '关键帧：先出一张图', p: '用出图模型生成镜头的第一帧。画面、构图、风格都在这张图上定好。', tool: 'GPT-Image / Qwen-Image', tip: '图不满意就别往下走，视频只会更差。' },
  { h: '生视频：让图动起来', p: '把关键帧交给视频模型，提示词只写“怎么动、镜头怎么走”。', tool: 'ComfyUI + MiniMax H3 / 可灵 / Seedance', tip: '一条 5 秒，动作越简单越稳。' },
  { h: '检查：每秒抽一帧看', p: '看动作连不连贯，人物有没有变脸，有没有闪烁、跳变。', tool: '抽帧拼图 + 帧差', tip: '不合格只改一处，重跑一版。' },
  { h: '成片：剪进时间线', p: '合格的镜头放进剪辑软件，调速度、接转场，配上声音和字幕。', tool: 'Premiere Pro', tip: 'AI 只是素材，片子是剪出来的。' }
];
let jr = -1, jrPlaying = true, jrTimer = 0, typeTimer = 0;
const IDEA = '金兵铁骑踏雪南下，水墨风。';
function setStep(i) {
  jr = (i + JR.length) % JR.length;
  $$('.st').forEach((b, k) => { b.classList.toggle('on', k === jr); b.classList.toggle('done', k < jr); });
  $('#track-fill').style.width = (jr / (JR.length - 1) * 100) + '%';
  $$('.jr-pane').forEach(p => p.classList.toggle('on', +p.dataset.i === jr));
  const d = JR[jr]; $('#jr-h').textContent = d.h; $('#jr-p').textContent = d.p; $('#jr-tool').textContent = d.tool; $('#jr-tip').textContent = d.tip;
  clearInterval(typeTimer);
  if (jr === 0) { let n = 0; const el = $('#idea-text'); el.textContent = ''; typeTimer = setInterval(() => { el.textContent = IDEA.slice(0, ++n); if (n >= IDEA.length) clearInterval(typeTimer); }, 110); }
  const v = $('.jr-pane[data-i="3"] video'); if (jr === 3) { v.currentTime = 0; play(v); } else v.pause();
  schedule();
}
function schedule() { clearTimeout(jrTimer); if (jrPlaying && jrVisible) jrTimer = setTimeout(() => setStep(jr + 1), jr === 3 ? 5600 : 4200); }
let jrVisible = false;
new IntersectionObserver(es => { jrVisible = es[0].isIntersecting; if (jrVisible && jr < 0) setStep(0); else schedule(); }, { threshold: 0.3 }).observe($('#journey'));
$$('.st').forEach(b => b.onclick = () => setStep(+b.dataset.i));
$('#jr-prev').onclick = () => setStep(jr - 1);
$('#jr-next').onclick = () => setStep(jr + 1);
$('#jr-play').onclick = e => { jrPlaying = !jrPlaying; e.currentTarget.textContent = jrPlaying ? '❚❚ 暂停' : '▶ 自动播放'; schedule(); };

/* ---------- 版本迭代 ---------- */
const IT = [
  { ask: '第一版', fix: '第一版：楼和夜景氛围对了。但门口灯光偏红，旁边还立着一块空白灯箱。' },
  { ask: '意见：“光线太红了”', fix: '第二版：只把灯光调成暖白，其他一律不动。' },
  { ask: '意见：“去掉旁边的空白柱子”', fix: '第三版：去掉灯箱，顺手提高了清晰度。定稿。' }
];
const itA = $('#it-a'), itB = $('#it-b');
function setIt(i) {
  $$('#it-steps button').forEach((b, k) => b.classList.toggle('on', k === i));
  $('#it-ask').textContent = IT[i].ask; $('#it-fix').textContent = IT[i].fix;
  const src = `it_${i + 1}.jpg`;
  itB.src = src; itB.classList.add('show');
  setTimeout(() => { itA.src = src; itB.classList.remove('show'); }, 620);
}
IT.forEach((d, i) => { const b = document.createElement('button'); b.textContent = `第 ${i + 1} 版`; b.onclick = () => setIt(i); $('#it-steps').appendChild(b); });
setIt(0);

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
  const f = farm.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  const p = r => [r.left - f.left + r.width / 2 - 8, r.top - f.top + r.height / 2 - 8];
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
once($('#bars'), () => $$('.bars i').forEach(i => i.style.width = i.dataset.w + '%'));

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
  const a = app.getBoundingClientRect(), r = el.getBoundingClientRect();
  cursor.style.transform = `translate(${r.left - a.left + r.width / 2}px,${r.top - a.top + r.height / 2}px)`;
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
[
  ['提示词写“不要某某”，某某反而出现了', '模型不认“不要”。只写想要的，没出现的东西一个字都别提。'],
  ['跳起、转身这种大动作，一动人就变形', '按慢动作生成 5 秒，后期再加速到需要的时长。'],
  ['视频结尾画面突然硬转一下', '尾帧和过程对不上。让尾帧的方向、摆放和过程保持一致。']
].forEach(([q, a]) => { const b = document.createElement('button'); b.className = 'flip'; b.innerHTML = `<div class="flip-in"><div class="f"><small>翻车</small><b>${q}</b></div><div class="b"><small>改法</small><span>${a}</span></div></div>`; b.onclick = () => b.classList.toggle('on'); $('#flips').appendChild(b); });

/* ---------- 作品 ---------- */
const GAL = [
  ['k_scroll.jpg', '开场长图', 'ink img'], ['v_tieqi', '铁骑压境', 'ink vid'], ['v_huidao', '挥刀攻城', 'ink vid'],
  ['v_eye', '灾民到龙女眼睛', 'ink vid'], ['k_eye.jpg', '龙女眼睛特写', 'ink img'], ['v_dragon', '龙女吐息', 'ink vid'],
  ['v_exam', '现代考场', 'real vid'], ['v_energy', '能源基地', 'real vid'], ['k_energy.jpg', '能源基地 · 关键帧', 'real img']
];
const gal = $('#gal');
GAL.forEach(([f, n, t]) => {
  const d = document.createElement('div'); d.className = 'g-item'; d.dataset.t = t; const vid = t.includes('vid');
  d.innerHTML = (vid ? `<video src="${f}.mp4" poster="${f}.jpg" muted loop playsinline preload="none"></video><em>视频</em>` : `<img src="${f}" loading="lazy" alt="${n}">`) + `<span>${n}</span>`;
  if (vid) { const v = $('video', d); d.onmouseenter = () => play(v); d.onmouseleave = () => v.pause(); }
  d.onclick = () => openLb(vid ? `<video src="${f}.mp4" controls autoplay loop playsinline></video>` : `<img src="${f}" alt="${n}">`);
  gal.appendChild(d);
});
$$('#filters button').forEach(b => b.onclick = () => { $$('#filters button').forEach(x => x.classList.toggle('on', x === b)); const f = b.dataset.f; $$('.g-item').forEach(g => g.classList.toggle('hide', f !== 'all' && !g.dataset.t.includes(f))); });

/* ---------- 大图 ---------- */
const lb = $('#lightbox');
function openLb(html) { $('#lb-in').innerHTML = html; lb.hidden = false; }
function closeLb() { lb.hidden = true; $('#lb-in').innerHTML = ''; }
lb.onclick = e => { if (e.target === lb || e.target.id === 'lb-x') closeLb(); };

/* ---------- 讲解模式 ---------- */
let present = false;
function hud() { if (present) $('#hud-text').textContent = `${cur + 1} / ${sections.length} · ${sections[cur].dataset.title}`; }
function setPresent(on) {
  present = on; document.body.classList.toggle('present', on); $('#hud').hidden = !on; $('#btn-present').textContent = on ? '✕ 退出讲解' : '▶ 讲解模式'; hud();
  if (on) { const r = document.documentElement.requestFullscreen; if (r) r.call(document.documentElement).catch(() => {}); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setTimeout(() => sections[cur].scrollIntoView(), 80);
}
$('#btn-present').onclick = () => setPresent(!present);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && present) setPresent(false); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!lb.hidden) closeLb(); else if (present) setPresent(false); return; }
  if (!present || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const go = d => { e.preventDefault(); sections[Math.max(0, Math.min(sections.length - 1, cur + d))].scrollIntoView({ behavior: 'smooth' }); };
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) go(1);
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) go(-1);
});
})();
