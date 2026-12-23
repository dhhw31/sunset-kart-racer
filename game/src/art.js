// Procedural canvas art: karts, roadside scenery and item boxes, all drawn
// from paths so the game needs no image files and works fully offline.

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A kart seen from behind: fat rear tyres, sculpted body, spoiler, exhausts
// and a helmeted driver. `w` is the kart width in pixels, `baseY` the road
// line under its tyres. opts: {body, accent, helmet, suit, number, steer,
// boost (0..1 flame), shield, t (animation clock)}
export function drawKart(ctx, cx, baseY, w, o) {
  const h = w * 0.82;
  const lean = (o.steer || 0) * w * 0.085;
  const bob = Math.sin((o.t || 0) * 22 + (o.phase || 0)) * w * 0.006;

  ctx.save();
  ctx.translate(cx, baseY);
  // ground shadow
  ellipse(ctx, 0, -h * 0.015, w * 0.52, h * 0.075, 'rgba(24,8,32,0.42)');
  ctx.translate(lean, bob);
  ctx.rotate((o.steer || 0) * 0.085);

  const tyre = '#191423', hub = '#e8e2f2';
  // rear tyres (big, foreground) and front tyres peeking out
  for (const s of [-1, 1]) {
    rr(ctx, s * w * 0.375 - w * 0.115, -h * 0.44, w * 0.23, h * 0.44, w * 0.07);
    ctx.fillStyle = tyre; ctx.fill();
    rr(ctx, s * w * 0.375 - w * 0.115, -h * 0.44, w * 0.23, h * 0.10, w * 0.05);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    ellipse(ctx, s * w * 0.375, -h * 0.14, w * 0.058, h * 0.078, hub);
    ellipse(ctx, s * w * 0.375, -h * 0.14, w * 0.027, h * 0.040, o.accent);
    // tyre tread chevrons so the fat rear tyres read as rubber, not blobs
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = Math.max(1.2, w * 0.014); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ty = -h * (0.34 - i * 0.11);
      ctx.beginPath();
      ctx.moveTo(s * w * 0.375 - w * 0.075, ty);
      ctx.lineTo(s * w * 0.375, ty + h * 0.035);
      ctx.lineTo(s * w * 0.375 + w * 0.075, ty);
      ctx.stroke();
    }
    // sunset rim light on the outer tyre edge
    ctx.strokeStyle = 'rgba(255,170,90,0.55)';
    ctx.lineWidth = Math.max(1.2, w * 0.012);
    ctx.beginPath();
    ctx.moveTo(s * w * 0.485, -h * 0.40);
    ctx.quadraticCurveTo(s * w * 0.50, -h * 0.22, s * w * 0.485, -h * 0.05);
    ctx.stroke();
    rr(ctx, s * w * 0.30 - w * 0.055, -h * 0.52, w * 0.11, h * 0.30, w * 0.04);
    ctx.fillStyle = '#241b33'; ctx.fill();
  }

  // main body shell
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.62, 0, -h * 0.05);
  bodyGrad.addColorStop(0, o.bodyLight || o.body);
  bodyGrad.addColorStop(0.55, o.body);
  bodyGrad.addColorStop(1, o.bodyDark || o.body);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.40, -h * 0.10);
  ctx.quadraticCurveTo(-w * 0.44, -h * 0.40, -w * 0.30, -h * 0.50);
  ctx.quadraticCurveTo(-w * 0.16, -h * 0.60, 0, -h * 0.60);
  ctx.quadraticCurveTo(w * 0.16, -h * 0.60, w * 0.30, -h * 0.50);
  ctx.quadraticCurveTo(w * 0.44, -h * 0.40, w * 0.40, -h * 0.10);
  ctx.quadraticCurveTo(w * 0.20, -h * 0.02, 0, -h * 0.02);
  ctx.quadraticCurveTo(-w * 0.20, -h * 0.02, -w * 0.40, -h * 0.10);
  ctx.closePath(); ctx.fill();
  // dark cartoon outline + warm top rim: separates the kart from the road
  // and from rival karts at a glance, which is what the cover frame needs
  ctx.strokeStyle = 'rgba(28,10,44,0.55)';
  ctx.lineWidth = Math.max(1.5, w * 0.010); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,150,0.75)';
  ctx.lineWidth = Math.max(1.2, w * 0.009); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.30, -h * 0.50);
  ctx.quadraticCurveTo(-w * 0.16, -h * 0.60, 0, -h * 0.60);
  ctx.quadraticCurveTo(w * 0.16, -h * 0.60, w * 0.30, -h * 0.50);
  ctx.stroke();
  // side pods + racing stripe
  for (const s of [-1, 1]) {
    rr(ctx, s * w * 0.315 - w * 0.070, -h * 0.30, w * 0.14, h * 0.155, w * 0.045);
    ctx.fillStyle = o.accent; ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.055, -h * 0.60); ctx.lineTo(w * 0.055, -h * 0.60);
  ctx.lineTo(w * 0.085, -h * 0.08); ctx.lineTo(-w * 0.085, -h * 0.08);
  ctx.closePath(); ctx.fill();
  // number plate
  rr(ctx, -w * 0.115, -h * 0.40, w * 0.23, h * 0.24, w * 0.035);
  ctx.fillStyle = '#fff7e8'; ctx.fill();
  ctx.strokeStyle = 'rgba(30,16,48,0.35)'; ctx.lineWidth = Math.max(1, w * 0.008); ctx.stroke();
  ctx.fillStyle = '#2a1745';
  ctx.font = `italic 900 ${h * 0.19}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(o.number), 0, -h * 0.27);

  // exhaust pipes
  for (const s of [-1, 1]) {
    rr(ctx, s * w * 0.235 - w * 0.045, -h * 0.22, w * 0.09, h * 0.13, w * 0.03);
    ctx.fillStyle = '#4a4360'; ctx.fill();
    ellipse(ctx, s * w * 0.235, -h * 0.095, w * 0.034, h * 0.028, '#120c1e');
  }

  // boost flames from the twin exhausts (behind the bodywork)
  if (o.boost > 0) {
    for (const s of [-1, 1]) {
      const fx = s * w * 0.235, fy = -h * 0.16;
      const len = h * (0.20 + 0.27 * o.boost) * (1 + 0.18 * Math.sin((o.t || 0) * 40 + s));
      const grad = ctx.createLinearGradient(fx, fy, fx, fy + len);
      grad.addColorStop(0, 'rgba(255,246,190,0.98)');
      grad.addColorStop(0.35, 'rgba(255,170,40,0.95)');
      grad.addColorStop(0.75, 'rgba(255,80,30,0.75)');
      grad.addColorStop(1, 'rgba(200,30,60,0)');
      // soft outer glow first, then the flame cone, then a pale core
      const glow = ctx.createRadialGradient(fx, fy + len * 0.35, 2, fx, fy + len * 0.35, w * 0.17);
      glow.addColorStop(0, 'rgba(255,180,70,0.55)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(fx, fy + len * 0.35, w * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.052, fy);
      ctx.quadraticCurveTo(fx - w * 0.02, fy + len * 0.6, fx, fy + len);
      ctx.quadraticCurveTo(fx + w * 0.02, fy + len * 0.6, fx + w * 0.052, fy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,252,225,0.92)';
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.020, fy + len * 0.04);
      ctx.quadraticCurveTo(fx, fy + len * 0.42, fx, fy + len * 0.58);
      ctx.quadraticCurveTo(fx, fy + len * 0.42, fx + w * 0.020, fy + len * 0.04);
      ctx.closePath(); ctx.fill();
    }
  }

  // rear spoiler on struts
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#241b33';
    ctx.fillRect(s * w * 0.20 - w * 0.020, -h * 0.80, w * 0.040, h * 0.30);
  }
  rr(ctx, -w * 0.37, -h * 0.845, w * 0.74, h * 0.062, w * 0.025);
  ctx.fillStyle = o.accent; ctx.fill();
  rr(ctx, -w * 0.37, -h * 0.845, w * 0.74, h * 0.024, w * 0.012);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
  for (const s of [-1, 1]) {
    rr(ctx, s * w * 0.37 - w * 0.016, -h * 0.885, w * 0.032, h * 0.115, w * 0.012);
    ctx.fillStyle = o.bodyDark || o.body; ctx.fill();
  }

  // seat + driver torso + arms to the wheel
  rr(ctx, -w * 0.20, -h * 0.78, w * 0.40, h * 0.34, w * 0.09);
  ctx.fillStyle = '#2c2140'; ctx.fill();
  rr(ctx, -w * 0.165, -h * 0.80, w * 0.33, h * 0.36, w * 0.10);
  ctx.fillStyle = o.suit; ctx.fill();
  ctx.fillStyle = o.accent;
  ctx.fillRect(-w * 0.165, -h * 0.66, w * 0.33, h * 0.055);
  for (const s of [-1, 1]) {
    ctx.strokeStyle = o.suit;
    ctx.lineWidth = w * 0.085; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * w * 0.15, -h * 0.72);
    ctx.quadraticCurveTo(s * w * 0.27, -h * 0.62, s * w * 0.20, -h * 0.50);
    ctx.stroke();
    ellipse(ctx, s * w * 0.20, -h * 0.50, w * 0.045, h * 0.045, '#f2c79b');
  }
  // steering wheel rim peeking over the dash
  ctx.strokeStyle = '#1c1429'; ctx.lineWidth = w * 0.035;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.52, w * 0.17, h * 0.075, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();

  // helmet with stripe and visor shadow
  const hy = -h * 0.93, hr = w * 0.175;
  const helmGrad = ctx.createRadialGradient(-hr * 0.35, hy - hr * 0.4, hr * 0.2, 0, hy, hr * 1.25);
  helmGrad.addColorStop(0, o.helmetLight || o.helmet);
  helmGrad.addColorStop(1, o.helmet);
  ellipse(ctx, 0, hy, hr, hr * 1.04, helmGrad);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, hy, hr, hr * 1.04, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = o.accent;
  ctx.fillRect(-hr * 0.19, hy - hr * 1.1, hr * 0.38, hr * 2.2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-hr * 0.065, hy - hr * 1.1, hr * 0.13, hr * 2.2);
  ctx.fillStyle = 'rgba(20,10,36,0.28)';
  ctx.fillRect(-hr, hy + hr * 0.55, hr * 2, hr * 0.6);
  ctx.restore();
  ellipse(ctx, -hr * 0.42, hy - hr * 0.48, hr * 0.30, hr * 0.18, 'rgba(255,255,255,0.55)');

  if (o.shield) {
    const pulse = 1 + 0.03 * Math.sin((o.t || 0) * 6);
    ctx.strokeStyle = 'rgba(120,230,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.012);
    ctx.fillStyle = 'rgba(120,220,255,0.13)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.56 * pulse, h * 0.58 * pulse, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ellipse(ctx, -w * 0.30, -h * 0.82, w * 0.10, h * 0.05, 'rgba(255,255,255,0.5)');
  }
  ctx.restore();
}

// --- roadside scenery -------------------------------------------------------
// Each sprite is drawn with its base at (x, baseY) and a nominal width w.

export function drawPalm(ctx, x, baseY, w, t, phase = 0) {
  const h = w * 2.1;
  ctx.save(); ctx.translate(x, baseY);
  ellipse(ctx, 0, 0, w * 0.34, w * 0.07, 'rgba(24,8,32,0.30)');
  ctx.strokeStyle = '#7a4a2b'; ctx.lineCap = 'round';
  ctx.lineWidth = w * 0.11;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(w * 0.10, -h * 0.55, w * 0.30, -h * 0.92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = w * 0.035;
  for (let i = 1; i <= 4; i++) {
    const yy = -h * 0.18 * i, xx = w * 0.30 * (i / 5) ** 2;
    ctx.beginPath(); ctx.moveTo(xx - w * 0.05, yy); ctx.lineTo(xx + w * 0.06, yy - w * 0.03); ctx.stroke();
  }
  const tx = w * 0.30, ty = -h * 0.92;
  const sway = Math.sin(t * 1.4 + phase) * 0.04;
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI * (0.05 + i * 0.15) + sway;
    const len = w * (0.95 - Math.abs(i - 3) * 0.07);
    const ex = tx + Math.cos(ang) * len * (i < 3 ? -1 : 1) * (i === 3 ? 0.25 : 1);
    const ey = ty - Math.sin(ang) * len * 0.55 + len * 0.38;
    ctx.strokeStyle = i % 2 ? '#1e7a4f' : '#27a05f';
    ctx.lineWidth = w * 0.075;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + (ex - tx) * 0.55, ty - len * 0.34, ex, ey);
    ctx.stroke();
  }
  ellipse(ctx, tx - w * 0.07, ty + w * 0.05, w * 0.075, w * 0.075, '#8a5a30');
  ellipse(ctx, tx + w * 0.08, ty + w * 0.07, w * 0.065, w * 0.065, '#754a26');
  ctx.restore();
}

export function drawRock(ctx, x, baseY, w) {
  const h = w * 0.62;
  ctx.save(); ctx.translate(x, baseY);
  ellipse(ctx, 0, 0, w * 0.52, w * 0.09, 'rgba(24,8,32,0.30)');
  const grad = ctx.createLinearGradient(0, -h, 0, 0);
  grad.addColorStop(0, '#9a8fb5'); grad.addColorStop(1, '#5d5178');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0); ctx.lineTo(-w * 0.34, -h * 0.62); ctx.lineTo(-w * 0.08, -h);
  ctx.lineTo(w * 0.28, -h * 0.78); ctx.lineTo(w * 0.5, -h * 0.30); ctx.lineTo(w * 0.46, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,140,0.35)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.08, -h); ctx.lineTo(w * 0.28, -h * 0.78); ctx.lineTo(w * 0.10, -h * 0.42);
  ctx.lineTo(-w * 0.20, -h * 0.55); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawUmbrella(ctx, x, baseY, w, flip = 1) {
  const h = w * 1.15;
  ctx.save(); ctx.translate(x, baseY); ctx.scale(flip, 1);
  ellipse(ctx, 0, 0, w * 0.5, w * 0.08, 'rgba(24,8,32,0.28)');
  ctx.strokeStyle = '#e8ddc8'; ctx.lineWidth = w * 0.045; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.10, -h * 0.82); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fff3df' : '#ff5d47';
    ctx.beginPath();
    ctx.moveTo(w * 0.10, -h);
    const a1 = Math.PI * (i / 6), a2 = Math.PI * ((i + 1) / 6);
    ctx.lineTo(w * 0.10 - Math.cos(a1) * w * 0.62, -h * 0.80 + Math.sin(a1) * w * 0.10);
    ctx.lineTo(w * 0.10 - Math.cos(a2) * w * 0.62, -h * 0.80 + Math.sin(a2) * w * 0.10);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawBillboard(ctx, x, baseY, w) {
  const h = w * 1.05;
  ctx.save(); ctx.translate(x, baseY);
  ellipse(ctx, 0, 0, w * 0.4, w * 0.06, 'rgba(24,8,32,0.3)');
  ctx.fillStyle = '#4a3a63';
  ctx.fillRect(-w * 0.30, -h * 0.52, w * 0.07, h * 0.52);
  ctx.fillRect(w * 0.23, -h * 0.52, w * 0.07, h * 0.52);
  const grad = ctx.createLinearGradient(0, -h, 0, -h * 0.45);
  grad.addColorStop(0, '#ff9a3d'); grad.addColorStop(1, '#e83e6b');
  rr(ctx, -w * 0.55, -h, w * 1.1, h * 0.56, w * 0.05);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#fff3df'; ctx.lineWidth = w * 0.03; ctx.stroke();
  ellipse(ctx, -w * 0.30, -h * 0.72, w * 0.13, w * 0.13, '#ffe9a8');
  ctx.fillStyle = '#fff7e8';
  ctx.font = `italic 900 ${w * 0.20}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET', w * 0.10, -h * 0.80);
  ctx.fillText('COAST', w * 0.10, -h * 0.58);
  ctx.restore();
}

