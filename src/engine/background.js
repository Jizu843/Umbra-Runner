// engine/background.js
// Fondo con parallax multicapa, todo por código.
// Capas: cielo, estrellas, edificios lejanos, edificios medios,
// niebla, neones y lluvia. Render eficiente para móvil.

// PRNG determinista (mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBackground(renderer, canvas) {
  const { ctx, palette } = renderer;
  const W = canvas.width;
  const H = canvas.height;

  // --- Cielo: gradiente cacheado ---
  const skyGradient = ctx.createLinearGradient(0, 0, 0, H);
  skyGradient.addColorStop(0, '#05050f');
  skyGradient.addColorStop(0.45, '#0d0d24');
  skyGradient.addColorStop(0.75, '#1a1030');
  skyGradient.addColorStop(1, '#2a1240');

  // --- Estrellas / bruma lejana ---
  const starRng = mulberry32(1337);
  const STARS_COUNT = 60;
  const stars = [];
  for (let i = 0; i < STARS_COUNT; i++) {
    stars.push({
      x: starRng() * W,
      y: starRng() * H * 0.6,
      size: starRng() < 0.85 ? 1 : 2,
      alpha: 0.3 + starRng() * 0.5,
      twinkle: starRng() * Math.PI * 2,
    });
  }

  // --- Edificios lejanos (siluetas góticas) ---
  const farRng = mulberry32(42);
  const FAR_PATTERN = 640; // ancho del patrón que se repite
  const farBuildings = [];
  {
    let x = 0;
    while (x < FAR_PATTERN) {
      const w = 24 + farRng() * 40;
      const h = 40 + farRng() * 70;
      const style = farRng();
      farBuildings.push({
        x,
        w,
        h,
        // Techo: 0 = plano, 1 = puntiagudo (gótico), 2 = escalonado
        roof: style < 0.4 ? 0 : style < 0.8 ? 1 : 2,
        roofH: 8 + farRng() * 18,
      });
      x += w + 4 + farRng() * 12;
    }
  }

  // --- Edificios medios (con ventanas) ---
  const midRng = mulberry32(99);
  const MID_PATTERN = 800;
  const midBuildings = [];
  {
    let x = 0;
    while (x < MID_PATTERN) {
      const w = 36 + midRng() * 50;
      const h = 70 + midRng() * 90;
      const windows = [];
      // Generar ventanas encendidas (algunas apagadas)
      const cols = Math.floor(w / 8);
      const rows = Math.floor(h / 10);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (midRng() < 0.35) {
            windows.push({
              x: 3 + c * 8,
              y: 4 + r * 10,
              w: 3,
              h: 4,
              color: midRng() < 0.7 ? '#00e5ff' : '#ff2a6d',
              flicker: midRng() < 0.2, // algunas parpadean
            });
          }
        }
      }
      midBuildings.push({
        x,
        w,
        h,
        roof: midRng() < 0.5 ? 0 : 1,
        roofH: 10 + midRng() * 16,
        windows,
      });
      x += w + 10 + midRng() * 20;
    }
  }

  // --- Neones (letreros brillantes) ---
  const neonRng = mulberry32(7);
  const NEON_PATTERN = 900;
  const neons = [];
  {
    let x = 0;
    while (x < NEON_PATTERN) {
      neons.push({
        x,
        y: 30 + neonRng() * (H * 0.45),
        w: 8 + neonRng() * 20,
        h: 4 + neonRng() * 6,
        color: neonRng() < 0.5 ? palette.neonCyan : palette.neonMagenta,
        blink: neonRng() < 0.4,
        blinkPhase: neonRng() * Math.PI * 2,
      });
      x += 60 + neonRng() * 120;
    }
  }

  // --- Lluvia (pool de gotas) ---
  const RAIN_COUNT = 60;
  const rain = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rain.push({
      x: Math.random() * W,
      y: Math.random() * H,
      len: 4 + Math.random() * 6,
      speed: 180 + Math.random() * 220,
      alpha: 0.15 + Math.random() * 0.25,
    });
  }

  // --- Factores de parallax ---
  const PARALLAX = {
    stars: 0.05,
    far: 0.2,
    mid: 0.45,
    fog: 0.5,
    neon: 0.6,
    rain: 1.2,
  };

  function update(dt) {
    // Lluvia cae
    for (const r of rain) {
      r.y += r.speed * dt;
      r.x -= r.speed * 0.3 * dt; // ligera inclinación
      if (r.y > H) {
        r.y = -r.len;
        r.x = Math.random() * W;
      }
      if (r.x < -r.len) {
        r.x = W + r.len;
      }
    }
  }

  function render(camera, time) {
    // --- 1. Cielo ---
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, W, H);

    // --- 2. Estrellas ---
    const starOffset = -camera.x * PARALLAX.stars;
    ctx.save();
    for (const s of stars) {
      // Repetición horizontal del patrón de estrellas
      let sx = (s.x + starOffset) % W;
      if (sx < 0) sx += W;
      const tw = 0.6 + 0.4 * Math.sin(time * 1.5 + s.twinkle);
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillStyle = '#b8d8ff';
      ctx.fillRect(Math.floor(sx), Math.floor(s.y), s.size, s.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // --- 3. Edificios lejanos ---
    drawLayerBuildings(farBuildings, FAR_PATTERN, PARALLAX.far, camera.x, '#0b0b1a', null, H);

    // --- 4. Edificios medios (con ventanas) ---
    drawMidBuildings(midBuildings, MID_PATTERN, PARALLAX.mid, camera.x, '#12122a', H, time);

    // --- 5. Niebla ---
    drawFog(camera.x, time, H, W);

    // --- 6. Neones ---
    drawNeons(neons, NEON_PATTERN, PARALLAX.neon, camera.x, time);

    // --- 7. Lluvia ---
    ctx.save();
    ctx.strokeStyle = '#7fb8ff';
    ctx.lineWidth = 1;
    for (const r of rain) {
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.3, r.y + r.len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Dibuja una capa de edificios (siluetas) con repetición del patrón
  function drawLayerBuildings(buildings, pattern, factor, camX, color, _unused, H) {
    const offset = -(camX * factor) % pattern;
    const baseY = H;

    // Cuántas veces repetimos el patrón para cubrir la pantalla
    const startX = offset - pattern;
    const endX = offset + W + pattern;

    for (let rep = startX; rep < endX; rep += pattern) {
      for (const b of buildings) {
        const bx = rep + b.x;
        if (bx + b.w < 0 || bx > W) continue;

        const topY = baseY - b.h;
        ctx.fillStyle = color;
        ctx.fillRect(bx, topY, b.w, b.h);

        // Techo
        if (b.roof === 1) {
          // Puntiagudo (gótico)
          ctx.beginPath();
          ctx.moveTo(bx, topY);
          ctx.lineTo(bx + b.w / 2, topY - b.roofH);
          ctx.lineTo(bx + b.w, topY);
          ctx.closePath();
          ctx.fill();
        } else if (b.roof === 2) {
          // Escalonado
          const steps = 3;
          const sw = b.w / (steps * 2 - 1);
          for (let i = 0; i < steps; i++) {
            const inset = i * sw;
            ctx.fillRect(bx + inset, topY - (i + 1) * (b.roofH / steps), b.w - inset * 2, b.roofH / steps);
          }
        }
      }
    }
  }

  function drawMidBuildings(buildings, pattern, factor, camX, color, H, time) {
    const offset = -(camX * factor) % pattern;
    const baseY = H;
    const startX = offset - pattern;
    const endX = offset + W + pattern;

    for (let rep = startX; rep < endX; rep += pattern) {
      for (const b of buildings) {
        const bx = rep + b.x;
        if (bx + b.w < 0 || bx > W) continue;

        const topY = baseY - b.h;
        ctx.fillStyle = color;
        ctx.fillRect(bx, topY, b.w, b.h);

        if (b.roof === 1) {
          ctx.beginPath();
          ctx.moveTo(bx, topY);
          ctx.lineTo(bx + b.w / 2, topY - b.roofH);
          ctx.lineTo(bx + b.w, topY);
          ctx.closePath();
          ctx.fill();
        }

        // Ventanas
        for (const w of b.windows) {
          let alpha = 0.85;
          if (w.flicker) {
            alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 6 + w.x * 0.7 + w.y));
          }
          ctx.globalAlpha = alpha;
          ctx.fillStyle = w.color;
          ctx.fillRect(bx + w.x, topY + w.y, w.w, w.h);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawFog(camX, time, H, W) {
    const offset = -(camX * PARALLAX.fog);
    // Bandas de niebla semitransparente que ondulan
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const baseY = H * (0.55 + i * 0.12);
      const amp = 6 + i * 3;
      const speed = 0.3 + i * 0.15;
      ctx.globalAlpha = 0.06 + i * 0.02;
      ctx.fillStyle = i % 2 === 0 ? '#a855f7' : '#00e5ff';
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= W; x += 16) {
        const y = baseY + Math.sin((x + offset + time * 40 * speed) * 0.02) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawNeons(neons, pattern, factor, camX, time) {
    const offset = -(camX * factor) % pattern;
    const startX = offset - pattern;
    const endX = offset + W + pattern;

    for (let rep = startX; rep < endX; rep += pattern) {
      for (const n of neons) {
        const nx = rep + n.x;
        if (nx + n.w < 0 || nx > W) continue;

        let alpha = 0.9;
        if (n.blink) {
          alpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 4 + n.blinkPhase));
        }

        // Halo exterior (rect más grande y semitransparente)
        ctx.globalAlpha = alpha * 0.25;
        ctx.fillStyle = n.color;
        ctx.fillRect(nx - 2, n.y - 2, n.w + 4, n.h + 4);

        // Cuerpo del neón
        ctx.globalAlpha = alpha;
        ctx.fillRect(nx, n.y, n.w, n.h);

        // Núcleo brillante
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(nx + 1, n.y + 1, n.w - 2, Math.max(1, n.h - 2));
      }
    }
    ctx.globalAlpha = 1;
  }

  return { update, render };
}