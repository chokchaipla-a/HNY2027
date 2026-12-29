(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const API = (window.HNY_CONFIG && window.HNY_CONFIG.API_URL || '').trim();

const TEMPLATES = { city: 'พลุกลางเมือง', aurora: 'แสงเหนือ', yipeng: 'ยี่เป็ง', arun: 'อรุณรุ่ง', forest: 'ป่าหิมะ' };
const COLORS = {
  navy:   { band: 'rgba(8,18,60,.66)',   text: '#ffffff', chip: '#14236b' },
  ruby:   { band: 'rgba(112,8,30,.66)',  text: '#ffffff', chip: '#8c1230' },
  emerald:{ band: 'rgba(4,74,62,.66)',   text: '#ffffff', chip: '#0a6b58' },
  violet: { band: 'rgba(62,28,104,.66)', text: '#ffffff', chip: '#4f2a86' },
  cream:  { band: 'rgba(255,248,228,.82)', text: '#4a2c05', chip: '#f6e7bd' }
};
const WISHES = [
  'ขอให้ปีใหม่นี้เต็มไปด้วยความสุข สุขภาพแข็งแรง และสมหวังทุกประการ',
  'ขอให้มีรอยยิ้มในทุกวัน พบแต่สิ่งดี ๆ และผู้คนที่น่ารักตลอดปี',
  'ขอให้การเรียนและการงานก้าวหน้า ประสบความสำเร็จดังตั้งใจ',
  'ขอคุณพระศรีรัตนตรัยคุ้มครองให้ท่านและครอบครัวร่มเย็นเป็นสุข',
  'ขอให้ร่ำรวยความสุข เงินทองไหลมา โชคดีตลอดปีมะแม'
];
const state = { template: 'city', orient: innerWidth > innerHeight ? 'l' : 'p', color: 'navy', wish: WISHES[0], name: '', wishScale: 1, boxAlpha: .65, nameScale: 1,
  nameColor: 'navy', wishBorder: 'gold', nameBorder: 'gold', wishDx: 0, wishDy: 0, nameDx: 0, nameDy: 0 };
// สีเส้นกรอบ (null = ไม่เอากรอบ)
const BORDERS = { gold: 'rgba(255,214,107,.9)', white: '#ffffff', red: '#ef3b55', green: '#3ddc97', blue: '#5aa8ff', none: null };
const BORDER_NAMES = { gold: 'ทอง', white: 'ขาว', red: 'แดง', green: 'เขียว', blue: 'ฟ้า', none: 'ไม่เอากรอบ' };

/* ---------- วาดการ์ด ---------- */
const images = new Map();
function loadImage(src) {
  if (!images.has(src)) images.set(src, new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => { images.delete(src); fail(new Error(src)); };
    i.src = src;
  }));
  return images.get(src);
}
const fontsReady = Promise.all(['400 40px Prompt', '600 40px Prompt', '700 40px Prompt', '400 40px Chonburi']
  .map(f => document.fonts.load(f, 'กขA1'))).catch(() => {});

const segmenter = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
// คำประสมที่ไม่ให้ตัดขึ้นบรรทัดใหม่กลางคำ
const KEEP = ['แข็งแรง', 'สุขภาพ', 'สมหวัง', 'รอยยิ้ม', 'ร่มเย็น', 'ก้าวหน้า'];
const words = t => {
  if (!segmenter) return t.split(/(\s+)/);
  const out = [];
  for (const { segment } of segmenter.segment(t)) {
    const joined = (out[out.length - 1] || '') + segment;
    if (KEEP.includes(joined)) out[out.length - 1] = joined; else out.push(segment);
  }
  return out;
};

