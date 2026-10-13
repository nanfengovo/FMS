/**
 * 协作臂动作：逆运动学 + 工步关键帧。
 *
 * 机械臂 j1 偏航、j2/j3/j4 在同一竖直平面内俯仰，所以每个目标点都可以用平面两连杆 + 腕部直接解析反解，
 * 不需要手调关节表。动作进度来自后端真实的取/放货工步（ActionProgress 0→1），
 * 取货：机台口 -> 夹取 -> 回收 -> 转到料架 -> 放入储位；放货反过来。
 */
import { AMR, slotLocal } from './amr-model';

export interface ArmPose {
  j1: number;
  j2: number;
  j3: number;
  j4: number;
  j5: number;
  /** 0 合拢 ~ 1 张开 */
  grip: number;
}

export interface ArmFrame extends ArmPose {
  /** 夹爪里是否夹着料盒 */
  held: boolean;
  /** 动作期间需要强制显示/隐藏的储位：{ index, visible } */
  slotOverride: { index: number; visible: boolean } | null;
}

type V3 = { x: number; y: number; z: number };

/** 车体侧面到设备口的距离：停靠精度 +-10 mm，机械臂伸出约 0.55 m。 */
export const DOCK_GAP = 0.55;
/** 设备口深度（臂尖伸进口内的距离）。 */
const PORT_DEPTH = 0.08;
/** 默认的设备口高度（距地面，米）。 */
export const DEFAULT_PORT_HEIGHT = 0.95;

/** 收起姿态：大臂向前抬起，小臂折回，夹爪停在台面上方，侧面就能看出是一条臂。 */
export const ARM_REST: ArmPose = { j1: 0.2, j2: -1.2, j3: 2.2, j4: -0.95, j5: 0.15, grip: 0.28 };
const REST: ArmPose = ARM_REST;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function wrap(a: number) {
  let v = a;
  while (v > Math.PI) v -= Math.PI * 2;
  while (v < -Math.PI) v += Math.PI * 2;
  return v;
}

function unwrapNear(angle: number, reference: number) {
  let v = angle;
  while (v - reference > Math.PI) v -= Math.PI * 2;
  while (v - reference < -Math.PI) v += Math.PI * 2;
  return v;
}

/**
 * 平面反解：目标点 (r, h) 相对肩关节枢轴，toolAngle 为末端轴在平面内的绝对俯仰角。
 * 末端轴方向 d(a) = (-sin a, cos a)。取肘部朝上的解；目标超出臂展时按最大/最小臂展截断。
 */
export function solvePlanar(r: number, h: number, toolAngle: number) {
  const { L1, L2, L3 } = AMR;
  const wx = r + L3 * Math.sin(toolAngle);
  const wy = h - L3 * Math.cos(toolAngle);
  const reach = Math.hypot(wx, wy);
  const dist = clamp(reach, Math.abs(L1 - L2) + 0.03, L1 + L2 - 0.01);
  const thw = Math.atan2(-wx, wy);
  const cosAlpha = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
  const alpha = Math.acos(clamp(cosAlpha, -1, 1));
  const options = [thw + alpha, thw - alpha].map(a2 => ({
    a2,
    ex: -Math.sin(a2) * L1,
    ey: Math.cos(a2) * L1
  }));
  const pick = options[0].ey >= options[1].ey ? options[0] : options[1];
  const wcx = -Math.sin(thw) * dist;
  const wcy = Math.cos(thw) * dist;
  const th2 = Math.atan2(-(wcx - pick.ex), wcy - pick.ey);
  return { j2: wrap(pick.a2), j3: wrap(th2 - pick.a2), j4: wrap(toolAngle - th2) };
}