export function drawFlag(ctx, x, baseY, w, t, phase = 0) {
  const h = w * 2.6;
  ctx.save(); ctx.translate(x, baseY);
  ctx.strokeStyle = '#e8e2f2'; ctx.lineWidth = Math.max(1.5, w * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.stroke();
  const wave = Math.sin(t * 5 + phase) * w * 0.08;
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.quadraticCurveTo(w * 0.45, -h + wave, w * 0.85, -h + w * 0.16 + wave);
  ctx.quadraticCurveTo(w * 0.45, -h + w * 0.34 + wave, 0, -h + w * 0.42);
  ctx.closePath(); ctx.fill();
  ellipse(ctx, 0, -h, w * 0.07, w * 0.07, '#ff5d47');
  ctx.restore();
}

export function drawLighthouse(ctx, x, baseY, w, t) {
  const h = w * 2.5;
  ctx.save(); ctx.translate(x, baseY);
  ellipse(ctx, 0, 0, w * 0.55, w * 0.09, 'rgba(24,8,32,0.32)');
  // light beam sweeping over the sea
  const beam = 0.10 + 0.05 * Math.sin(t * 0.7);
  const bg = ctx.createLinearGradient(0, -h * 0.94, w * 3.2, -h * 0.80);
  bg.addColorStop(0, `rgba(255,240,180,${beam + 0.16})`);
  bg.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.94); ctx.lineTo(w * 3.2, -h * 1.02); ctx.lineTo(w * 3.2, -h * 0.62);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const y0 = -h * (i / 5) * 0.84, y1 = -h * ((i + 1) / 5) * 0.84;
    const w0 = w * (0.42 - i * 0.035), w1 = w * (0.42 - (i + 1) * 0.035);
    ctx.fillStyle = i % 2 ? '#e83e4f' : '#fff3df';
    ctx.beginPath();
    ctx.moveTo(-w0, y0); ctx.lineTo(w0, y0); ctx.lineTo(w1, y1); ctx.lineTo(-w1, y1);
    ctx.closePath(); ctx.fill();
  }
  rr(ctx, -w * 0.30, -h * 0.97, w * 0.60, h * 0.14, w * 0.04);
  ctx.fillStyle = '#2c2140'; ctx.fill();
  ellipse(ctx, 0, -h * 0.90, w * 0.17, h * 0.055, '#ffe9a8');
  ctx.fillStyle = '#e83e4f';
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h * 0.97); ctx.lineTo(0, -h * 1.10); ctx.lineTo(w * 0.36, -h * 0.97);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Arch / gantry spanning the road. roadHalfPx = projected half road width.
export function drawArch(ctx, cx, baseY, roadHalfPx, kind, t) {
  const h = roadHalfPx * 0.98;
  const px = roadHalfPx * 1.22;
  ctx.save(); ctx.translate(cx, baseY);
  for (const s of [-1, 1]) {
    const grad = ctx.createLinearGradient(s * px - roadHalfPx * 0.09, 0, s * px + roadHalfPx * 0.09, 0);
    grad.addColorStop(0, '#3a2a55'); grad.addColorStop(0.5, '#6a4a8f'); grad.addColorStop(1, '#3a2a55');
    rr(ctx, s * px - roadHalfPx * 0.085, -h, roadHalfPx * 0.17, h, roadHalfPx * 0.04);
    ctx.fillStyle = grad; ctx.fill();
    ellipse(ctx, s * px, -h * 0.98, roadHalfPx * 0.10, roadHalfPx * 0.10, '#ffcf3f');
  }
  const bh = roadHalfPx * 0.30;
  const grad = ctx.createLinearGradient(-px, 0, px, 0);
  grad.addColorStop(0, '#e83e6b'); grad.addColorStop(0.5, '#ff7a3d'); grad.addColorStop(1, '#e83e6b');
  rr(ctx, -px - roadHalfPx * 0.10, -h - bh * 0.55, (px + roadHalfPx * 0.10) * 2, bh, roadHalfPx * 0.06);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,223,0.9)'; ctx.lineWidth = Math.max(1.5, roadHalfPx * 0.018); ctx.stroke();
  if (kind === 'gantry') {
    // chequered strip under the banner
    const sq = roadHalfPx * 0.11;
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = i % 2 ? '#1c1429' : '#fff7e8';
      ctx.fillRect(-px - roadHalfPx * 0.10 + i * sq, -h + bh * 0.45, sq, sq * 0.8);
      ctx.fillStyle = i % 2 ? '#fff7e8' : '#1c1429';
      ctx.fillRect(-px - roadHalfPx * 0.10 + i * sq, -h + bh * 0.45 + sq * 0.8, sq, sq * 0.8);
    }
  }
  ctx.fillStyle = '#fff7e8';
  ctx.font = `italic 900 ${bh * 0.58}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(60,10,40,0.55)'; ctx.shadowBlur = roadHalfPx * 0.03;
  ctx.shadowOffsetY = roadHalfPx * 0.02;
  ctx.fillText(kind === 'gantry' ? 'SUNSET KART GP' : 'SUNSET COAST', 0, -h - bh * 0.04);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  // string of pennants under the banner, fluttering
  const cols = ['#ffcf3f', '#2fd4c4', '#ff5d47', '#fff3df'];
  for (let i = 0; i <= 16; i++) {
    const fx = -px + (2 * px * i) / 16;
    const fy = -h + bh * 0.48 + Math.sin(t * 4 + i) * roadHalfPx * 0.012;
    ctx.fillStyle = cols[i % 4];
    ctx.beginPath();
    ctx.moveTo(fx - roadHalfPx * 0.045, fy);
    ctx.lineTo(fx + roadHalfPx * 0.045, fy);
    ctx.lineTo(fx, fy + roadHalfPx * 0.13);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Floating item box: rainbow cube with a glowing question mark.
export function drawItemBox(ctx, cx, baseY, w, t, phase = 0) {
  const bob = Math.sin(t * 3 + phase) * w * 0.10;
  const cy = baseY - w * 0.85 + bob;
  ctx.save(); ctx.translate(cx, cy);
  ellipse(ctx, 0, w * 0.85 - bob, w * 0.42, w * 0.09, 'rgba(24,8,32,0.35)');
  const glow = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.95);
  glow.addColorStop(0, 'rgba(255,220,120,0.55)');
  glow.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, w * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(t * 2.2 + phase) * 0.16);
  const s = w * 0.78;
  const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  grad.addColorStop(0, '#2fd4c4'); grad.addColorStop(0.5, '#3d8bff'); grad.addColorStop(1, '#b04dff');
  rr(ctx, -s / 2, -s / 2, s, s, s * 0.18);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
  rr(ctx, -s / 2, -s / 2, s, s * 0.42, s * 0.18);
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.font = `900 ${s * 0.72}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(40,10,80,0.6)'; ctx.shadowBlur = w * 0.06;
  ctx.fillText('?', 0, s * 0.04);
  ctx.restore();
}
