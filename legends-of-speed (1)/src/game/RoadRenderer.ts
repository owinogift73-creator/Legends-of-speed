import { CarBodyShape, CarSpec, TrackBiome, TrackDefinition, WeatherType } from '../types/game';
import { RoadProp } from './trackBuilder';

export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

interface CachedSkyGrad {
  key: string;
  grad: CanvasGradient;
}
let cachedSkyGrad: CachedSkyGrad | null = null;
let cachedSeaGrad: CachedSkyGrad | null = null;
let cachedVigGrad: CachedSkyGrad | null = null;

export function drawHorizon(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  track: TrackDefinition,
  skyOffset: number,
  timeSec: number,
  compact = false
): void {
  const skyKey = `${track.id}|${Math.round(horizonY)}`;
  if (!cachedSkyGrad || cachedSkyGrad.key !== skyKey) {
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 8);
    grad.addColorStop(0, track.skyTop);
    grad.addColorStop(0.72, track.skyBottom);
    grad.addColorStop(1, track.biome === 'metropolis' ? '#312E81' : '#F8FAFC');
    cachedSkyGrad = { key: skyKey, grad };
  }
  ctx.fillStyle = cachedSkyGrad.grad;
  ctx.fillRect(0, 0, width, horizonY + 6);

  const sunWrap = width * 1.6;
  const sunX = (((width * 0.68 - skyOffset * 0.22) % sunWrap) + sunWrap) % sunWrap - width * 0.3;
  const sunY = horizonY * 0.34;
  if (track.biome === 'canyon') {
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    glow.addColorStop(0.28, 'rgba(253, 186, 116, 0.65)');
    glow.addColorStop(0.65, 'rgba(234, 88, 12, 0.2)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
    ctx.fill();
  } else if (track.biome === 'coast' || track.biome === 'alpine') {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 95);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    glow.addColorStop(0.35, 'rgba(254, 249, 195, 0.45)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 95, 0, Math.PI * 2);
    ctx.fill();
  } else if (track.biome === 'metropolis') {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    const starCount = compact ? 18 : 38;
    for (let i = 0; i < starCount; i++) {
      const sx = (((i * 197 + 50 - skyOffset * 0.08) % width) + width) % width;
      const sy = (i * 83) % Math.max(40, horizonY * 0.72);
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
    }
    const moonGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 64);
    moonGlow.addColorStop(0, 'rgba(241, 245, 249, 0.95)');
    moonGlow.addColorStop(0.3, 'rgba(148, 163, 184, 0.25)');
    moonGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
    ctx.fill();
  }

  const cloudSpan = width * 1.8;
  const cloudShift = (((skyOffset * 0.14 + timeSec * 8) % cloudSpan) + cloudSpan) % cloudSpan;
  ctx.fillStyle =
    track.biome === 'metropolis'
      ? 'rgba(51, 65, 85, 0.35)'
      : track.biome === 'canyon'
      ? 'rgba(254, 215, 170, 0.36)'
      : 'rgba(255, 255, 255, 0.52)';
  const cloudCount = compact ? 4 : 7;
  for (let c = 0; c < cloudCount; c++) {
    const cxBase = (c * cloudSpan) / cloudCount - cloudShift;
    const cy = horizonY * (0.16 + (c % 3) * 0.12);
    const cw = 72 + (c % 4) * 26;
    for (let pass = 0; pass < 2; pass++) {
      const cx = pass === 0 ? cxBase : cxBase + cloudSpan;
      if (cx > -cw * 2 && cx < width + cw * 2) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw, 14, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - cw * 0.38, cy + 4, cw * 0.55, 10, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + cw * 0.42, cy + 5, cw * 0.5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const layerSpan = width * 1.5;
  const farShift = (((skyOffset * 0.25) % layerSpan) + layerSpan) % layerSpan;
  ctx.fillStyle =
    track.biome === 'coast'
      ? 'rgba(14, 116, 144, 0.42)'
      : track.biome === 'canyon'
      ? 'rgba(154, 52, 18, 0.45)'
      : track.biome === 'alpine'
      ? 'rgba(100, 116, 139, 0.55)'
      : 'rgba(15, 23, 42, 0.65)';

  const drawFarLayer = (offsetX: number) => {
    ctx.beginPath();
    ctx.moveTo(offsetX, horizonY + 4);
    const steps = 10;
    const stepW = layerSpan / steps;
    for (let i = 0; i <= steps; i++) {
      const h =
        track.biome === 'alpine'
          ? 74 + ((i * 41) % 58)
          : track.biome === 'metropolis'
          ? 65 + ((i * 37) % 68)
          : 44 + ((i * 29) % 38);
      ctx.lineTo(offsetX + i * stepW, horizonY - h);
    }
    ctx.lineTo(offsetX + layerSpan, horizonY + 4);
    ctx.closePath();
    ctx.fill();
  };
  drawFarLayer(-farShift);
  drawFarLayer(-farShift + layerSpan);

  const nearShift = (((skyOffset * 0.48) % layerSpan) + layerSpan) % layerSpan;
  const drawNearLayer = (offsetX: number) => {
    ctx.fillStyle = track.horizonColor;
    ctx.beginPath();
    ctx.moveTo(offsetX, horizonY + 4);
    if (track.biome === 'metropolis') {
      const bWidths = [38, 52, 32, 64, 44, 56, 36, 68, 48, 42, 60, 38];
      const bHeights = [48, 86, 38, 108, 64, 92, 46, 116, 72, 54, 88, 60];
      let bx = offsetX;
      let idx = 0;
      while (bx < offsetX + layerSpan) {
        const bw = bWidths[idx % bWidths.length];
        const bh = bHeights[idx % bHeights.length];
        ctx.lineTo(bx, horizonY - bh);
        ctx.lineTo(bx + bw, horizonY - bh);
        ctx.lineTo(bx + bw, horizonY);
        bx += bw + 6;
        idx++;
      }
    } else if (track.biome === 'canyon') {
      const step = layerSpan / 9;
      for (let i = 0; i <= 9; i++) {
        const x = offsetX + i * step;
        const h = i % 2 === 0 ? 52 + (i % 3) * 18 : 26 + (i % 4) * 10;
        ctx.lineTo(x, horizonY - h);
        ctx.lineTo(x + step * 0.62, horizonY - h);
      }
    } else {
      const step = layerSpan / 12;
      for (let i = 0; i <= 12; i++) {
        const x = offsetX + i * step;
        const peak = track.biome === 'alpine' ? 42 + ((i * 37) % 52) : 24 + ((i * 29) % 34);
        ctx.lineTo(x, horizonY - peak);
      }
    }
    ctx.lineTo(offsetX + layerSpan, horizonY + 4);
    ctx.closePath();
    ctx.fill();

    if (track.biome === 'alpine') {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      const step = layerSpan / 12;
      for (let i = 1; i < 12; i += 2) {
        const x = offsetX + i * step;
        const peak = 42 + ((i * 37) % 52);
        ctx.beginPath();
        ctx.moveTo(x, horizonY - peak);
        ctx.lineTo(x - step * 0.28, horizonY - peak + 16);
        ctx.lineTo(x + step * 0.28, horizonY - peak + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
  drawNearLayer(-nearShift);
  drawNearLayer(-nearShift + layerSpan);

  if (track.biome === 'metropolis') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    const winCount = compact ? 22 : 44;
    for (let i = 0; i < winCount; i++) {
      const wx = (((i * 113 - nearShift) % width) + width) % width;
      const wy = horizonY - 12 - ((i * 23) % 72);
      ctx.fillRect(wx, wy, 3, 4);
    }
  }

  if (track.biome === 'coast') {
    const seaKey = `${track.id}|${Math.round(horizonY)}`;
    if (!cachedSeaGrad || cachedSeaGrad.key !== seaKey) {
      const seaGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 26);
      seaGrad.addColorStop(0, '#0284C7');
      seaGrad.addColorStop(1, track.groundDark);
      cachedSeaGrad = { key: seaKey, grad: seaGrad };
    }
    ctx.fillStyle = cachedSeaGrad.grad;
    ctx.fillRect(0, horizonY, width, 26);
  }

  ctx.fillStyle = track.groundDark;
  ctx.fillRect(0, horizonY + (track.biome === 'coast' ? 18 : 0), width, height - horizonY);
}

export function drawRoadProp(
  ctx: CanvasRenderingContext2D,
  prop: RoadProp,
  screenX: number,
  screenY: number,
  screenW: number,
  scale: number,
  biome: TrackBiome
): void {
  const unit = Math.max(0.8, screenW / 180);
  const px = screenX + prop.offset * screenW;
  const py = screenY;

  if (prop.type === 'finish-gantry') {
    const postW = Math.max(4, screenW * 0.085);
    const gantryH = Math.max(24, screenW * 0.74);
    const leftX = screenX - screenW * 1.1;
    const rightX = screenX + screenW * 1.1 - postW;
    const topY = py - gantryH;

    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(leftX, topY, postW, gantryH);
    ctx.fillRect(rightX, topY, postW, gantryH);
    ctx.fillStyle = '#475569';
    ctx.fillRect(leftX + postW * 0.65, topY, postW * 0.35, gantryH);
    ctx.fillRect(rightX, topY, postW * 0.35, gantryH);

    const bannerH = Math.max(12, gantryH * 0.28);
    const bannerW = screenW * 2.2;
    ctx.fillStyle = prop.variant === 1 ? '#09090B' : '#E11D48';
    ctx.fillRect(leftX, topY, bannerW, bannerH);

    if (prop.variant === 1) {
      const cols = 18;
      const rows = 2;
      const cw = bannerW / cols;
      const ch = bannerH / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#09090B';
          ctx.fillRect(leftX + c * cw, topY + r * ch, cw + 0.6, ch + 0.6);
        }
      }
    } else if (bannerH > 15) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(bannerH * 0.56)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LEGENDS OF SPEED', screenX, topY + bannerH / 2 + 1);
    }
    return;
  }

  if (prop.type === 'palm') {
    const h = unit * 98 * prop.scale;
    const w = unit * 10 * prop.scale;
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.moveTo(px - w * 0.52, py);
    ctx.lineTo(px + w * 0.52, py);
    ctx.lineTo(px + w * 0.24, py - h);
    ctx.lineTo(px - w * 0.24, py - h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = prop.variant === 0 ? '#15803D' : '#16A34A';
    for (let a = -2; a <= 2; a++) {
      ctx.beginPath();
      ctx.ellipse(
        px + a * w * 1.45,
        py - h + Math.abs(a) * w * 0.55,
        w * 2.35,
        w * 0.72,
        a * 0.38,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return;
  }

  if (prop.type === 'pine') {
    const h = unit * 110 * prop.scale;
    const w = unit * 36 * prop.scale;
    ctx.fillStyle = '#451A03';
    ctx.fillRect(px - w * 0.12, py - h * 0.2, w * 0.24, h * 0.2);

    for (let tier = 0; tier < 3; tier++) {
      const ty = py - h * (0.18 + tier * 0.26);
      const tw = w * (1 - tier * 0.22);
      const th = h * 0.38;
      ctx.fillStyle = prop.variant === 0 ? '#14532D' : '#166534';
      ctx.beginPath();
      ctx.moveTo(px, ty - th);
      ctx.lineTo(px - tw, ty);
      ctx.lineTo(px + tw, ty);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.beginPath();
      ctx.moveTo(px, ty - th);
      ctx.lineTo(px - tw * 0.32, ty - th * 0.65);
      ctx.lineTo(px + tw * 0.25, ty - th * 0.68);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (prop.type === 'cactus') {
    const h = unit * 72 * prop.scale;
    const w = unit * 10 * prop.scale;
    ctx.fillStyle = '#15803D';
    ctx.fillRect(px - w * 0.5, py - h, w, h);
    ctx.fillRect(px - w * 1.65, py - h * 0.66, w * 1.15, w * 0.65);
    ctx.fillRect(px - w * 1.65, py - h * 0.9, w * 0.65, h * 0.26);
    ctx.fillRect(px + w * 0.5, py - h * 0.54, w * 1.15, w * 0.65);
    ctx.fillRect(px + w * 1.0, py - h * 0.8, w * 0.65, h * 0.28);
    return;
  }

  if (prop.type === 'rock') {
    const w = unit * 52 * prop.scale;
    const h = unit * 38 * prop.scale;
    ctx.fillStyle = biome === 'canyon' ? '#9A3412' : '#475569';
    ctx.beginPath();
    ctx.moveTo(px - w, py);
    ctx.lineTo(px - w * 0.65, py - h * 0.85);
    ctx.lineTo(px + w * 0.2, py - h);
    ctx.lineTo(px + w, py);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = biome === 'canyon' ? '#C2410C' : '#64748B';
    ctx.beginPath();
    ctx.moveTo(px - w * 0.65, py - h * 0.85);
    ctx.lineTo(px + w * 0.2, py - h);
    ctx.lineTo(px + w * 0.1, py);
    ctx.lineTo(px - w * 0.2, py);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (prop.type === 'lamp') {
    const h = unit * 94;
    const w = Math.max(2, unit * 4);
    const dir = prop.offset < 0 ? 1 : -1;
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px - w / 2, py - h, w, h);
    ctx.fillRect(px, py - h, dir * unit * 22, w * 0.8);
    const lx = px + dir * unit * 20;
    const ly = py - h + w;
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(lx - w, ly, w * 2, w);
    if (scale > 0.00045) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - unit * 26, py);
      ctx.lineTo(lx + unit * 26, py);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (prop.type === 'tower') {
    const w = unit * 66 * prop.scale;
    const h = unit * 190 * prop.scale;
    ctx.fillStyle = prop.variant % 2 === 0 ? '#1E293B' : '#0F172A';
    ctx.fillRect(px - w / 2, py - h, w, h);
    if (w > 10) {
      ctx.fillStyle = prop.variant === 0 ? 'rgba(56, 189, 248, 0.4)' : 'rgba(245, 158, 11, 0.38)';
      const rows = 6;
      for (let r = 0; r < rows; r++) {
        ctx.fillRect(
          px - w * 0.35,
          py - h + (r + 0.5) * (h / (rows + 1)),
          w * 0.7,
          Math.max(1.5, unit * 4)
        );
      }
    }
    return;
  }

  if (prop.type === 'billboard') {
    const w = unit * 58;
    const h = unit * 34;
    const postH = unit * 22;
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(px - w * 0.35, py - postH, Math.max(2, unit * 3), postH);
    ctx.fillRect(px + w * 0.32, py - postH, Math.max(2, unit * 3), postH);
    const colors = ['#E11D48', '#2563EB', '#D97706', '#059669'];
    ctx.fillStyle = colors[prop.variant % colors.length];
    ctx.fillRect(px - w / 2, py - postH - h, w, h);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = Math.max(1, unit * 2);
    ctx.strokeRect(px - w / 2, py - postH - h, w, h);
    return;
  }

  if (prop.type === 'grandstand') {
    const w = unit * 88;
    const h = unit * 44;
    ctx.fillStyle = '#334155';
    ctx.fillRect(px - w / 2, py - h, w, h);
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(px - w / 2, py - h, w, Math.max(2, unit * 6));
    ctx.fillStyle = '#CBD5E1';
    for (let row = 0; row < 3; row++) {
      ctx.fillRect(
        px - w * 0.44,
        py - h * (0.28 + row * 0.22),
        w * 0.88,
        Math.max(1.5, unit * 3)
      );
    }
    return;
  }

  if (prop.type === 'dist-500' || prop.type === 'dist-250' || prop.type === 'dist-100') {
    const w = unit * 42;
    const h = unit * 24;
    const postH = unit * 20;
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(px - unit * 2, py - postH, unit * 4, postH);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(px - w / 2, py - postH - h, w, h);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = Math.max(1, unit * 2);
    ctx.strokeRect(px - w / 2, py - postH - h, w, h);
    if (w > 18) {
      const label = prop.type === 'dist-500' ? '500m' : prop.type === 'dist-250' ? '250m' : '100m';
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 ${Math.round(h * 0.55)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px, py - postH - h / 2 + 1);
    }
    return;
  }

  if (prop.type === 'chevron-left' || prop.type === 'chevron-right') {
    const w = unit * 26;
    const h = unit * 26;
    ctx.fillStyle = '#475569';
    ctx.fillRect(px - unit * 2, py - unit * 14, unit * 4, unit * 14);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(px - w / 2, py - unit * 14 - h, w, h);
    if (w > 8) {
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = Math.max(1.5, unit * 3.5);
      ctx.beginPath();
      const midY = py - unit * 14 - h / 2;
      if (prop.type === 'chevron-right') {
        ctx.moveTo(px - w * 0.2, midY - h * 0.26);
        ctx.lineTo(px + w * 0.2, midY);
        ctx.lineTo(px - w * 0.2, midY + h * 0.26);
      } else {
        ctx.moveTo(px + w * 0.2, midY - h * 0.26);
        ctx.lineTo(px - w * 0.2, midY);
        ctx.lineTo(px + w * 0.2, midY + h * 0.26);
      }
      ctx.stroke();
    }
  }
}

export function drawHeadlightBeams(
  ctx: CanvasRenderingContext2D,
  carX: number,
  carY: number,
  carWidth: number,
  weather: WeatherType
): void {
  if (weather !== 'night' && weather !== 'rain' && weather !== 'sunset') return;
  const intensity = weather === 'night' ? 0.24 : weather === 'rain' ? 0.16 : 0.1;

  if (carWidth < 56) {
    ctx.fillStyle = `rgba(224, 242, 254, ${intensity * 0.65})`;
    for (let side = -1; side <= 1; side += 2) {
      const startX = carX + side * carWidth * 0.28;
      const startY = carY - carWidth * 0.16;
      ctx.beginPath();
      ctx.moveTo(startX - carWidth * 0.08, startY);
      ctx.lineTo(startX + carWidth * 0.08, startY);
      ctx.lineTo(startX + carWidth * 0.48, startY - carWidth * 1.25);
      ctx.lineTo(startX - carWidth * 0.48, startY - carWidth * 1.25);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  ctx.save();
  for (let side = -1; side <= 1; side += 2) {
    const startX = carX + side * carWidth * 0.28;
    const startY = carY - carWidth * 0.16;
    const grad = ctx.createLinearGradient(startX, startY, startX, startY - carWidth * 1.6);
    grad.addColorStop(0, `rgba(224, 242, 254, ${intensity})`);
    grad.addColorStop(0.5, `rgba(186, 230, 253, ${intensity * 0.45})`);
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX - carWidth * 0.08, startY);
    ctx.lineTo(startX + carWidth * 0.08, startY);
    ctx.lineTo(startX + carWidth * 0.55, startY - carWidth * 1.55);
    ctx.lineTo(startX - carWidth * 0.55, startY - carWidth * 1.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawCinematicAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  weather: WeatherType,
  speedRatio: number,
  skyOffset: number,
  compact = false
): void {
  if (!compact && (weather === 'clear' || weather === 'sunset')) {
    const sunWrap = width * 1.6;
    const sunX = (((width * 0.68 - skyOffset * 0.22) % sunWrap) + sunWrap) % sunWrap - width * 0.3;
    const sunY = horizonY * 0.34;
    if (sunX > -60 && sunX < width + 60) {
      const flare = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, Math.min(width, height) * 0.42);
      flare.addColorStop(0, weather === 'sunset' ? 'rgba(253, 186, 116, 0.22)' : 'rgba(255, 255, 255, 0.14)');
      flare.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, width, horizonY + 80);
    }
  }

  const vigStep = Math.round(Math.min(0.46, 0.16 + Math.max(0, speedRatio - 0.35) * 0.35) * 20) / 20;
  const vigKey = `${width}x${height}|${vigStep.toFixed(2)}`;
  if (!cachedVigGrad || cachedVigGrad.key !== vigKey) {
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.52,
      Math.min(width, height) * 0.34,
      width * 0.5,
      height * 0.52,
      Math.max(width, height) * 0.75
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, `rgba(4, 6, 12, ${vigStep})`);
    cachedVigGrad = { key: vigKey, grad: vig };
  }
  ctx.fillStyle = cachedVigGrad.grad;
  ctx.fillRect(0, 0, width, height);
}

export function drawWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  weather: WeatherType,
  timeSec: number,
  compact = false
): void {
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.38)';
    ctx.lineWidth = 1.15;
    const dropCount = compact ? 36 : 75;
    ctx.beginPath();
    for (let i = 0; i < dropCount; i++) {
      const rx = (((i * 97 + timeSec * 120) % width) + width) % width;
      const ry = (((i * 151 + timeSec * 960) % height) + height) % height;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 20);
    }
    ctx.stroke();
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    const flakeCount = compact ? 26 : 55;
    ctx.beginPath();
    for (let i = 0; i < flakeCount; i++) {
      const sx = (((i * 113 + Math.sin(timeSec * 1.5 + i) * 30) % width) + width) % width;
      const sy = (((i * 89 + timeSec * 165) % height) + height) % height;
      const r = 1.4 + (i % 3) * 0.8;
      ctx.moveTo(sx + r, sy);
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

export function drawRaceCarSprite(
  ctx: CanvasRenderingContext2D,
  options: {
    x: number;
    y: number;
    width: number;
    bodyShape: CarBodyShape;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    spoilerSize: CarSpec['spoilerSize'];
    steerTilt: number;
    braking: boolean;
    boosting: boolean;
    bounceY: number;
    label?: string;
    tier?: number;
  }
): void {
  const {
    x,
    y,
    width: w,
    bodyShape,
    primaryColor,
    secondaryColor,
    accentColor,
    spoilerSize,
    steerTilt,
    braking,
    boosting,
    bounceY,
    label,
  } = options;

  if (w < 7) return;
  const h =
    bodyShape === 'hatch'
      ? w * 0.62
      : bodyShape === 'formula'
      ? w * 0.44
      : bodyShape === 'prototype' || bodyShape === 'supercar'
      ? w * 0.48
      : w * 0.54;

  const cx = x;
  const baseY = y + bounceY;

  const detailHigh = w >= 42;

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(steerTilt * 0.055);

  if (detailHigh) {
    const shadowGrad = ctx.createRadialGradient(0, 0, w * 0.12, 0, 0, w * 0.6);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.84)');
    shadowGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0.48)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.6, h * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();

  if (braking && w > 30) {
    if (detailHigh) {
      const roadGlow = ctx.createRadialGradient(0, h * 0.02, 2, 0, h * 0.02, w * 0.5);
      roadGlow.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
      roadGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = roadGlow;
    } else {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
    }
    ctx.beginPath();
    ctx.ellipse(0, h * 0.02, w * 0.5, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tireW = bodyShape === 'formula' ? w * 0.21 : w * 0.17;
  const tireH = h * 0.35;
  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.roundRect(-w * 0.515, -tireH * 0.9, tireW, tireH, w * 0.035);
  ctx.roundRect(w * 0.515 - tireW, -tireH * 0.9, tireW, tireH, w * 0.035);
  ctx.fill();

  ctx.fillStyle = '#1E222A';
  ctx.fillRect(-w * 0.475, -tireH * 0.84, tireW * 0.46, tireH * 0.72);
  ctx.fillRect(w * 0.5 - tireW * 0.56, -tireH * 0.84, tireW * 0.46, tireH * 0.72);

  let bodyFill: string | CanvasGradient = primaryColor;
  if (detailHigh) {
    const bodyGrad = ctx.createLinearGradient(0, -h, 0, -h * 0.12);
    bodyGrad.addColorStop(0, '#F8FAFC');
    bodyGrad.addColorStop(0.14, accentColor);
    bodyGrad.addColorStop(0.32, primaryColor);
    bodyGrad.addColorStop(0.84, primaryColor);
    bodyGrad.addColorStop(1, secondaryColor);
    bodyFill = bodyGrad;
  }

  if (bodyShape === 'formula') {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(1.5, w * 0.02);
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, -h * 0.26);
    ctx.lineTo(-w * 0.16, -h * 0.34);
    ctx.moveTo(w * 0.38, -h * 0.26);
    ctx.lineTo(w * 0.16, -h * 0.34);
    ctx.stroke();

    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-w * 0.35, -h * 0.22);
    ctx.lineTo(-w * 0.28, -h * 0.66);
    ctx.lineTo(-w * 0.1, -h * 0.96);
    ctx.lineTo(w * 0.1, -h * 0.96);
    ctx.lineTo(w * 0.28, -h * 0.66);
    ctx.lineTo(w * 0.35, -h * 0.22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.fillRect(-w * 0.06, -h * 0.95, w * 0.12, h * 0.45);
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, w * 0.045, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.fillRect(-w * 0.26, -h * 0.25, w * 0.52, h * 0.17);
    ctx.fillStyle = braking ? '#FF3B30' : '#DC2626';
    ctx.fillRect(-w * 0.035, -h * 0.34, w * 0.07, h * 0.12);
  } else {
    const bodyTop = bodyShape === 'hatch' ? h * 0.63 : h * 0.55;

    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-w * 0.47, -h * 0.15);
    ctx.quadraticCurveTo(-w * 0.5, -bodyTop * 0.6, -w * 0.4, -bodyTop);
    ctx.lineTo(w * 0.4, -bodyTop);
    ctx.quadraticCurveTo(w * 0.5, -bodyTop * 0.6, w * 0.47, -h * 0.15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(-w * 0.39, -bodyTop, w * 0.78, Math.max(1.5, h * 0.035));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(-w * 0.35, -bodyTop * 0.72, w * 0.7, Math.max(1, h * 0.02));

    ctx.fillStyle = '#090B10';
    ctx.beginPath();
    ctx.roundRect(-w * 0.45, -h * 0.25, w * 0.9, h * 0.16, w * 0.03);
    ctx.fill();

    if (w > 40) {
      ctx.fillStyle = '#272C37';
      for (let f = -2; f <= 2; f++) {
        ctx.fillRect(f * w * 0.075 - 1, -h * 0.23, Math.max(1.5, w * 0.015), h * 0.12);
      }
      if (bodyShape === 'supercar' || bodyShape === 'gt' || bodyShape === 'prototype') {
        ctx.fillStyle = '#0B0E14';
        ctx.fillRect(-w * 0.43, -h * 0.34, w * 0.16, h * 0.05);
        ctx.fillRect(w * 0.27, -h * 0.34, w * 0.16, h * 0.05);
      }
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-w * 0.09, -h * 0.34, w * 0.18, h * 0.075);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-w * 0.075, -h * 0.32, w * 0.15, h * 0.03);
    }

    ctx.fillStyle = accentColor;
    ctx.fillRect(-w * 0.36, -bodyTop + h * 0.03, w * 0.72, Math.max(1.2, h * 0.035));

    if (w > 34) {
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.roundRect(-w * 0.49, -bodyTop * 1.12, w * 0.08, h * 0.07, 2);
      ctx.roundRect(w * 0.41, -bodyTop * 1.12, w * 0.08, h * 0.07, 2);
      ctx.fill();
    }

    const cabinBottom = bodyTop * 0.96;
    const cabinTop = bodyShape === 'roadster' ? h * 0.84 : h * 0.98;
    const cabinW = bodyShape === 'hatch' ? 0.37 : bodyShape === 'prototype' ? 0.26 : 0.32;

    if (bodyShape !== 'roadster') {
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.moveTo(-w * (cabinW + 0.055), -cabinBottom);
      ctx.lineTo(-w * (cabinW * 0.77), -cabinTop);
      ctx.lineTo(w * (cabinW * 0.77), -cabinTop);
      ctx.lineTo(w * (cabinW + 0.055), -cabinBottom);
      ctx.closePath();
      ctx.fill();
    }

    if (detailHigh) {
      const glassGrad = ctx.createLinearGradient(0, -cabinTop, 0, -cabinBottom);
      glassGrad.addColorStop(0, '#475569');
      glassGrad.addColorStop(0.45, '#0F172A');
      glassGrad.addColorStop(1, '#020617');
      ctx.fillStyle = glassGrad;
    } else {
      ctx.fillStyle = '#0F172A';
    }
    ctx.beginPath();
    ctx.moveTo(-w * cabinW, -cabinBottom * 1.02);
    ctx.lineTo(-w * (cabinW * 0.71), -cabinTop * 0.95);
    ctx.lineTo(w * (cabinW * 0.71), -cabinTop * 0.95);
    ctx.lineTo(w * cabinW, -cabinBottom * 1.02);
    ctx.closePath();
    ctx.fill();

    if (w > 34) {
      ctx.fillStyle = braking ? '#FF3B30' : '#991B1B';
      ctx.fillRect(-w * 0.1, -cabinTop * 0.94, w * 0.2, Math.max(1.5, h * 0.028));
    }

    if (w > 50 && bodyShape !== 'prototype') {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.75)';
      ctx.beginPath();
      ctx.roundRect(-w * 0.16, -cabinBottom * 1.24, w * 0.09, h * 0.14, 3);
      ctx.roundRect(w * 0.07, -cabinBottom * 1.24, w * 0.09, h * 0.14, 3);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(241, 245, 249, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-w * cabinW * 0.56, -cabinBottom * 1.04);
    ctx.lineTo(-w * cabinW * 0.34, -cabinTop * 0.93);
    ctx.lineTo(-w * cabinW * 0.15, -cabinTop * 0.93);
    ctx.lineTo(-w * cabinW * 0.37, -cabinBottom * 1.04);
    ctx.closePath();
    ctx.fill();

    const tailGlow = braking ? '#FF2D20' : '#DC2626';
    const tailCore = braking ? '#FEE2E2' : '#FCA5A5';
    if (braking && w > 28) {
      [-w * 0.31, w * 0.31].forEach((tx) => {
        const bloom = ctx.createRadialGradient(tx, -h * 0.4, 1, tx, -h * 0.4, w * 0.18);
        bloom.addColorStop(0, 'rgba(255, 59, 48, 0.78)');
        bloom.addColorStop(1, 'rgba(255, 59, 48, 0)');
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(tx, -h * 0.4, w * 0.18, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.fillStyle = '#09090B';
    ctx.fillRect(-w * 0.43, -h * 0.45, w * 0.25, h * 0.11);
    ctx.fillRect(w * 0.18, -h * 0.45, w * 0.25, h * 0.11);

    ctx.fillStyle = tailGlow;
    if (bodyShape === 'supercar' || bodyShape === 'gt' || bodyShape === 'prototype') {
      ctx.fillRect(-w * 0.42, -h * 0.43, w * 0.23, h * 0.065);
      ctx.fillRect(w * 0.19, -h * 0.43, w * 0.23, h * 0.065);
      ctx.fillStyle = tailCore;
      ctx.fillRect(-w * 0.39, -h * 0.415, w * 0.17, h * 0.03);
      ctx.fillRect(w * 0.22, -h * 0.415, w * 0.17, h * 0.03);
    } else {
      ctx.beginPath();
      ctx.roundRect(-w * 0.42, -h * 0.44, w * 0.21, h * 0.09, w * 0.02);
      ctx.roundRect(w * 0.21, -h * 0.44, w * 0.21, h * 0.09, w * 0.02);
      ctx.fill();
      ctx.fillStyle = tailCore;
      ctx.fillRect(-w * 0.38, -h * 0.41, w * 0.13, h * 0.038);
      ctx.fillRect(w * 0.25, -h * 0.41, w * 0.13, h * 0.038);
    }
    if (w > 40) {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-w * 0.42, -h * 0.27, w * 0.08, h * 0.025);
      ctx.fillRect(w * 0.34, -h * 0.27, w * 0.08, h * 0.025);
    }
  }

  if (spoilerSize !== 'none') {
    const wingY = bodyShape === 'formula' ? -h * 1.04 : spoilerSize === 'gt-wing' ? -h * 0.87 : -h * 0.69;
    const wingW = spoilerSize === 'gt-wing' || spoilerSize === 'f1-wing' ? w * 0.96 : w * 0.82;
    const wingH = spoilerSize === 'lip' ? h * 0.06 : h * 0.09;

    if (spoilerSize === 'wing' || spoilerSize === 'gt-wing' || spoilerSize === 'f1-wing') {
      ctx.fillStyle = '#09090B';
      ctx.fillRect(-w * 0.24, wingY, w * 0.045, h * 0.22);
      ctx.fillRect(w * 0.195, wingY, w * 0.045, h * 0.22);
    }
    ctx.fillStyle = spoilerSize === 'gt-wing' || spoilerSize === 'f1-wing' ? '#18181B' : secondaryColor;
    ctx.fillRect(-wingW / 2, wingY, wingW, wingH);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-wingW / 2, wingY, wingW, Math.max(1, wingH * 0.28));
    if (spoilerSize === 'gt-wing' || spoilerSize === 'f1-wing') {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-wingW / 2, wingY - h * 0.03, w * 0.04, wingH * 1.8);
      ctx.fillRect(wingW / 2 - w * 0.04, wingY - h * 0.03, w * 0.04, wingH * 1.8);
    }
  }

  if (w > 34) {
    const exhaustXs = [-w * 0.28, -w * 0.2, w * 0.2, w * 0.28];
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    for (let i = 0; i < exhaustXs.length; i++) {
      const ex = exhaustXs[i];
      ctx.moveTo(ex + w * 0.026, -h * 0.16);
      ctx.arc(ex, -h * 0.16, w * 0.026, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    for (let i = 0; i < exhaustXs.length; i++) {
      const ex = exhaustXs[i];
      ctx.moveTo(ex + w * 0.017, -h * 0.16);
      ctx.arc(ex, -h * 0.16, w * 0.017, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  if (boosting) {
    const flicker = 0.88 + Math.sin(performance.now() * 0.045) * 0.22;
    for (let side = -1; side <= 1; side += 2) {
      const ex = side * w * 0.24;
      const grad = ctx.createRadialGradient(ex, -h * 0.14, 1, ex, -h * 0.14, w * 0.15 * flicker);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.32, '#38BDF8');
      grad.addColorStop(0.7, '#F59E0B');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(ex, -h * 0.11, w * 0.08 * flicker, h * 0.21 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  if (label && w > 40) {
    ctx.save();
    ctx.font = `600 ${Math.max(10, Math.min(13, Math.round(w * 0.12)))}px "Plus Jakarta Sans", sans-serif`;
    const metrics = ctx.measureText(label);
    const pad = 6;
    const tagW = metrics.width + pad * 2;
    const tagH = 18;
    const tagY = baseY - h - 22;
    ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
    ctx.beginPath();
    ctx.roundRect(cx - tagW / 2, tagY, tagW, tagH, 4);
    ctx.fill();
    ctx.fillStyle = '#F1F5F9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, tagY + tagH / 2 + 0.5);
    ctx.restore();
  }
}