/** 车体坐标系下的指尖目标 -> 关节角。toolAngle 为末端轴在臂平面内的俯仰角（-π/2 = 水平向外，π = 朝下）。 */
export function solveTip(tip: V3, toolAngle: number, roll = 0): ArmPose {
  const dx = tip.x - AMR.armRoot.x;
  const dz = tip.z - AMR.armRoot.z;
  const off = AMR.lateralOffset;
  const R = Math.max(Math.hypot(dx, dz), off + 0.01);
  const rPlane = Math.sqrt(Math.max(R * R - off * off, 1e-4));
  const direction = Math.atan2(-dz, dx);
  // 末端平面相对 j1 轴有 0.07 的横向偏置，偏航要补偿它
  const j1 = direction + Math.atan2(off, rPlane);
  const h = tip.y - AMR.deck - (AMR.j1Height + AMR.j2Height);
  const { j2, j3, j4 } = solvePlanar(rPlane, h, toolAngle);
  return { j1, j2, j3, j4, j5: roll, grip: 1 };
}

interface Key {
  t: number;
  pose: ArmPose;
}

export interface ArmSequence {
  keys: Key[];
  heldFrom: number;
  heldTo: number;
  slotShowFrom: number;
  slotShowTo: number;
}

function withGrip(pose: ArmPose, grip: number): ArmPose {
  return { ...pose, grip };
}

/** 保证相邻关键帧的 j1 沿最短路径转动。 */
function continuous(keys: Key[]) {
  let prev = keys[0].pose.j1;
  for (const key of keys) {
    key.pose.j1 = unwrapNear(key.pose.j1, prev);
    prev = key.pose.j1;
  }
  return keys;
}

const sequenceCache = new Map<string, ArmSequence>();

/** 取/放货动作关键帧。slotIndex 决定料架高度，portHeight 为设备口高度（距地面）。 */
export function buildSequence(kind: 'pick' | 'place', slotIndex: number, portHeight: number): ArmSequence {
  const cacheKey = `${kind}|${slotIndex}|${portHeight.toFixed(2)}`;
  const cached = sequenceCache.get(cacheKey);
  if (cached) return cached;

  const slot = slotLocal(clamp(slotIndex, 0, AMR.slotCount - 1));
  const T = AMR.tower;
  const faceZ = -(AMR.width / 2 + DOCK_GAP);
  const stationX = AMR.armRoot.x;

  // 机台口：工具水平朝 -Z（车辆左侧）
  const stationApproach = solveTip({ x: stationX, y: portHeight, z: faceZ + 0.22 }, -Math.PI / 2);
  const stationInsert = solveTip({ x: stationX, y: portHeight, z: faceZ - PORT_DEPTH }, -Math.PI / 2);

  // 料架：料架开口朝 +X，工具水平朝 -X；指尖比料盒中心再往前 0.03
  const slotCenter = { x: T.x + slot.x, y: AMR.deck + slot.y + 0.06, z: T.z + slot.z };
  const rackApproach = solveTip({ x: slotCenter.x - 0.03 + 0.24, y: slotCenter.y, z: slotCenter.z }, -Math.PI / 2);
  const rackInsert = solveTip({ x: slotCenter.x - 0.03, y: slotCenter.y, z: slotCenter.z }, -Math.PI / 2);

  // 离开车体、越过料架的过渡姿态：臂抬高，工具朝下
  const ready = solveTip({ x: 0.5, y: AMR.deck + 0.75, z: -0.3 }, Math.PI);
  const readyRack = solveTip({ x: 0.28, y: AMR.deck + 0.95, z: 0.06 }, Math.PI);

  const open = 1;
  const shut = 0;
  const stow = withGrip(REST, 0.3);

  let keys: Key[];
  let heldFrom: number;
  let heldTo: number;
  let slotShowFrom: number;
  let slotShowTo: number;

  if (kind === 'pick') {
    keys = [
      { t: 0.0, pose: stow },
      { t: 0.1, pose: withGrip(ready, 0.6) },
      { t: 0.24, pose: withGrip(stationApproach, open) },
      { t: 0.34, pose: withGrip(stationInsert, open) },
      { t: 0.42, pose: withGrip(stationInsert, shut) },
      { t: 0.52, pose: withGrip(stationApproach, shut) },
      { t: 0.62, pose: withGrip(readyRack, shut) },
      { t: 0.74, pose: withGrip(rackApproach, shut) },
      { t: 0.84, pose: withGrip(rackInsert, shut) },
      { t: 0.9, pose: withGrip(rackInsert, open) },
      { t: 0.95, pose: withGrip(rackApproach, open) },
      { t: 1.0, pose: stow }
    ];
    heldFrom = 0.42;
    heldTo = 0.9;
    slotShowFrom = 0.9;
    slotShowTo = 2;
  } else {
    keys = [
      { t: 0.0, pose: stow },
      { t: 0.1, pose: withGrip(readyRack, 0.6) },
      { t: 0.22, pose: withGrip(rackApproach, open) },
      { t: 0.32, pose: withGrip(rackInsert, open) },
      { t: 0.38, pose: withGrip(rackInsert, shut) },
      { t: 0.48, pose: withGrip(rackApproach, shut) },
      { t: 0.58, pose: withGrip(ready, shut) },
      { t: 0.7, pose: withGrip(stationApproach, shut) },
      { t: 0.78, pose: withGrip(stationInsert, shut) },
      { t: 0.84, pose: withGrip(stationInsert, open) },
      { t: 0.92, pose: withGrip(stationApproach, open) },
      { t: 1.0, pose: stow }
    ];
    heldFrom = 0.38;
    heldTo = 0.84;
    slotShowFrom = -1;
    slotShowTo = 0.38;
  }

  const sequence: ArmSequence = { keys: continuous(keys), heldFrom, heldTo, slotShowFrom, slotShowTo };
  sequenceCache.set(cacheKey, sequence);
  return sequence;
}