function wrap(ctx, text, width) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of words(para)) {
      if (ctx.measureText(line + w).width <= width) { line += w; continue; }
      if (line.trim()) lines.push(line.trim());
      line = w.trimStart();
      while (ctx.measureText(line).width > width && line.length > 1) {
        let n = line.length - 1;
        while (n > 1 && ctx.measureText(line.slice(0, n)).width > width) n--;
        lines.push(line.slice(0, n));
        line = line.slice(n);
      }
    }
    if (line.trim()) lines.push(line.trim());
  }
  return lines;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function goldText(ctx, text, x, y, size, maxWidth) {
  ctx.font = `400 ${size}px Chonburi, serif`;
  const g = ctx.createLinearGradient(0, y - size * .6, 0, y + size * .5);
  g.addColorStop(0, '#fff9dd'); g.addColorStop(.45, '#ffd25e'); g.addColorStop(.68, '#c98d25'); g.addColorStop(1, '#ffeaa6');
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = size * .22; ctx.shadowOffsetY = size * .08;
  ctx.strokeStyle = '#4a2a05'; ctx.lineWidth = size * .13;
  ctx.strokeText(text, x, y, maxWidth);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = g; ctx.fillText(text, x, y, maxWidth);
  ctx.restore();
}
/* ตำแหน่งตัวหนังสือแยกตามมุมภาพแต่ละใบ: cx = กึ่งกลางหัวข้อ, mw = กว้างสุด, box = กรอบคำอวยพร [x,y,w,h]
   two = หัวข้อ 2 บรรทัด (หลบดวงจันทร์หรือยอดพระปรางค์), shade = เงาหลังหัวข้อบนฟ้าสว่าง */
