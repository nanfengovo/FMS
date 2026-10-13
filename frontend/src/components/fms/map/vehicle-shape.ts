import type { Graphics } from 'pixi.js';
import { SCALE, VEHICLE_LENGTH_M, VEHICLE_WIDTH_M } from './constants';
import { batteryColor, vehicleColor } from './palette';
import type { Palette } from './palette';
import { visualVehicleStatus } from '@/utils/fms-display';

export interface VehicleDrawContext {
  /** 每屏幕像素对应的局部像素 */
  u: number;
  pxPerMeter: number;
  tier: number;
  palette: Palette;
  selected: boolean;
  hovered: boolean;
}

export interface VehicleMetrics {
  /** 车体长宽（局部像素） */
  length: number;
  width: number;
  /** 相对真实尺寸的放大系数，低缩放时为了看得见会大于 1 */
  boost: number;
}

export function vehicleMetrics(pxPerMeter: number, tier: number, lengthM = VEHICLE_LENGTH_M, widthM = VEHICLE_WIDTH_M): VehicleMetrics {
  const length = Number.isFinite(lengthM) && lengthM > 0.2 ? lengthM : VEHICLE_LENGTH_M;
  const width = Number.isFinite(widthM) && widthM > 0.15 ? widthM : VEHICLE_WIDTH_M;
  const minScreenLength = tier <= 0 ? 8 : tier === 1 ? 13 : 15;
  const realScreenLength = length * pxPerMeter;
  const boost = Math.max(1, minScreenLength / Math.max(realScreenLength, 0.001));
  return {
    length: length * SCALE * boost,
    width: width * SCALE * boost,
    boost
  };
}