const smooth = (u: number) => u * u * (3 - 2 * u);

export function sampleSequence(sequence: ArmSequence, progress: number): ArmPose {
  const p = clamp(progress, 0, 1);
  const { keys } = sequence;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p <= b.t) {
      const span = Math.max(b.t - a.t, 1e-6);
      const s = smooth(clamp((p - a.t) / span, 0, 1));
      return {
        j1: a.pose.j1 + (b.pose.j1 - a.pose.j1) * s,
        j2: a.pose.j2 + (b.pose.j2 - a.pose.j2) * s,
        j3: a.pose.j3 + (b.pose.j3 - a.pose.j3) * s,
        j4: a.pose.j4 + (b.pose.j4 - a.pose.j4) * s,
        j5: a.pose.j5 + (b.pose.j5 - a.pose.j5) * s,
        grip: a.pose.grip + (b.pose.grip - a.pose.grip) * s
      };
    }
  }
  return keys[keys.length - 1].pose;
}

export interface ArmInput {
  phase: string;
  progress: number;
  slotIndex: number;
  portHeight: number;
  clock: number;
}

/** 由真实作业阶段得到目标姿态。 */
export function armTarget(input: ArmInput): ArmFrame {
  const phase = input.phase.toLowerCase();
  const idle: ArmFrame = { ...REST, held: false, slotOverride: null };

  if (phase === 'liftingup' || phase === 'puttingdown') {
    const kind = phase === 'liftingup' ? 'pick' : 'place';
    const sequence = buildSequence(kind, input.slotIndex < 0 ? 0 : input.slotIndex, input.portHeight);
    const pose = sampleSequence(sequence, input.progress);
    const held = input.progress >= sequence.heldFrom && input.progress < sequence.heldTo;
    const showing = input.progress >= sequence.slotShowFrom && input.progress < sequence.slotShowTo;
    return {
      ...pose,
      held,
      slotOverride: input.slotIndex >= 0 ? { index: input.slotIndex, visible: showing } : null
    };
  }

  if (phase === 'permitwait' || phase === 'checkingrfid' || phase === 'arrived') {
    // 到站后抬臂待命，扫码时手腕来回摆动
    const sequence = buildSequence('pick', 0, input.portHeight);
    const hover = sequence.keys[2].pose;
    const sweep = phase === 'checkingrfid' ? Math.sin(input.clock * 6) * 0.35 : 0;
    return { ...hover, j5: hover.j5 + sweep, grip: 0.7, held: false, slotOverride: null };
  }

  return idle;
}
