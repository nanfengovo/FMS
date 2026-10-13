/**
 * 单车视图：位姿平滑、三档精度切换、状态灯、机械臂动作与储位占用。
 * 所有显示内容来自后端遥测（状态、作业阶段、动作进度、车载储位），这里不编造任何状态。
 */
import * as THREE from 'three';
import { AMR, AmrDetail, AmrRig, buildAmr, createMarker, lampOffMaterial, statusLedMaterials } from './amr-model';
import { ARM_REST, ArmFrame, DEFAULT_PORT_HEIGHT, armTarget } from './arm-motion';
import { PALETTE, TwinKit, emissive } from './kit';
import { worldYaw } from './coords';
import { actionPhaseLabel, visualVehicleStatus } from '@/utils/fms-display';

/** 精度切换距离（米，相机到车辆）。中景覆盖正常俯视，避免整张厂图只剩圆点。 */
export const LOD = { full: 18, mid: 70, hysteresis: 0.12 };

const STATUS_HEX_LIGHT: Record<string, number> = {
  Running: 0x1d5fd1,
  Assigned: 0x7c4ddb,
  Idle: 0x13897f,
  WaitingLock: 0xc77d12,
  Avoiding: 0xc12a52,
  Error: 0xc62828,
  Fault: 0xc62828,
  Estop: 0xc62828,
  Charging: 0x7c4ddb,
  Paused: 0x5f6f82,
  Offline: 0x8a95a3
};
const STATUS_HEX_DARK: Record<string, number> = {
  Running: 0x5aa7ff,
  Assigned: 0xa78bfa,
  Idle: 0x3dbeae,
  WaitingLock: 0xe9a23a,
  Avoiding: 0xee6a8c,
  Error: 0xf0605d,
  Fault: 0xf0605d,
  Estop: 0xf0605d,
  Charging: 0xc4b5fd,
  Paused: 0x93a1b0,
  Offline: 0x66727f
};

export function statusHex(status: string, dark: boolean) {
  return (dark ? STATUS_HEX_DARK : STATUS_HEX_LIGHT)[status] ?? (dark ? 0x93a1b0 : 0x5f6f82);
}

type LedKey = 'cyan' | 'blue' | 'amber' | 'red' | 'violet' | 'green' | 'grey';

function ledFor(status: string): LedKey {
  switch (status) {
    case 'Running':
      return 'blue';
    case 'Assigned':
      return 'green';
    case 'Charging':
      return 'violet';
    case 'WaitingLock':
    case 'Avoiding':
    case 'Paused':
      return 'amber';
    case 'Error':
    case 'Fault':
    case 'Estop':
      return 'red';
    case 'Offline':
      return 'grey';
    default:
      return 'cyan';
  }
}

/** 三色灯：0 绿 1 黄 2 红，-1 全灭；blink 表示该灯闪烁。 */
function towerLampFor(status: string): { lamp: number; blink: boolean } {
  switch (status) {
    case 'Running':
    case 'Idle':
      return { lamp: 0, blink: false };
    case 'Assigned':
    case 'Charging':
      return { lamp: 1, blink: false };
    case 'WaitingLock':
    case 'Avoiding':
    case 'Paused':
      return { lamp: 1, blink: true };
    case 'Error':
    case 'Fault':
    case 'Estop':
      return { lamp: 2, blink: true };
    default:
      return { lamp: -1, blink: false };
  }
}

export interface FrameInput {
  vehicle: Fms.VehicleDto;
  dt: number;
  clock: number;
  camDist: number;
  dark: boolean;
  portHeight: number;
  selected: boolean;
  /** 近景精度名额：外部统计后传入，避免同屏太多完整模型 */
  allowFull: boolean;
}

export class VehicleView {
  readonly id: string;
  readonly root = new THREE.Group();
  detail: AmrDetail = 'far';
  /** 目标位姿（地图换算后的世界坐标） */
  private tx = 0;
  private tz = 0;
  private tyaw = 0;
  private ready = false;