const LAYOUT = {
  p: {
    city:   { cx: 540, y: 185, s: 128, mw: 960, two: 347, s2: 172, sub: 507, ss: 98, box: [617, 770, 418, 390] },
    aurora: { cx: 540, y: 185, s: 128, mw: 960, two: 347, s2: 172, sub: 507, ss: 98, box: [575, 720, 460, 420] },
    yipeng: { cx: 540, y: 185, s: 128, mw: 960, two: 347, s2: 172, sub: 507, ss: 98, box: [627, 690, 407, 440] },
    arun:   { cx: 540, y: 185, s: 128, mw: 960, two: 347, s2: 172, sub: 507, ss: 98, box: [645, 690, 395, 440], shade: true },
    forest: { cx: 540, y: 185, s: 128, mw: 960, two: 347, s2: 172, sub: 507, ss: 98, box: [565, 720, 460, 420] }
  },
  // แนวนอน: หัวข้ออยู่สูงกว่าหัวแพะ, box อยู่กึ่งกลางช่องว่างด้านขวาของแพะแต่ละภาพ
  l: Object.fromEntries(Object.entries({
    city: [660, 500, 720, 250], aurora: [640, 500, 720, 250], yipeng: [660, 500, 720, 250],
    arun: [745, 500, 640, 270], forest: [620, 500, 720, 250]
  }).map(([k, box]) => [k, { cx: 720, y: 165, s: 104, mw: 1000, sub: 292, ss: 80, box, shade: k === 'arun' }]))
};
function drawTitle(ctx, L) {
  const bottom = L.sub + L.ss * .7;
  if (L.shade) {
    ctx.save();
    ctx.translate(L.cx, (L.y + bottom) / 2 - 20);
    ctx.scale(1, (bottom - L.y + 180) / (L.mw * 1.05));
    const r = L.mw * .56, g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(62,22,40,.55)'); g.addColorStop(.6, 'rgba(62,22,40,.32)'); g.addColorStop(1, 'rgba(62,22,40,0)');
    ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  if (L.two) {
    goldText(ctx, 'สวัสดีปีใหม่', L.cx, L.y, L.s, L.mw);
    goldText(ctx, '2570', L.cx, L.two, L.s2, L.mw);
  } else goldText(ctx, 'สวัสดีปีใหม่ 2570', L.cx, L.y, L.s, L.mw);
  goldText(ctx, 'ปีมะแม', L.cx, L.sub, L.ss);
  // เส้นประดับสองข้างคำว่า ปีมะแม
  const half = ctx.measureText('ปีมะแม').width / 2 + 24, len = L.ss * 1.1;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 8;
  for (const d of [-1, 1]) {
    const x = L.cx + d * half, g = ctx.createLinearGradient(x, 0, x + d * len, 0);
    g.addColorStop(0, '#ffe7a0'); g.addColorStop(1, 'rgba(255,214,107,0)');
    ctx.fillStyle = g; ctx.fillRect(Math.min(x, x + d * len), L.sub - 2, len, 4);
    ctx.fillStyle = '#ffe7a0';
    ctx.beginPath(); ctx.moveTo(x, L.sub - 11); ctx.lineTo(x + 8, L.sub); ctx.lineTo(x, L.sub + 11); ctx.lineTo(x - 8, L.sub); ctx.fill();
  }
  ctx.restore();
}
const tokens = new WeakMap();
// ค่าจากแถบเลื่อน (การ์ดเก่าที่ไม่มีค่า ใช้ค่าเริ่มต้น)
const num = (v, lo, hi, def) => v === undefined || v === null || v === '' || isNaN(v) ? def : Math.min(hi, Math.max(lo, +v));
const withAlpha = (rgba, a) => a === null ? rgba : rgba.replace(/[\d.]+\)$/, a + ')');
async function draw(canvas, card, thumb) {
  const token = {}; tokens.set(canvas, token);
  const o = card.orient === 'l' ? 'l' : 'p';
  const key = TEMPLATES[card.template] ? card.template : 'city';
  const [img] = await Promise.all([loadImage(`assets/img/${key}-${o}${thumb ? '-t' : ''}.webp`), fontsReady]);
  if (tokens.get(canvas) !== token) return;
  const W = o === 'p' ? 1080 : 1440, H = o === 'p' ? 1350 : 1080;
  const scale = thumb ? 420 / Math.max(W, H) : 1;
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const col = COLORS[card.color] || COLORS.navy;
  const L = LAYOUT[o][key];
  drawTitle(ctx, L);
  const wishScale = num(card.wishScale, .7, 1.4, 1), nameScale = num(card.nameScale, .7, 1.5, 1);
  const boxAlpha = num(card.boxAlpha, 0, 1, null);
  const name = (card.name || '').trim();
  const pillH = Math.round(58 * nameScale);
  let boxBottom = 0;
  const hit = {};
  // เลื่อนกล่องตามที่ผู้ใช้ลาก โดยไม่ให้หลุดขอบภาพ
  const place = (x, y, w, h, dx, dy) => ({
    x: Math.min(W - w, Math.max(0, x + num(dx, -W, W, 0))), y: Math.min(H - h, Math.max(0, y + num(dy, -H, H, 0))), w, h });
  const outline = key => { const c = key in BORDERS ? BORDERS[key] : BORDERS.gold; if (c) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); } };
  if (card.wish) {
    const [bx, by, bw, bh] = L.box;
    // ขอบบน/ล่างที่กรอบยืดได้ (ไม่ชนหัวข้อ และเหลือที่ให้ชื่อผู้ส่ง)
    const minTop = o === 'p' ? 610 : 390, maxBottom = H - 54 - pillH;
    let size = Math.round(42 * wishScale), lines;
    const fit = () => { ctx.font = `700 ${size}px Prompt, sans-serif`; lines = wrap(ctx, card.wish, bw - (o === 'p' ? 48 : 56)); return lines.length * size * 1.55 + 56; };
    while (fit() > maxBottom - minTop && size > 18) size -= 2;
    const lh = size * 1.55, h = fit();
    const top = Math.max(minTop, Math.min(by + (bh - h) / 2, maxBottom - h));
    boxBottom = top + h;
    const r = hit.wish = place(bx, top, bw, h, card.wishDx, card.wishDy);
    roundRect(ctx, r.x, r.y, bw, h, 34);
    ctx.fillStyle = withAlpha(col.band, boxAlpha); ctx.fill();
    outline(card.wishBorder);
    ctx.save();
    // พื้นหลังจางมาก ใส่เงาให้ตัวหนังสือยังอ่านได้
    if (boxAlpha !== null && boxAlpha < .45) { ctx.shadowColor = card.color === 'cream' ? 'rgba(255,255,255,.95)' : 'rgba(0,0,0,.9)'; ctx.shadowBlur = 10; }
    ctx.fillStyle = col.text;
    lines.forEach((t, i) => ctx.fillText(t, r.x + bw / 2, r.y + 28 + lh * (i + .5)));
    ctx.restore();
  }
  if (name) {
    const fs = Math.round(34 * nameScale), pad = Math.round(48 * nameScale);
    const nc = COLORS[card.nameColor] || col;
    ctx.font = `400 ${fs}px Chonburi, serif`;   // ฟอนต์เดียวกับหัวข้อ
    const max = L.box[2] - pad;
    const w = Math.min(ctx.measureText('จาก ' + name).width, max) + pad;
    // วางใต้กรอบคำอวยพร แนวกึ่งกลางเดียวกัน
    const x = L.box[0] + (L.box[2] - w) / 2;
    const y = boxBottom ? Math.min(boxBottom + 24, H - pillH - 30) : H - pillH - 34;
    const r = hit.name = place(x, y, w, pillH, card.nameDx, card.nameDy);
    roundRect(ctx, r.x, r.y, w, pillH, pillH / 2);
    ctx.fillStyle = nc.band; ctx.fill();
    outline(card.nameBorder);
    ctx.fillStyle = nc.text; ctx.fillText('จาก ' + name, r.x + w / 2, r.y + pillH / 2 + 1, max);
  }
  canvas._hit = hit; canvas._size = [W, H];
}

