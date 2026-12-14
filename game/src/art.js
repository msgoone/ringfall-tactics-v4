// BANNERLINE art: chunky canvas units, terrain, and giant banner flags.
// Every silhouette is drawn from primitives so classes read at thumbnail size.

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawTerrainTile(ctx, code, x, y, t, flip) {
  const base = flip ? '#79b657' : '#83c05f';
  ctx.fillStyle = base;
  ctx.fillRect(x, y, t, t);
  ctx.strokeStyle = 'rgba(46,90,40,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, t - 1, t - 1);
  if (code === 'R') {
    ctx.fillStyle = '#2e8fd8';
    ctx.fillRect(x, y, t, t);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + t * (0.25 + i * 0.25), y + t * (0.3 + (i % 2) * 0.35), t * 0.11, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  } else if (code === 'B') {
    ctx.fillStyle = '#2e8fd8';
    ctx.fillRect(x, y, t, t);
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(x, y + t * 0.18, t, t * 0.64);
    ctx.strokeStyle = '#7c5225';
    ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (t / 4) * i, y + t * 0.18);
      ctx.lineTo(x + (t / 4) * i, y + t * 0.82);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5f2c';
    ctx.fillRect(x, y + t * 0.12, t, 6);
    ctx.fillRect(x, y + t * 0.82, t, 6);
  } else if (code === 'F') {
    for (const [fx, fy, s] of [[0.3, 0.62, 0.34], [0.62, 0.5, 0.42], [0.45, 0.78, 0.3]]) {
      ctx.fillStyle = '#5d4020';
      ctx.fillRect(x + t * fx - 3, y + t * fy, 6, t * 0.2);
      ctx.fillStyle = '#1e6b34';
      ctx.beginPath();
      ctx.moveTo(x + t * fx, y + t * (fy - s));
      ctx.lineTo(x + t * (fx - s * 0.42), y + t * fy);
      ctx.lineTo(x + t * (fx + s * 0.42), y + t * fy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b8a46';
      ctx.beginPath();
      ctx.moveTo(x + t * fx, y + t * (fy - s));
      ctx.lineTo(x + t * fx, y + t * fy);
      ctx.lineTo(x + t * (fx + s * 0.42), y + t * fy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (code === 'H') {
    ctx.fillStyle = '#c9a45c';
    ctx.beginPath();
    ctx.moveTo(x + t * 0.08, y + t * 0.85);
    ctx.lineTo(x + t * 0.5, y + t * 0.22);
    ctx.lineTo(x + t * 0.92, y + t * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e3c37e';
    ctx.beginPath();
    ctx.moveTo(x + t * 0.5, y + t * 0.22);
    ctx.lineTo(x + t * 0.68, y + t * 0.5);
    ctx.lineTo(x + t * 0.34, y + t * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a6a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + t * 0.36, y + t * 0.68);
    ctx.lineTo(x + t * 0.5, y + t * 0.55);
    ctx.lineTo(x + t * 0.64, y + t * 0.68);
    ctx.stroke();
  } else if (code === 'W') {
    ctx.fillStyle = '#8d93a5';
    ctx.fillRect(x + 3, y + 3, t - 6, t - 6);
    ctx.fillStyle = '#aab1c2';
    ctx.fillRect(x + 3, y + 3, t - 6, t * 0.3);
    ctx.strokeStyle = '#565d70';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, t - 6, t - 6);
    ctx.beginPath();
    ctx.moveTo(x + 3, y + t * 0.52);
    ctx.lineTo(x + t - 3, y + t * 0.52);
    ctx.moveTo(x + t * 0.5, y + 3);
    ctx.lineTo(x + t * 0.5, y + t * 0.52);
    ctx.moveTo(x + t * 0.28, y + t * 0.52);
    ctx.lineTo(x + t * 0.28, y + t - 3);
    ctx.moveTo(x + t * 0.74, y + t * 0.52);
    ctx.lineTo(x + t * 0.74, y + t - 3);
    ctx.stroke();
  }
}

// Giant flag on a pole. owner: 'hero' blue, 'raider' red, 'none' grey.
export function drawBanner(ctx, x, y, t, owner, letter, wave) {
  const col = owner === 'hero' ? '#2e7fe8' : owner === 'raider' ? '#e8452e' : '#9aa3b5';
  const dark = owner === 'hero' ? '#174a8f' : owner === 'raider' ? '#8f2113' : '#5d6577';
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + t / 2, y + t * 0.9, t * 0.3, t * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(x + 4, y + 4, t - 8, t - 8);
  ctx.setLineDash([]);
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(x + t * 0.46, y + t * 0.06, 6, t * 0.84);
  ctx.fillStyle = '#f2c230';
  ctx.beginPath();
  ctx.arc(x + t * 0.46 + 3, y + t * 0.06, 6, 0, Math.PI * 2);
  ctx.fill();
  const wob = Math.sin(wave) * 3;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x + t * 0.46 + 6, y + t * 0.1);
  ctx.quadraticCurveTo(x + t * 0.75, y + t * 0.04 + wob, x + t * 0.97, y + t * 0.16 + wob);
  ctx.quadraticCurveTo(x + t * 0.75, y + t * 0.3, x + t * 0.46 + 6, y + t * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(t * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, x + t * 0.68, y + t * 0.24 + wob / 2);
}

// Chunky unit: big body, head, class weapon. kind decides silhouette.
export function drawUnit(ctx, kind, color, dark, cx, cy, s, facing, bob) {
  const y = cy + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.46, s * 0.34, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // body: trapezoid tunic
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, y + s * 0.44);
  ctx.lineTo(cx - s * 0.2, y - s * 0.05);
  ctx.lineTo(cx + s * 0.2, y - s * 0.05);
  ctx.lineTo(cx + s * 0.3, y + s * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.fillRect(cx - s * 0.24, y + s * 0.22, s * 0.48, s * 0.09);
  // head
  ctx.fillStyle = '#f6c98f';
  ctx.beginPath();
  ctx.arc(cx, y - s * 0.24, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,20,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#26221e';
  ctx.beginPath();
  ctx.arc(cx - s * 0.07 + facing * 2, y - s * 0.25, 2.6, 0, Math.PI * 2);
  ctx.arc(cx + s * 0.08 + facing * 2, y - s * 0.25, 2.6, 0, Math.PI * 2);
  ctx.fill();
  const hx = cx + facing * s * 0.3;
  const hy = y + s * 0.05;
  ctx.lineCap = 'round';
  if (kind === 'knight') {
    ctx.fillStyle = '#cfd8e6';
    ctx.beginPath();
    ctx.arc(cx, y - s * 0.3, s * 0.23, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e8452e';
    ctx.fillRect(cx - 3, y - s * 0.62, 6, s * 0.2);
    // shield
    ctx.fillStyle = '#2e7fe8';
    ctx.beginPath();
    ctx.moveTo(cx - facing * s * 0.42, y - s * 0.12);
    ctx.lineTo(cx - facing * s * 0.14, y - s * 0.12);
    ctx.lineTo(cx - facing * s * 0.14, y + s * 0.22);
    ctx.lineTo(cx - facing * s * 0.28, y + s * 0.42);
    ctx.lineTo(cx - facing * s * 0.42, y + s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawSword(ctx, hx, hy, facing, s);
  } else if (kind === 'lancer') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx, y - s * 0.32, s * 0.22, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#8a5f2c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - facing * s * 0.3, y + s * 0.4);
    ctx.lineTo(cx + facing * s * 0.55, y - s * 0.55);
    ctx.stroke();
    ctx.fillStyle = '#e8edf5';
    ctx.beginPath();
    ctx.moveTo(cx + facing * s * 0.68, y - s * 0.68);
    ctx.lineTo(cx + facing * s * 0.44, y - s * 0.5);
    ctx.lineTo(cx + facing * s * 0.58, y - s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#19b8a6';
    ctx.beginPath();
    ctx.moveTo(cx + facing * s * 0.5, y - s * 0.48);
    ctx.lineTo(cx + facing * s * 0.28, y - s * 0.34);
    ctx.lineTo(cx + facing * s * 0.46, y - s * 0.26);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'archer' || kind === 'bowman') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx, y - s * 0.28, s * 0.24, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(cx + s * 0.24, y - s * 0.1);
    ctx.lineTo(cx - s * 0.24, y - s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5f2c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(hx, hy - s * 0.08, s * 0.34, -Math.PI * 0.42, Math.PI * 0.42, facing < 0);
    ctx.stroke();
    ctx.strokeStyle = '#f4f0e2';
    ctx.lineWidth = 2;
    const bx = hx + facing * s * 0.34 * Math.cos(Math.PI * 0.42);
    ctx.beginPath();
    ctx.moveTo(bx, hy - s * 0.08 - s * 0.34 * Math.sin(Math.PI * 0.42));
    ctx.lineTo(bx, hy - s * 0.08 + s * 0.34 * Math.sin(Math.PI * 0.42));
    ctx.stroke();
    ctx.strokeStyle = '#5d4020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - facing * s * 0.1, hy - s * 0.08);
    ctx.lineTo(hx + facing * s * 0.42, hy - s * 0.08);
    ctx.stroke();
  } else if (kind === 'mage' || kind === 'shaman') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx, y - s * 0.78);
    ctx.lineTo(cx - s * 0.3, y - s * 0.28);
    ctx.lineTo(cx + s * 0.3, y - s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - s * 0.34, y - s * 0.32, s * 0.68, 6);
    ctx.strokeStyle = '#8a5f2c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx, y + s * 0.42);
    ctx.lineTo(hx, y - s * 0.5);
    ctx.stroke();
    ctx.fillStyle = kind === 'mage' ? '#ffd94d' : '#ff5d8f';
    star(ctx, hx, y - s * 0.58, s * 0.17);
  } else if (kind === 'cleric') {
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.arc(cx, y - s * 0.32, s * 0.22, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, y - s * 0.52, s * 0.18, s * 0.06, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx - 3, y - s * 0.34, 6, s * 0.44);
    ctx.fillRect(hx - s * 0.13, y - s * 0.22, s * 0.26, 6);
    ctx.strokeStyle = '#d9a71c';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx - 3, y - s * 0.34, 6, s * 0.44);
  } else if (kind === 'brute') {
    ctx.strokeStyle = '#f4e3c2';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx - s * 0.2, y - s * 0.34, s * 0.13, Math.PI * 0.6, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + s * 0.2, y - s * 0.34, s * 0.13, Math.PI * 1.3, Math.PI * 0.4, true);
    ctx.stroke();
    ctx.fillStyle = '#3a3f4d';
    ctx.fillRect(cx - s * 0.2, y - s * 0.48, s * 0.4, s * 0.14);
    // axe
    ctx.strokeStyle = '#8a5f2c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx - facing * s * 0.1, y + s * 0.36);
    ctx.lineTo(hx + facing * s * 0.18, y - s * 0.34);
    ctx.stroke();
    ctx.fillStyle = '#cfd8e6';
    ctx.beginPath();
    ctx.arc(hx + facing * s * 0.2, y - s * 0.3, s * 0.2, -Math.PI * 0.5, Math.PI * 0.55, facing < 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'stinger') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.24, y - s * 0.3);
    ctx.lineTo(cx, y - s * 0.62);
    ctx.lineTo(cx + s * 0.24, y - s * 0.3);
    ctx.closePath();
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#e8edf5';
      ctx.beginPath();
      ctx.moveTo(cx + side * s * 0.3, y + s * 0.02);
      ctx.lineTo(cx + side * s * 0.55, y - s * 0.18);
      ctx.lineTo(cx + side * s * 0.42, y + s * 0.14);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawSword(ctx, hx, hy, facing, s) {
  ctx.strokeStyle = '#e8edf5';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + facing * s * 0.34, hy - s * 0.42);
  ctx.stroke();
  ctx.strokeStyle = '#f2c230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - facing * s * 0.08, hy + s * 0.08);
  ctx.lineTo(hx + facing * s * 0.1, hy - s * 0.1);
  ctx.stroke();
}

function star(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
