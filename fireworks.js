/* พลุบนพื้นหลังของเว็บ (อยู่หลังเนื้อหา ไม่ติดไปกับภาพการ์ด) */
(() => {
  const cv = document.getElementById('fireworks');
  if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = cv.getContext('2d');
  const HUES = [44, 38, 50, 345, 200, 140, 280];
  let W, H, rockets = [], sparks = [], last = 0, next = 0, raf = 0;
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  const rand = (a, b) => a + Math.random() * (b - a);
  function burst(x, y, hue) {
    const n = 70, power = Math.min(W, H) * rand(.2, .34);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rand(-.05, .05), v = power * (i % 3 ? rand(.75, 1) : rand(.35, .6));
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1.1, 1.7), age: 0, hue: hue + rand(-8, 8) });
    }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((t - last) / 1000 || 0, .05); last = t;
    // จางของเดิมเพื่อให้เกิดหางพลุ
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(.82, dt * 60)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    if (t > next && rockets.length < 3) {
      next = t + rand(450, 1100);
      rockets.push({ x: rand(.08, .92) * W, y: H, to: rand(.1, .55) * H, hue: HUES[Math.random() * HUES.length | 0] });
    }
    rockets = rockets.filter(r => {
      r.y -= H * .85 * dt;
      ctx.fillStyle = `hsl(${r.hue},100%,80%)`; ctx.fillRect(r.x - 1, r.y, 2, 6);
      if (r.y > r.to) return true;
      burst(r.x, r.y, r.hue); return false;
    });
    sparks = sparks.filter(s => {
      s.age += dt;
      if (s.age >= s.life) return false;
      const drag = Math.pow(.2, dt);
      s.vx *= drag; s.vy = s.vy * drag + 70 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const k = 1 - s.age / s.life;
      ctx.fillStyle = `hsla(${s.hue},100%,${60 + 30 * k}%,${k})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, 1 + 1.3 * k, 0, 7); ctx.fill();
      return true;
    });
  }
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  size(); start();
})();