/* ---------- ชื่อแบบย่อ ---------- */
function maskName(name) {
  const parts = name.trim().split(/\s+/);
  const head = (s, n) => Array.from(s).slice(0, /^[เแโใไ]/.test(s) ? n + 1 : n).join('');
  if (parts.length > 1) return `${parts[0]} ${head(parts[parts.length - 1], 1)}***`;
  return `${head(parts[0], 2)}***`;
}

/* ---------- ข้อมูล ---------- */
const DEMO_KEY = 'hny2570-cards';
const demoRead = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || []; } catch (e) { return []; } };
async function request(url, options) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(url, { ...options, signal: ctl.signal });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'error');
    return data;
  } finally { clearTimeout(timer); }
}
const api = {
  async list(page, size) {
    if (API) return request(`${API}?action=list&page=${page}&size=${size}`);
    const all = demoRead();
    return { total: all.length, items: all.slice(page * size, (page + 1) * size) };
  },
  async get(id) {
    if (API) return (await request(`${API}?action=get&id=${encodeURIComponent(id)}`)).item;
    return demoRead().find(c => c.id === id);
  },
  async create(card) {
    if (API) return (await request(API, { method: 'POST', body: JSON.stringify(card) })).item;
    const item = { ...card, id: Date.now().toString(36) };
    try { localStorage.setItem(DEMO_KEY, JSON.stringify([item, ...demoRead()].slice(0, 200))); } catch (e) {}
    return item;
  }
};