/** 画车体。坐标原点在车体中心，车头朝 +X。 */
export function drawVehicleBody(g: Graphics, v: Fms.VehicleDto, ctx: VehicleDrawContext) {
  g.clear();
  const { u, tier, palette } = ctx;
  const shown = visualVehicleStatus(v);
  const color = vehicleColor(shown, palette.dark);
  const isOnline = v.online !== false;
  const alpha = isOnline ? 1.0 : 0.25;

  if (tier <= 0) {
    const r = u * 3.6;
    g.circle(0, 0, r + u * 1.3);
    g.fill({ color: palette.halo, alpha: 0.9 * alpha });
    g.circle(0, 0, r);
    g.fill({ color, alpha });
    g.moveTo(r * 0.4, 0);
    g.lineTo(r + u * 3.4, 0);
    g.stroke({ width: u * 1.6, color, alpha, cap: 'round' });
    if (ctx.selected) {
      g.circle(0, 0, r + u * 5);
      g.stroke({ width: u * 1.4, color: palette.select, alpha: 1 });
    }
    return;
  }

  const m = vehicleMetrics(ctx.pxPerMeter, tier, v.length, v.width);
  const hl = m.length / 2;
  const hw = m.width / 2;
  const chamfer = Math.min(m.length * 0.2, m.width * 0.34);
  const round = m.width * 0.2;
  const outline = palette.dark ? 0x05080b : 0x0b1a2b;

  const spd = Number(v.currentSpeed ?? v.speed ?? 0);
  const angVel = Number(v.currentAngularVelocity ?? 0);
  // 转向虚拟舵角（随车速与角速度动态响应）
  const steerAngle = Math.abs(angVel) > 0.02
    ? Math.max(-0.62, Math.min(0.62, Math.atan2(angVel * 0.72, Math.max(Math.abs(spd), 0.12))))
    : 0;

  // 动态前方/后方安全雷达与巡航光锥
  if (tier >= 2 && shown === 'Running' && isOnline) {
    const isBw = Boolean(v.isMovingBackward);
    const scanDir = isBw ? -1 : 1;
    const scanLen = m.length * 0.75;
    const scanHalfAngle = Math.PI / 6.5;
    const baseX = isBw ? -hl * 0.8 : hl * 0.8;
    const scanCone = [
      { x: baseX, y: 0 },
      { x: baseX + scanDir * scanLen * Math.cos(-scanHalfAngle), y: scanLen * Math.sin(-scanHalfAngle) },
      { x: baseX + scanDir * scanLen * 1.06, y: 0 },
      { x: baseX + scanDir * scanLen * Math.cos(scanHalfAngle), y: scanLen * Math.sin(scanHalfAngle) }
    ];
    g.poly(scanCone);
    g.fill({ color: 0x38bdf8, alpha: 0.12 });
    g.stroke({ width: u * 0.8, color: 0x38bdf8, alpha: 0.35 });
  }

  // 驱动轮与轮毂踏面 (探出车体两侧)
  if (tier >= 3) {
    const wheelW = m.width * 0.15;
    const wheelL = m.length * 0.3;
    g.roundRect(-hl * 0.06, -hw - wheelW * 0.38, wheelL, wheelW, wheelW * 0.3);
    g.roundRect(-hl * 0.06, hw - wheelW * 0.62, wheelL, wheelW, wheelW * 0.3);
    g.fill({ color: 0x1d252e, alpha: 0.95 * alpha });
    // 轮毂金属亮条
    g.roundRect(-hl * 0.02, -hw - wheelW * 0.28, wheelL * 0.65, wheelW * 0.5, wheelW * 0.15);
    g.roundRect(-hl * 0.02, hw - wheelW * 0.52, wheelL * 0.65, wheelW * 0.5, wheelW * 0.15);
    g.fill({ color: 0x94a3b8, alpha: 0.8 * alpha });
  }

  // 前后四角独立万向随动/转向轮 (前轮随角速度顺偏转，后轮反向偏转)
  if (tier >= 2) {
    const castorW = m.width * 0.10;
    const castorL = m.length * 0.18;
    const pairs: Array<{ x: number; angle: number }> = [
      { x: hl * 0.65, angle: steerAngle },
      { x: -hl * 0.65, angle: -steerAngle }
    ];
    pairs.forEach(({ x, angle }) => {
      const cosS = Math.cos(angle);
      const sinS = Math.sin(angle);
      [-hw * 0.58, hw * 0.58].forEach(cy => {
        const poly = [
          { x: x - castorL * 0.5 * cosS + castorW * 0.5 * sinS, y: cy - castorL * 0.5 * sinS - castorW * 0.5 * cosS },
          { x: x + castorL * 0.5 * cosS + castorW * 0.5 * sinS, y: cy + castorL * 0.5 * sinS - castorW * 0.5 * cosS },
          { x: x + castorL * 0.5 * cosS - castorW * 0.5 * sinS, y: cy + castorL * 0.5 * sinS + castorW * 0.5 * cosS },
          { x: x - castorL * 0.5 * cosS - castorW * 0.5 * sinS, y: cy - castorL * 0.5 * sinS + castorW * 0.5 * cosS }
        ];
        g.poly(poly);
        g.fill({ color: 0x334155, alpha: 0.95 * alpha });
      });
    });
  }

  const body = [
    -hl + round,
    -hw,
    hl - chamfer,
    -hw,
    hl,
    -hw + chamfer * 0.9,
    hl,
    hw - chamfer * 0.9,
    hl - chamfer,
    hw,
    -hl + round,
    hw,
    -hl,
    hw - round,
    -hl,
    -hw + round
  ];
  g.poly(body);
  g.fill({ color, alpha });
  if (!isOnline) {
    g.stroke({ width: u * 1.4, color: palette.dark ? 0x94a3b8 : 0x64748b, alpha: 0.85 });
  } else {
    g.stroke({ width: u * 1.1, color: outline, alpha: palette.dark ? 0.7 : 0.5, join: 'round' });
  }

  if (tier >= 2) {
    g.roundRect(-hl * 0.62, -hw * 0.6, hl * 1.0, hw * 1.2, m.width * 0.1);
    g.fill({ color: 0xffffff, alpha: 0.14 });
  }

  if (tier >= 3) {
    // 前灯与尾灯
    const lamp = m.width * 0.12;
    g.roundRect(hl - chamfer * 0.55, -hw + m.width * 0.1, lamp * 0.9, lamp, lamp * 0.3);
    g.roundRect(hl - chamfer * 0.55, hw - m.width * 0.1 - lamp, lamp * 0.9, lamp, lamp * 0.3);
    g.fill({ color: 0xfff3c4, alpha: 0.95 });
    g.roundRect(-hl + u * 0.6, -hw + m.width * 0.12, lamp * 0.6, lamp * 0.9, lamp * 0.2);
    g.roundRect(-hl + u * 0.6, hw - m.width * 0.12 - lamp * 0.9, lamp * 0.6, lamp * 0.9, lamp * 0.2);
    g.fill({ color: 0xff6b6b, alpha: 0.9 });
  }

  // 车头方向与行驶速度动效
  g.moveTo(hl * 0.2, -hw * 0.36);
  g.lineTo(hl * 0.56, 0);
  g.lineTo(hl * 0.2, hw * 0.36);
  g.stroke({
    width: u * (tier >= 2 ? 1.8 : 1.4),
    color: shown === 'Running' ? 0x67e8f9 : 0xffffff,
    alpha: 0.96,
    cap: 'round',
    join: 'round'
  });

  const lift = Math.max(0, Math.min(1, v.liftProgress ?? (v.holdingPayload ? 1 : 0)));
  if (v.holdingPayload || lift > 0.05) {
    const side = Math.min(m.length, m.width) * (0.42 + 0.16 * lift);
    const cx = -hl * 0.28;
    g.roundRect(cx - side / 2, -side / 2, side, side, side * 0.1);
    g.fill({ color: 0xece4d2, alpha: 1 });
    g.stroke({ width: u * 1, color: 0x5b4f3a, alpha: 0.9 });
    if (tier >= 2) {
      g.moveTo(cx - side / 2, 0);
      g.lineTo(cx + side / 2, 0);
      g.moveTo(cx, -side / 2);
      g.lineTo(cx, side / 2);
      g.stroke({ width: u * 0.8, color: 0x5b4f3a, alpha: 0.55 });
    }
  }

  const pad = u * 4;
  if (ctx.selected) {
    const arm = Math.min(u * 6, hw * 0.9);
    const x0 = -hl - pad;
    const x1 = hl + pad;
    const y0 = -hw - pad;
    const y1 = hw + pad;
    g.moveTo(x0, y0 + arm).lineTo(x0, y0).lineTo(x0 + arm, y0);
    g.moveTo(x1 - arm, y0).lineTo(x1, y0).lineTo(x1, y0 + arm);
    g.moveTo(x1, y1 - arm).lineTo(x1, y1).lineTo(x1 - arm, y1);
    g.moveTo(x0 + arm, y1).lineTo(x0, y1).lineTo(x0, y1 - arm);
    g.stroke({ width: u * 1.9, color: palette.select, alpha: 1, cap: 'round', join: 'round' });
  } else if (ctx.hovered) {
    g.roundRect(-hl - pad * 0.8, -hw - pad * 0.8, m.length + pad * 1.6, m.width + pad * 1.6, u * 3);
    g.stroke({ width: u * 1.2, color: palette.hover, alpha: 0.85 });
  }
}