  // ── 微插值与高保真运动学滤波状态 ──
  private p0 = { x: 0, z: 0, yaw: 0 };
  private p1 = { x: 0, z: 0, yaw: 0 };
  private v0 = { x: 0, z: 0 };
  private v1 = { x: 0, z: 0 };
  private packetTime = 0;
  private packetInterval = 0.1; // 默认 100ms
  private lastPacketKey = '';
  private prevSpeed = 0;
  private pitch = 0;
  private roll = 0;

  private rigs: Partial<Record<AmrDetail, AmrRig>> = {};
  private marker: any;
  private blob: any;
  private ring: any;
  private outline: any;
  private ignoreRing: any;
  private pose: ArmFrame = { ...ARM_REST, held: false, slotOverride: null };
  private progressShown = 0;
  private lastStatusKey = '';
  private lastLampSig = '';
  private lastHmi = 0;
  private dashed: any;
  private statusShown = 'Idle';
  lastData: Fms.VehicleDto | null = null;

  constructor(
    private kit: TwinKit,
    vehicle: Fms.VehicleDto
  ) {
    this.id = vehicle.id;
    this.root.userData.vehicleId = vehicle.id;
    this.marker = createMarker(kit, 0xffffff);
    this.marker.position.set(0, 2.4, 0);
    this.root.add(this.marker);

    this.blob = new THREE.Mesh(
      kit.geo('blob', () => new THREE.PlaneGeometry(1.9, 1.15)),
      kit.mat('blob-mat', () => new THREE.MeshBasicMaterial({
        map: blobTexture(kit),
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
        toneMapped: false
      }))
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.012;
    this.blob.renderOrder = 1;
    this.blob.raycast = () => {};
    this.root.add(this.blob);

    this.ring = new THREE.Mesh(
      kit.geo('sel-ring', () => new THREE.RingGeometry(0.86, 0.98, 48)),
      kit.mat('sel-ring-mat', () => new THREE.MeshBasicMaterial({ color: 0xf5a524, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;
    this.ring.renderOrder = 4;
    this.ring.visible = false;
    this.ring.raycast = () => {};
    this.root.add(this.ring);

    this.outline = new THREE.LineSegments(
      kit.geo('sel-outline', () => {
        const box = new THREE.BoxGeometry(AMR.length + 0.12, AMR.deck + AMR.tower.h + 0.12, AMR.width + 0.12);
        const edges = new THREE.EdgesGeometry(box);
        box.dispose();
        edges.translate(0, (AMR.deck + AMR.tower.h) / 2 + 0.03, 0);
        return edges;
      }),
      kit.mat('sel-outline-mat', () => new THREE.LineBasicMaterial({ color: 0xf5a524, transparent: true, opacity: 0.9, toneMapped: false }))
    );
    this.outline.visible = false;
    this.outline.raycast = () => {};
    this.root.add(this.outline);

    this.ignoreRing = new THREE.Mesh(
      kit.geo('ignore-ring', () => new THREE.RingGeometry(0.95, 1.08, 48)),
      kit.mat('ignore-ring-mat', () => new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
    );
    this.ignoreRing.rotation.x = -Math.PI / 2;
    this.ignoreRing.position.y = 0.035;
    this.ignoreRing.renderOrder = 4;
    this.ignoreRing.visible = false;
    this.ignoreRing.raycast = () => {};
    this.root.add(this.ignoreRing);

    this.dashed = dashedSilhouette(kit);
    this.dashed.visible = false;
    this.root.add(this.dashed);

    this.attach('far');
    this.update(vehicle);
  }

  /** 收到新遥测：更新高阶样条插值端点，实现 60fps 丝滑无抖动运动。 */
  update(vehicle: Fms.VehicleDto) {
    this.lastData = vehicle;
    const targetX = vehicle.pose.x;
    const targetZ = vehicle.pose.y;
    const targetYaw = -worldYaw(Number(vehicle.pose.theta || 0));

    this.tx = targetX;
    this.tz = targetZ;
    this.tyaw = targetYaw;

    const packetKey = `${vehicle.pose.x.toFixed(3)},${vehicle.pose.y.toFixed(3)},${Number(vehicle.pose.theta || 0).toFixed(3)},${Number(vehicle.currentSpeed ?? vehicle.speed ?? 0).toFixed(2)}`;

    if (!this.ready) {
      this.root.position.set(targetX, 0, targetZ);
      this.root.rotation.y = targetYaw;
      this.p0 = { x: targetX, z: targetZ, yaw: targetYaw };
      this.p1 = { x: targetX, z: targetZ, yaw: targetYaw };
      this.v0 = { x: 0, z: 0 };
      this.v1 = { x: 0, z: 0 };
      this.packetTime = performance.now() * 0.001;
      this.lastPacketKey = packetKey;
      this.ready = true;
      return;
    }

    if (packetKey !== this.lastPacketKey) {
      this.lastPacketKey = packetKey;
      const now = performance.now() * 0.001;
      if (this.packetTime > 0) {
        const dtPacket = Math.min(0.35, Math.max(0.04, now - this.packetTime));
        this.packetInterval = this.packetInterval * 0.6 + dtPacket * 0.4;
      }
      this.packetTime = now;

      // 当前渲染位置作为 Hermite 曲线起点，正规化到 [-PI, PI]
      const curNormYaw = Math.atan2(Math.sin(this.root.rotation.y), Math.cos(this.root.rotation.y));
      this.p0 = {
        x: this.root.position.x,
        z: this.root.position.z,
        yaw: curNormYaw
      };
      this.v0 = { ...this.v1 };

      // 最短角展开，保证 p1.yaw 与 p0.yaw 处在严格同一无跳跃连续分支
      const dyawShortest = Math.atan2(Math.sin(targetYaw - curNormYaw), Math.cos(targetYaw - curNormYaw));
      this.p1 = {
        x: targetX,
        z: targetZ,
        yaw: curNormYaw + dyawShortest
      };

      const spd = Number(vehicle.currentSpeed ?? vehicle.speed ?? 0);
      const isBw = Boolean(vehicle.isMovingBackward);
      const moveSign = isBw ? -1 : 1;
      const theta = Number(vehicle.pose.theta || 0);
      this.v1 = {
        x: moveSign * spd * Math.cos(theta),
        z: moveSign * spd * Math.sin(theta)
      };
    }
  }

  private rigFor(detail: AmrDetail) {
    let rig = this.rigs[detail];
    if (!rig) {
      rig = buildAmr(this.kit, detail);
      this.rigs[detail] = rig;
      this.lastStatusKey = '';
    }
    return rig;
  }

  private attach(detail: AmrDetail) {
    for (const key of ['full', 'mid', 'far'] as AmrDetail[]) {
      const rig = this.rigs[key];
      if (rig && key !== detail) this.root.remove(rig.group);
    }
    const rig = this.rigFor(detail);
    if (!rig.group.parent) this.root.add(rig.group);
    this.detail = detail;
    this.marker.visible = false;
    this.lastStatusKey = '';
    this.lastLampSig = '';
  }

  private chooseDetail(dist: number, selected: boolean, allowFull: boolean): AmrDetail {
    const h = LOD.hysteresis;
    const fullLimit = this.detail === 'full' ? LOD.full * (1 + h) : LOD.full;
    const midLimit = this.detail !== 'far' ? LOD.mid * (1 + h) : LOD.mid;
    if (dist < fullLimit && (allowFull || this.detail === 'full')) return 'full';
    if (dist < midLimit || (selected && dist < midLimit * 1.6)) return 'mid';
    return 'far';
  }

  /** 每帧推进：Hermite 样条微插值、底盘悬挂俯仰/侧倾、差速车轮自转与万向节偏转。 */
  frame(input: FrameInput) {
    const { vehicle, dt, clock, dark } = input;
    const root = this.root;

    // ── 1. 三次 Hermite 样条微插值 (60fps 丝滑消除步进脉冲) ──
    const now = performance.now() * 0.001;
    const elapsed = Math.max(0, now - this.packetTime);
    const s = Math.min(1.0, elapsed / Math.max(0.02, this.packetInterval));

    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;

    const tau = this.packetInterval;
    let currX = h00 * this.p0.x + h10 * (tau * this.v0.x) + h01 * this.p1.x + h11 * (tau * this.v1.x);
    let currZ = h00 * this.p0.z + h10 * (tau * this.v0.z) + h01 * this.p1.z + h11 * (tau * this.v1.z);

    // 若丢包或遥测延期，平滑航位推算并指数渐进阻尼
    if (elapsed > this.packetInterval) {
      const over = elapsed - this.packetInterval;
      const decay = Math.exp(-over / 0.35);
      currX += this.v1.x * over * decay;
      currZ += this.v1.z * over * decay;
    }

    // 偏航角：使用展开后的最短弧平滑插值 (Shortest Arc Hermite Slerp，无多圈缠绕与 2π 跳变)
    const smoothS = 3 * s2 - 2 * s3;
    const currYaw = this.p0.yaw + smoothS * (this.p1.yaw - this.p0.yaw);

    root.position.x = currX;
    root.position.z = currZ;
    root.rotation.y = currYaw;

    const wanted = this.chooseDetail(input.camDist, input.selected, input.allowFull);
    if (wanted !== this.detail) this.attach(wanted);
    const rig = this.rigs[this.detail]!;

    const shown = visualVehicleStatus(vehicle);
    this.statusShown = shown;
    const online = vehicle.isEnabled !== false && vehicle.presenceOnline !== false && vehicle.online !== false;
    this.dashed.visible = !online;
    this.ignoreRing.visible = Boolean(vehicle.ignoreResource);
    if (rig.group) rig.group.visible = online;
    this.blob.visible = online;
    this.marker.visible = false;
    this.ring.visible = input.selected;
    this.outline.visible = input.selected && this.detail !== 'far';
    const presence = this.detail === 'full' ? 1 : Math.min(2.4, Math.max(1, input.camDist / 34));
    this.root.scale.setScalar(input.selected && input.camDist < 16 ? 1 : presence);
    if (!online) return;

    // 状态灯与三色灯
    const statusKey = `${shown}|${this.detail}|${dark ? 1 : 0}`;
    if (statusKey !== this.lastStatusKey) {
      this.lastStatusKey = statusKey;
      const leds = statusLedMaterials(this.kit);
      const led = leds[ledFor(shown)];
      rig.statusLeds.forEach(mesh => {
        mesh.material = led;
      });
    }
    if (rig.towerLamps) {
      const { lamp, blink } = towerLampFor(shown);
      const on = !blink || Math.sin(clock * 7) > 0;
      const lampSig = `${this.detail}|${lamp}|${on ? 1 : 0}`;
      if (lampSig !== this.lastLampSig) {
        this.lastLampSig = lampSig;
        rig.towerLamps.forEach((mesh, i) => {
          const lit = i === lamp && on;
          mesh.material = lit ? emissive(this.kit, mesh.userData.color, 1.7) : lampOffMaterial(this.kit, mesh.userData.color);
        });
      }
    }

    if (this.detail === 'far') return;

    // ── 2. 车身悬挂动态俯仰与过弯离心侧倾 (Suspension Dynamics) ──
    const speed = Number(vehicle.currentSpeed ?? vehicle.speed ?? 0);
    const angVel = Number(vehicle.currentAngularVelocity ?? 0);

    const accel = (speed - this.prevSpeed) / Math.max(dt, 0.01);
    this.prevSpeed = speed;

    // 纵向加速抬头 / 刹车点头 (~0.03 rad)
    const targetPitch = Math.max(-0.032, Math.min(0.032, accel * 0.022));
    // 过弯离心侧倾 (~0.025 rad)
    const latAccel = speed * angVel;
    const targetRoll = Math.max(-0.026, Math.min(0.026, -latAccel * 0.018));

    this.pitch += (targetPitch - this.pitch) * (1 - Math.exp(-dt / 0.10));
    this.roll += (targetRoll - this.roll) * (1 - Math.exp(-dt / 0.10));

    if (rig.chassis) {
      rig.chassis.rotation.z = this.pitch;
      rig.chassis.rotation.x = this.roll;
    }

    // ── 3. 双轮差速滚动与万向脚轮偏航 (Realistic Differential Wheels) ──
    const R_wheel = 0.105;
    const halfWidth = 0.40;
    const isBw = Boolean(vehicle.isMovingBackward);
    const fwdSign = isBw ? -1 : 1;
    const vLinear = fwdSign * speed;
    const vLeft = vLinear - angVel * halfWidth;
    const vRight = vLinear + angVel * halfWidth;
    // 轮毂局部 Y 轴指向世界 +Z，前进转动物理角速度为负
    const spinLeft = -(vLeft * dt) / R_wheel;
    const spinRight = -(vRight * dt) / R_wheel;

    if (rig.driveWheels?.left && rig.driveWheels?.right) {
      rig.driveWheels.left.rotateOnAxis(new THREE.Vector3(0, 1, 0), spinLeft);
      rig.driveWheels.right.rotateOnAxis(new THREE.Vector3(0, 1, 0), spinRight);
    } else {
      rig.wheels.forEach(w => {
        w.rotateOnAxis(new THREE.Vector3(0, 1, 0), -(vLinear * dt) / R_wheel);
      });
    }

    // 脚轮万向转向节随行进方向偏转与自转：前后万向轮力臂相反，舵角镜像偏转
    if (rig.castorKnuckles && rig.castorWheels) {
      const isMoving = Math.abs(vLinear) > 0.02 || Math.abs(angVel) > 0.02;
      rig.castorKnuckles.forEach(knuckle => {
        if (isMoving) {
          const armX = Number(knuckle.userData.armX ?? 0.5);
          const vLat = angVel * armX;
          const castorHeading = Math.atan2(vLat, Math.max(Math.abs(vLinear), 0.12) * Math.sign(vLinear || 1));
          const diff = Math.atan2(Math.sin(castorHeading - knuckle.rotation.y), Math.cos(castorHeading - knuckle.rotation.y));
          knuckle.rotation.y += diff * (1 - Math.exp(-dt / 0.07));
        }
        // 停车时保持当前偏转航向，避免机械节突变归零
      });

      const castorSpeed = Math.hypot(vLinear, angVel * 0.45);
      const castorSpin = -(Math.sign(vLinear || 1) * castorSpeed * dt) / 0.05;
      rig.castorWheels.forEach(w => {
        w.rotateOnAxis(new THREE.Vector3(0, 1, 0), castorSpin);
      });
    }

    // 机械臂：目标姿态来自真实作业阶段与进度，再做轻微阻尼
    const phase = String(vehicle.actionPhase || 'Idle');
    const working = phase === 'LiftingUp' || phase === 'PuttingDown';
    const rawProgress = Number(vehicle.actionProgress ?? 0);
    // 进度以 10Hz 到达，这里平滑到目标，避免动作一顿一顿
    if (working) {
      if (rawProgress < this.progressShown - 0.3) this.progressShown = rawProgress;
      this.progressShown += (rawProgress - this.progressShown) * (1 - Math.exp(-dt / 0.07));
    } else {
      this.progressShown = 0;
    }
    const target = armTarget({
      phase,
      progress: this.progressShown,
      slotIndex: vehicle.actionSlotIndex ?? -1,
      portHeight: input.portHeight,
      clock
    });
    const follow = 1 - Math.exp(-dt / (working ? 0.05 : 0.16));
    const p = this.pose;
    p.j1 += (target.j1 - p.j1) * follow;
    p.j2 += (target.j2 - p.j2) * follow;
    p.j3 += (target.j3 - p.j3) * follow;
    p.j4 += (target.j4 - p.j4) * follow;
    p.j5 += (target.j5 - p.j5) * follow;
    p.grip += (target.grip - p.grip) * follow;
    p.held = target.held;
    p.slotOverride = target.slotOverride;

    const joints = rig.joints;
    if (joints) {
      joints.j1.rotation.y = p.j1;
      joints.j2.rotation.z = p.j2;
      joints.j3.rotation.z = p.j3;
      joints.j4.rotation.z = p.j4;
      joints.j5.rotation.y = p.j5;
    }
    if (rig.fingers) {
      const gap = 0.064 + 0.041 * p.grip;
      rig.fingers[0].position.x = -gap;
      rig.fingers[1].position.x = gap;
    }
    if (rig.heldMagazine) rig.heldMagazine.visible = p.held;

    // 车载储位：真实占用，动作进行中按动作进度显示正在转移的那一格
    const slots = vehicle.onboardSlots;
    rig.slotMagazines.forEach((mag, i) => {
      let visible = slots ? Boolean(slots[i]) : i === 0 && Boolean(vehicle.holdingPayload);
      if (p.slotOverride && p.slotOverride.index === i) visible = p.slotOverride.visible;
      mag.visible = visible;
    });

    // 近景屏幕：每 0.5 秒刷新一次
    if (rig.hmi && clock - this.lastHmi > 0.5) {
      this.lastHmi = clock;
      rig.hmi.update([
        String(vehicle.name || vehicle.id).slice(0, 14),
        working || phase === 'PermitWait' || phase === 'CheckingRfid' ? actionPhaseLabel(phase) : this.statusLabel(shown),
        `电量 ${Math.round(vehicle.batteryPercent ?? 0)}%`,
        `载具 ${(slots ? slots.filter(Boolean).length : vehicle.holdingPayload ? 1 : 0)}/${AMR.slotCount}`
      ]);
    }
  }

  private statusLabel(status: string) {
    const table: Record<string, string> = {
      Running: '行驶中',
      Idle: '待命',
      Charging: '充电中',
      WaitingLock: '等待放行',
      Avoiding: '避让中',
      Error: '故障',
      Fault: '故障',
      Estop: '急停',
      Paused: '暂停',
      Offline: '离线',
      Assigned: '作业中'
    };
    return table[status] || status;
  }

  get statusNow() {
    return this.statusShown;
  }

  /** 机械臂指尖在世界坐标的位置，供特写相机与跟随使用。 */
  focusPoint(out: any) {
    out.set(this.root.position.x, 0.85, this.root.position.z);
    return out;
  }

  invalidateTheme() {
    this.lastStatusKey = '';
    this.lastLampSig = '';
  }

  dispose() {
    this.root.removeFromParent();
    this.rigs = {};
  }
}

function dashedSilhouette(kit: TwinKit) {
  const group = new THREE.Group();
  const material = kit.mat('offline-dash', () => new THREE.LineDashedMaterial({
    color: 0x64748b,
    dashSize: 0.09,
    gapSize: 0.06,
    transparent: true,
    opacity: 0.95
  }));
  const ghostMaterial = kit.mat('offline-ghost', () => new THREE.MeshBasicMaterial({
    color: 0x475569,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  }));
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const box = new THREE.BoxGeometry(w, h, d);
    box.translate(x, y, z);
    const ghost = new THREE.Mesh(box, ghostMaterial);
    ghost.raycast = () => {};
    group.add(ghost);
    const edges = new THREE.EdgesGeometry(box);
    const line = new THREE.LineSegments(edges, material);
    line.computeLineDistances();
    line.raycast = () => {};
    group.add(line);
  };
  addBox(AMR.length, AMR.deck, AMR.width, 0, AMR.deck / 2, 0);
  addBox(AMR.tower.w, AMR.tower.h, AMR.tower.d, AMR.tower.x, AMR.deck + AMR.tower.h / 2, AMR.tower.z);
  group.raycast = () => {};
  return group;
}

function blobTexture(kit: TwinKit) {
  return kit.geo('blob-tex', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.38)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(canvas);
  });
}

export { DEFAULT_PORT_HEIGHT, PALETTE };