/* ---------- หน้าต่างการ์ด ---------- */
let current = null;
const HINT = 'บันทึกไม่ได้ให้แตะค้างที่ภาพ · ปุ่ม LINE และ Facebook ส่งเป็นรูปภาพ';
const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const canShareFile = file => !!(navigator.canShare && navigator.canShare({ files: [file] }));
const hint = text => { $('#mhint').textContent = text; };
async function openCard(card) {
  const canvas = document.createElement('canvas');
  await draw(canvas, card);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', .92));
  if (current) URL.revokeObjectURL(current.url);
  current = { canvas, url: URL.createObjectURL(blob), file: new File([blob], 'HNY2570.jpg', { type: 'image/jpeg' }) };
  $('#mimg').src = current.url;
  $('#dl').href = current.url; $('#dl').download = 'HNY2570.jpg';
  $('#share').hidden = !canShareFile(current.file);
  hint(HINT);
  $('#modal').hidden = false;
}
// ส่งเฉพาะไฟล์ภาพ (ไม่แนบข้อความหรือลิงก์ เพราะบางแอปจะส่งแต่ข้อความ)
const shareFile = () => navigator.share({ files: [current.file] }).catch(e => {
  if (e.name !== 'AbortError') hint('แชร์ไม่สำเร็จ ให้แตะค้างที่ภาพเพื่อบันทึกหรือส่งต่อ');
});
// คอมพิวเตอร์: คัดลอกภาพไว้ให้กดวาง ถ้าคัดลอกไม่ได้ให้บันทึกไฟล์แทน
async function copyImage() {
  try {
    const png = new Promise(r => current.canvas.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch (e) { $('#dl').click(); return false; }
}
async function shareTo(app) {
  if (isPhone) {
    if (!canShareFile(current.file)) return hint('เบราว์เซอร์นี้แชร์รูปไม่ได้ ให้แตะค้างที่ภาพ หรือเปิดเว็บด้วย Chrome / Safari');
    hint(`เลือก ${app} ในเมนูแชร์`);
    return shareFile();
  }
  const copied = await copyImage();
  hint(copied ? `คัดลอกรูปแล้ว เปิด${app === 'LINE' ? 'แชต LINE' : 'ช่องโพสต์ Facebook'} แล้วกด Ctrl+V`
    : `บันทึกรูปแล้ว แนบไฟล์ HNY2570.jpg ใน ${app}`);
  if (app === 'Facebook') window.open('https://www.facebook.com/', '_blank', 'noopener');
}
$('#share').onclick = shareFile;
$('#line').onclick = () => shareTo('LINE');
$('#fb').onclick = () => shareTo('Facebook');
$('#close').onclick = () => { $('#modal').hidden = true; };

/* ---------- แท็บ ---------- */
function show(tab) {
  $$('.page').forEach(p => p.classList.toggle('on', p.id === tab));
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'create') preview();
  if (tab === 'all') loadGrid();
  if (tab === 'home') loadHome();
}
$$('nav button').forEach(b => b.onclick = () => show(b.dataset.tab));
$$('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));

/* ---------- หน้าแรก ---------- */
const slides = Object.keys(TEMPLATES).map(t => ({ template: t, color: 'navy', wish: '', name: '' }));
let slideAt = 0;
function renderSlides() {
  const box = $('#slides');
  const o = innerWidth > innerHeight ? 'l' : 'p';
  const cardW = box.clientHeight * (o === 'p' ? .8 : 4 / 3);
  const n = Math.max(1, Math.min(slides.length, Math.floor((box.clientWidth + 12) / (cardW + 12))));
  box.replaceChildren();
  for (let i = 0; i < n; i++) {
    const card = { ...slides[(slideAt + i) % slides.length], orient: o };
    const c = document.createElement('canvas');
    c.onclick = () => { setPicture({ template: card.template, orient: o }); mark(); show('create'); };
    box.append(c);
    draw(c, card, true);
  }
}
const move = d => { slideAt = (slideAt + d + slides.length) % slides.length; renderSlides(); };
$('#prev').onclick = () => move(-1);
$('#next').onclick = () => move(1);
setInterval(() => { if (!document.hidden && $('#home').classList.contains('on') && $('#modal').hidden) move(1); }, 5000);
async function loadHome() {
  renderSlides();
  try {
    const { total } = await api.list(0, 1);
    $('#count').textContent = total.toLocaleString('th-TH');
  } catch (e) { $('#count').textContent = '–'; }
}

/* ---------- สร้างการ์ด ---------- */
const SWATCHES = [['#colors', 'color'], ['#wishBorders', 'wishBorder'], ['#nameColors', 'nameColor'], ['#nameBorders', 'nameBorder']];
// เปลี่ยนภาพหรือแนว ตำแหน่งกล่องกลับเป็นค่าเริ่มต้นของภาพนั้น
function setPicture(change) { Object.assign(state, change, { wishDx: 0, wishDy: 0, nameDx: 0, nameDy: 0 }); }
// ยังไม่พิมพ์ชื่อ ให้แสดงชื่อตัวอย่างในหน้าพรีวิว เพื่อเห็นขนาดตอนเลื่อนแถบ
function preview() { draw($('#cv'), { ...state, name: state.name.trim() || 'ชื่อของคุณ' }).catch(() => { $('#msg').textContent = 'โหลดภาพไม่สำเร็จ ลองอีกครั้ง'; }); }
function mark() {
  $$('#templates button').forEach(b => b.classList.toggle('on', b.dataset.k === state.template));
  for (const [box, key] of SWATCHES) $$(box + ' button').forEach(b => b.classList.toggle('on', b.dataset.k === state[key]));
  $$('#orient button').forEach(b => b.classList.toggle('on', b.dataset.o === state.orient));
}
function choice(box, key, title, content) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.k = key; b.title = title; b.setAttribute('aria-label', title);
  if (content) b.append(content);
  $(box).append(b);
  return b;
}
for (const [k, label] of Object.entries(TEMPLATES)) {
  const i = new Image(); i.src = `assets/img/${k}-p-t.webp`; i.alt = label;
  choice('#templates', k, label, i).onclick = () => { setPicture({ template: k }); mark(); preview(); };
}
for (const [box, key] of SWATCHES) {
  const border = key.endsWith('Border');
  for (const k of Object.keys(border ? BORDERS : COLORS)) {
    const b = choice(box, k, border ? 'กรอบ ' + BORDER_NAMES[k] : 'สีกล่อง ' + k);
    if (k === 'none') b.className = 'none'; else b.style.background = border ? BORDERS[k] : COLORS[k].chip;
    b.onclick = () => { state[key] = k; mark(); preview(); };
  }
}
$$('#orient button').forEach(b => b.onclick = () => { setPicture({ orient: b.dataset.o }); mark(); preview(); });
$('#resetPos').onclick = () => { setPicture({}); preview(); };

/* ลากกล่องบนภาพตัวอย่างเพื่อย้ายตำแหน่ง */
const cv = $('#cv');
let drag = null;
const toCard = e => {
  const r = cv.getBoundingClientRect(), [W, H] = cv._size;
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
};
const boxAt = p => ['name', 'wish'].find(k => {
  const b = cv._hit && cv._hit[k];
  return b && p.x >= b.x - 12 && p.x <= b.x + b.w + 12 && p.y >= b.y - 12 && p.y <= b.y + b.h + 12;
});
cv.onpointerdown = e => {
  if (!cv._size) return;
  const p = toCard(e), k = boxAt(p);
  if (!k) return;
  e.preventDefault();
  cv.setPointerCapture(e.pointerId);
  drag = { k, p, box: { ...cv._hit[k] }, dx: state[k + 'Dx'], dy: state[k + 'Dy'] };
};
cv.onpointermove = e => {
  if (!cv._size) return;
  const p = toCard(e);
  if (!drag) { cv.style.cursor = boxAt(p) ? 'move' : ''; return; }
  const [W, H] = cv._size, b = drag.box;
  const clamp = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)));
  state[drag.k + 'Dx'] = drag.dx + clamp(p.x - drag.p.x, -b.x, W - b.x - b.w);
  state[drag.k + 'Dy'] = drag.dy + clamp(p.y - drag.p.y, -b.y, H - b.y - b.h);
  preview();
};
cv.onpointerup = cv.onpointercancel = () => { drag = null; };
WISHES.forEach((w, i) => $('#preset').add(new Option(`คำอวยพรที่ ${i + 1}: ${w}`, w)));
$('#preset').add(new Option('เขียนเอง', ''));
$('#wish').value = state.wish;
$('#preset').onchange = e => { state.wish = $('#wish').value = e.target.value; if (!e.target.value) $('#wish').focus(); preview(); };
$('#wish').oninput = e => { state.wish = e.target.value; $('#preset').value = ''; preview(); };
$('#name').oninput = e => { state.name = e.target.value; preview(); };
for (const key of ['wishScale', 'boxAlpha', 'nameScale']) {
  const input = $('#' + key), out = input.nextElementSibling;
  input.oninput = () => { state[key] = input.value / 100; out.textContent = input.value + '%'; preview(); };
  input.value = Math.round(state[key] * 100); out.textContent = input.value + '%';
}
function step(id) {
  $$('.step').forEach(s => s.classList.toggle('on', s.id === id));
  $$('.steps button').forEach(b => b.classList.toggle('on', b.dataset.step === id));
}
$$('.steps button').forEach(b => b.onclick = () => step(b.dataset.step));
// ถามยืนยันเมื่อไม่ได้ติ๊กยินยอม: true = ยินยอม, false = ไม่ยินยอม, null = ยกเลิก
function askConsent() {
  const box = $('#confirm');
  box.hidden = false;
  return new Promise(done => {
    const end = v => { box.hidden = true; box.onclick = null; removeEventListener('keydown', esc); done(v); };
    const esc = e => { if (e.key === 'Escape') end(null); };
    box.onclick = e => { if (e.target.id === 'yes') end(true); else if (e.target.id === 'no') end(false); else if (e.target === box) end(null); };
    addEventListener('keydown', esc);
  });
}
$('#send').onclick = async () => {
  const name = state.name.trim(), wish = state.wish.trim(), msg = $('#msg');
  msg.textContent = '';
  if (!wish) { step('s2'); msg.textContent = 'กรุณาใส่คำอวยพร'; return; }
  if (!name) { step('s3'); msg.textContent = 'กรุณาใส่ชื่อของคุณ'; $('#name').focus(); return; }
  const card = { ...state, name, wish };
  let consent = $('#consent').checked;
  if (!consent) {
    consent = await askConsent();
    if (consent === null) return;
    $('#consent').checked = consent;
  }
  const btn = $('#send');
  btn.disabled = true; btn.textContent = 'กำลังส่งต่อ…';
  try {
    const saved = await api.create({ ...card, name: consent ? name : maskName(name), consent });
    await openCard({ ...card, id: saved.id });
  } catch (e) {
    msg.textContent = 'บันทึกขึ้นเว็บไม่สำเร็จ ยังบันทึกภาพได้ กดส่งอีกครั้งภายหลัง';
    await openCard(card);
  } finally { btn.disabled = false; btn.textContent = 'ส่งต่อความสุข'; }
};