/** 电量环：围绕车体的细弧，起点在屏幕正上方，因此需要放在反向旋转的容器里 */
export function drawBatteryRing(g: Graphics, v: Fms.VehicleDto, ctx: VehicleDrawContext) {
  g.clear();
  if (ctx.tier < 3) return;
  const radius = vehicleMetrics(ctx.pxPerMeter, ctx.tier, v.length, v.width).length / 2 + ctx.u * 7;
  const fraction = Math.max(0, Math.min(1, (v.batteryPercent ?? 0) / 100));
  g.circle(0, 0, radius);
  g.stroke({ width: ctx.u * 1.6, color: ctx.palette.laneEdge, alpha: 0.35 });
  if (fraction > 0.004) {
    g.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fraction);
    g.stroke({ width: ctx.u * 1.9, color: batteryColor(v.batteryPercent, ctx.palette.dark), alpha: 0.95, cap: 'round' });
  }
}

/** 状态徽标：故障、充电、等待互斥区、暂停。画在车辆正上方，保持正向。 */
export function drawStatusBadge(g: Graphics, v: Fms.VehicleDto, ctx: VehicleDrawContext, phase: number) {
  g.clear();
  if (ctx.tier < 2) return;
  const status = visualVehicleStatus(v);
  const m = vehicleMetrics(ctx.pxPerMeter, ctx.tier, v.length, v.width);
  const u = ctx.u;
  const cy = -(m.length / 2 + u * (ctx.tier >= 3 ? 16 : 10));
  const p = ctx.palette;

  if (status === 'Error' || status === 'Fault' || status === 'Estop') {
    const pulse = 0.55 + 0.45 * Math.sin(phase * Math.PI * 2);
    g.circle(0, 0, m.length / 2 + u * (7 + pulse * 5));
    g.stroke({ width: u * 1.4, color: p.danger, alpha: 0.5 * (1 - pulse * 0.6) });
    g.poly([0, cy - u * 5.2, u * 5.4, cy + u * 4, -u * 5.4, cy + u * 4]);
    g.fill({ color: p.danger, alpha: 1 });
    g.stroke({ width: u * 1.2, color: p.halo, alpha: 0.95, join: 'round' });
    g.moveTo(0, cy - u * 2);
    g.lineTo(0, cy + u * 0.8);
    g.stroke({ width: u * 1.4, color: 0xffffff, alpha: 1, cap: 'round' });
    g.circle(0, cy + u * 2.5, u * 0.8);
    g.fill({ color: 0xffffff, alpha: 1 });
  } else if (status === 'Charging') {
    g.circle(0, cy, u * 5.2);
    g.fill({ color: vehicleColor('Charging', p.dark), alpha: 1 });
    g.stroke({ width: u * 1.2, color: p.halo, alpha: 0.95 });
    g.poly([u * 0.8, cy - u * 3.4, -u * 2, cy + u * 0.4, -u * 0.2, cy + u * 0.4, -u * 0.8, cy + u * 3.4, u * 2, cy - u * 0.6, u * 0.2, cy - u * 0.6]);
    g.fill({ color: 0xffffff, alpha: 1 });
  } else if (status === 'WaitingLock') {
    g.circle(0, cy, u * 5.2);
    g.fill({ color: vehicleColor('WaitingLock', p.dark), alpha: 1 });
    g.stroke({ width: u * 1.2, color: p.halo, alpha: 0.95 });
    g.moveTo(0, cy - u * 2.8);
    g.lineTo(0, cy);
    g.lineTo(u * 2.2, cy + u * 1.4);
    g.stroke({ width: u * 1.3, color: 0xffffff, alpha: 1, cap: 'round', join: 'round' });
  } else if (status === 'Avoiding') {
    g.circle(0, cy, u * 5.2);
    g.fill({ color: vehicleColor('Avoiding', p.dark), alpha: 1 });
    g.stroke({ width: u * 1.2, color: p.halo, alpha: 0.95 });
    const sway = Math.sin(phase * Math.PI * 2) * u * 1.2;
    g.moveTo(-u * 2.2 + sway, cy - u * 1.6);
    g.lineTo(u * 2.4 + sway, cy);
    g.lineTo(-u * 2.2 + sway, cy + u * 1.6);
    g.stroke({ width: u * 1.4, color: 0xffffff, alpha: 1, cap: 'round', join: 'round' });
  } else if (status === 'Offline') {
    g.circle(0, cy, u * 5.2);
    g.fill({ color: vehicleColor('Offline', p.dark), alpha: 1 });
    g.stroke({ width: u * 1.2, color: p.halo, alpha: 0.95 });
    g.moveTo(-u * 2.2, cy - u * 2.2);
    g.lineTo(u * 2.2, cy + u * 2.2);
    g.moveTo(u * 2.2, cy - u * 2.2);
    g.lineTo(-u * 2.2, cy + u * 2.2);
    g.stroke({ width: u * 1.3, color: 0xffffff, alpha: 1, cap: 'round' });
  } else if (status === 'Paused') {
    g.circle(0, cy, u * 5.2);
    g.fill({ color: vehicleColor('Paused', p.dark), alpha: 1 });
    g.stroke({ width: u * 1.2, color: p.halo, alpha: 0.95 });
    g.roundRect(-u * 2.4, cy - u * 2.6, u * 1.7, u * 5.2, u * 0.4);
    g.roundRect(u * 0.7, cy - u * 2.6, u * 1.7, u * 5.2, u * 0.4);
    g.fill({ color: 0xffffff, alpha: 1 });
  }

  if (v.ignoreResource) {
    const badgeW = u * 14;
    const badgeH = u * 5.2;
    const badgeY = cy - u * 8;
    g.roundRect(-badgeW / 2, badgeY, badgeW, badgeH, u * 1.5);
    g.fill({ color: 0xd97706, alpha: 0.95 });
    g.stroke({ width: u * 0.9, color: 0xffffff, alpha: 0.9 });
  }
}