/* ---------- การ์ดทั้งหมด ---------- */
let page = 0, gridRun = 0, pageCount = 1, gridTimer;
const PAGE_MS = 6000, REFRESH_MS = 30000; // เลื่อนหน้าอัตโนมัติ / มีหน้าเดียวโหลดการ์ดใหม่ทุก 30 วินาที
function scheduleGrid() {
  clearTimeout(gridTimer);
  gridTimer = setTimeout(() => {
    if (!$('#all').classList.contains('on')) return;
    if (document.hidden || !$('#modal').hidden) return scheduleGrid();
    page = (page + 1) % pageCount; // หน้าสุดท้ายแล้ววนกลับหน้าแรก (การ์ดล่าสุด)
    loadGrid(true);
  }, pageCount > 1 ? PAGE_MS : REFRESH_MS);
}
async function loadGrid(auto) {
  clearTimeout(gridTimer);
  const run = ++gridRun, grid = $('#grid');
  const landscape = innerWidth > innerHeight;
  const cols = landscape ? (innerWidth > 1000 ? 4 : 3) : (innerWidth > 600 ? 3 : 2);
  const rows = landscape ? (innerHeight > 650 ? 2 : 1) : (innerHeight > 620 ? 3 : 2);
  const size = cols * rows;
  grid.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
  grid.style.gridTemplateRows = `repeat(${rows},minmax(0,1fr))`;
  if (!auto) grid.textContent = 'กำลังโหลด…';
  $('.demo').hidden = !!API;
  try {
    const { total, items } = await api.list(page, size);
    if (run !== gridRun) return;
    const pages = Math.max(1, Math.ceil(total / size));
    pageCount = pages;
    if (page >= pages) { page = auto ? 0 : pages - 1; return loadGrid(auto); }
    const cells = [], draws = [];
    for (const card of items) {
      const cell = document.createElement('div'), c = document.createElement('canvas');
      cell.className = 'cell'; cell.append(c); cells.push(cell);
      c.onclick = () => openCard(card);
      draws.push(draw(c, card, true).catch(() => {}));
    }
    if (auto) await Promise.all(draws); // วาดเสร็จก่อนค่อยสลับ ไม่ให้จอว่าง
    if (run !== gridRun) return;
    const key = items.map(c => c.id).join();
    const changed = key !== grid.dataset.key;
    grid.dataset.key = key;
    if (!items.length) grid.textContent = 'ยังไม่มีการ์ด มาส่งความสุขเป็นคนแรกกัน';
    else grid.replaceChildren(...cells);
    if (auto && changed && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      grid.animate([{ opacity: 0, transform: 'translateX(48px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'ease-out' });
    $('#pinfo').textContent = `หน้า ${page + 1} / ${pages}`;
    $('#pprev').disabled = page === 0;
    $('#pnext').disabled = page >= pages - 1;
  } catch (e) {
    if (run === gridRun && !auto) grid.textContent = 'โหลดรายการไม่สำเร็จ แตะแท็บนี้อีกครั้ง';
  }
  if (run === gridRun) scheduleGrid();
}
// แตะหน้าจอหรือปิดการ์ดแล้ว เริ่มนับเวลาใหม่
for (const el of ['#all', '#close']) $(el).addEventListener('pointerdown', scheduleGrid);
$('#close').addEventListener('click', scheduleGrid);
$('#pprev').onclick = () => { page--; loadGrid(); };
$('#pnext').onclick = () => { page++; loadGrid(); };

let resizeTimer, lastSize = `${innerWidth}x${innerHeight}`;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const [w, h] = lastSize.split('x').map(Number);
    lastSize = `${innerWidth}x${innerHeight}`;
    if (w === innerWidth && Math.abs(h - innerHeight) < 200) return; // แป้นพิมพ์มือถือเปิด/ปิด
    if ($('#home').classList.contains('on')) renderSlides();
    if ($('#all').classList.contains('on')) loadGrid();
  }, 250);
});

/* ---------- เพลง ---------- */
const bgm = $('#bgm'), musicBtn = $('#music');
let wantMusic = true;
const syncMusic = () => musicBtn.classList.toggle('off', bgm.paused);
bgm.onplay = bgm.onpause = syncMusic;
const play = () => bgm.play().catch(syncMusic);
musicBtn.onclick = () => { wantMusic = bgm.paused; wantMusic ? play() : bgm.pause(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) bgm.pause(); else if (wantMusic && $('#splash').hidden) play();
});

/* ---------- เริ่มต้น ---------- */
$('#enter').onclick = async () => {
  $('#splash').hidden = true;
  play();
  const id = new URLSearchParams(location.search).get('card');
  if (id) { try { const card = await api.get(id); if (card) openCard(card); } catch (e) {} }
};
mark(); syncMusic(); loadHome();
})();
