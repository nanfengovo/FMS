/**
 * 单车视图：位姿平滑、高阶样条微插值、双机型（协作复合机器人 / 潜伏顶升机器人）动态切换与动作解算。
 *
 * 彻底根除渲染闪烁：
 * 1. 尺度锁定：强制维持 1:1 真实世界几何尺度，杜绝视距或选中状态下的跳变缩放 (Scale Pop)。
 * 2. 状态指示防眩光：将粗暴的高频硬切断频闪升级为柔和工业级呼吸光导脉冲。
 * 3. 几何消隐与深度优化：贴地标记与选择光环配置 polygonOffset 与深度偏置，彻底消除 Z-Fighting。
 */
import * as THREE from 'three';
import {
  AMR,
  LIFTER,
  AmrDetail,
  AmrModelType,
  AmrRig,
  buildAmr,
  createMarker,
  lampOffMaterial,
  statusLedMaterials
} from './amr-model';
import { ARM_REST, ArmFrame, DEFAULT_PORT_HEIGHT, armTarget } from './arm-motion';
import { PALETTE, TwinKit, emissive } from './kit';
import { worldYaw } from './coords';
import { actionPhaseLabel, visualVehicleStatus } from '@/utils/fms-display';

/** 精度切换距离（米，相机到车辆）。 */
export const LOD = { full: 24, mid: 85, hysteresis: 0.15 };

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

/** 三色灯：0 绿 1 黄 2 红，-1 全灭；blink 表示该灯以柔和呼吸脉冲闪烁。 */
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

export function resolveVehicleModelType(
  vehicle: Fms.VehicleDto,
  explicitType?: AmrModelType
): AmrModelType {
  if (explicitType === 'collaborative' || explicitType === 'lifter') return explicitType;
  const rawType = String(vehicle.vehicleType ?? '').toUpperCase();
  if (rawType.includes('LIFT') || rawType.includes('LATENT_LIFT')) return 'lifter';
  if (rawType.includes('COLLAB') || rawType.includes('COMPOSITE') || rawType.includes('ARM')) return 'collaborative';
  const name = String(vehicle.name ?? vehicle.id ?? '');
  if (name.includes('顶升') || name.includes('潜伏')) return 'lifter';
  if (name.includes('协作') || name.includes('复合') || name.includes('臂')) return 'collaborative';
  if (vehicle.onboardSlots && vehicle.onboardSlots.length > 0) return 'collaborative';
  return 'collaborative';
}

export interface FrameInput {
  vehicle: Fms.VehicleDto;
  dt: number;
  clock: number;
  camDist: number;
  dark: boolean;
  portHeight: number;
  selected: boolean;
  allowFull: boolean;
}

export class VehicleView {
  readonly id: string;
  readonly root = new THREE.Group();
  detail: AmrDetail = 'far';
  private _modelType: AmrModelType = 'collaborative';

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
  private packetInterval = 0.1;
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
    vehicle: Fms.VehicleDto,
    initialModelType?: AmrModelType
  ) {
    this.id = vehicle.id;
    this.root.userData.vehicleId = vehicle.id;
    this._modelType = initialModelType ?? resolveVehicleModelType(vehicle);

    this.marker = createMarker(kit, 0xffffff);
    this.marker.position.set(0, 2.2, 0);
    this.root.add(this.marker);

    this.blob = new THREE.Mesh(
      kit.geo('blob-smooth', () => new THREE.PlaneGeometry(1.85, 1.2)),
      kit.mat('blob-smooth-mat', () => new THREE.MeshBasicMaterial({
        map: blobTexture(kit),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        opacity: 0.52,
        toneMapped: false
      }))
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.015;
    this.blob.renderOrder = 1;
    this.blob.raycast = () => {};
    this.root.add(this.blob);

    this.ring = new THREE.Mesh(
      kit.geo('sel-ring-v2', () => new THREE.RingGeometry(0.82, 0.94, 48)),
      kit.mat('sel-ring-v2-mat', () => new THREE.MeshBasicMaterial({
        color: 0xf5a524,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        toneMapped: false
      }))
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.032;
    this.ring.renderOrder = 4;
    this.ring.visible = false;
    this.ring.raycast = () => {};
    this.root.add(this.ring);

    this.updateOutlineMesh();

    this.ignoreRing = new THREE.Mesh(
      kit.geo('ignore-ring-v2', () => new THREE.RingGeometry(0.96, 1.06, 48)),
      kit.mat('ignore-ring-v2-mat', () => new THREE.MeshBasicMaterial({
        color: 0xd97706,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false
      }))
    );
    this.ignoreRing.rotation.x = -Math.PI / 2;
    this.ignoreRing.position.y = 0.038;
    this.ignoreRing.renderOrder = 4;
    this.ignoreRing.visible = false;
    this.ignoreRing.raycast = () => {};
    this.root.add(this.ignoreRing);

    this.dashed = dashedSilhouette(kit, this._modelType);
    this.dashed.visible = false;
    this.root.add(this.dashed);

    this.attach('far');
    this.update(vehicle);
  }

  get modelType(): AmrModelType {
    return this._modelType;
  }

  setModelType(nextType: AmrModelType) {
    if (this._modelType === nextType) return;
    this._modelType = nextType;

    for (const key of ['full', 'mid', 'far'] as AmrDetail[]) {
      const oldRig = this.rigs[key];
      if (oldRig && oldRig.group.parent) {
        this.root.remove(oldRig.group);
      }
    }
    this.rigs = {};

    if (this.dashed && this.dashed.parent) {
      this.root.remove(this.dashed);
    }
    this.dashed = dashedSilhouette(this.kit, this._modelType);
    this.dashed.visible = false;
    this.root.add(this.dashed);

    this.updateOutlineMesh();
    this.attach(this.detail);
  }

  private updateOutlineMesh() {
    if (this.outline && this.outline.parent) {
      this.root.remove(this.outline);
    }
    const isLifter = this._modelType === 'lifter';
    const L = isLifter ? LIFTER.length + 0.08 : AMR.length + 0.1;
    const W = isLifter ? LIFTER.width + 0.08 : AMR.width + 0.1;
    const H = isLifter ? 0.72 : AMR.deck + AMR.tower.h + 0.1;

    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, W)),
      this.kit.mat('sel-outline-v2', () => new THREE.LineBasicMaterial({
        color: 0xf5a524,
        transparent: true,
        opacity: 0.75,
        toneMapped: false
      }))
    );
    this.outline.position.y = H / 2 + 0.02;
    this.outline.visible = false;
    this.outline.raycast = () => {};
    this.root.add(this.outline);
  }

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

      const curNormYaw = Math.atan2(Math.sin(this.root.rotation.y), Math.cos(this.root.rotation.y));
      this.p0 = {
        x: this.root.position.x,
        z: this.root.position.z,
        yaw: curNormYaw
      };
      this.v0 = { ...this.v1 };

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
      rig = buildAmr(this.kit, detail, this._modelType);
      this.rigs[detail] = rig;
      this.lastStatusKey = '';
    }
    return rig;
  }

  private attach(detail: AmrDetail) {
    for (const key of ['full', 'mid', 'far'] as AmrDetail[]) {
      const rig = this.rigs[key];
      if (rig && key !== detail && rig.group.parent) this.root.remove(rig.group);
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
    if (dist < midLimit || (selected && dist < midLimit * 1.5)) return 'mid';
    return 'far';
  }

  frame(input: FrameInput) {
    const { vehicle, dt, clock, dark } = input;
    const root = this.root;

    // ── 1. 样条微插值 ──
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

    if (elapsed > this.packetInterval) {
      const over = elapsed - this.packetInterval;
      const decay = Math.exp(-over / 0.35);
      currX += this.v1.x * over * decay;
      currZ += this.v1.z * over * decay;
    }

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

    // 尺度锁定：1:1 物理尺度，根除缩放抽搐与跳变
    this.root.scale.set(1, 1, 1);
    if (!online) return;

    // 状态灯条更新
    const statusKey = `${shown}|${this.detail}|${dark ? 1 : 0}`;
    if (statusKey !== this.lastStatusKey) {
      this.lastStatusKey = statusKey;
      const leds = statusLedMaterials(this.kit);
      const led = leds[ledFor(shown)];
      rig.statusLeds.forEach(mesh => {
        mesh.material = led;
      });
    }

    // 协作机器人三色灯塔（平滑呼吸光导脉冲，杜绝 7Hz 刺眼高频硬切断）
    if (rig.towerLamps) {
      const { lamp, blink } = towerLampFor(shown);
      const breath = blink ? 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(clock * 4)) : 1;
      const lampSig = `${this.detail}|${lamp}|${Math.round(breath * 10)}`;
      if (lampSig !== this.lastLampSig) {
        this.lastLampSig = lampSig;
        rig.towerLamps.forEach((mesh, i) => {
          const lit = i === lamp;
          mesh.material = lit ? emissive(this.kit, mesh.userData.color, 0.7 + 1.2 * breath) : lampOffMaterial(this.kit, mesh.userData.color);
        });
      }
    }

    if (this.detail === 'far') return;

    // ── 2. 车身悬挂微动效（俯仰与过弯侧倾） ──
    const speed = Number(vehicle.currentSpeed ?? vehicle.speed ?? 0);
    const angVel = Number(vehicle.currentAngularVelocity ?? 0);
    const accel = (speed - this.prevSpeed) / Math.max(dt, 0.01);
    this.prevSpeed = speed;

    const targetPitch = Math.max(-0.026, Math.min(0.026, accel * 0.018));
    const latAccel = speed * angVel;
    const targetRoll = Math.max(-0.022, Math.min(0.022, -latAccel * 0.015));

    this.pitch += (targetPitch - this.pitch) * (1 - Math.exp(-dt / 0.10));
    this.roll += (targetRoll - this.roll) * (1 - Math.exp(-dt / 0.10));

    if (rig.chassis) {
      rig.chassis.rotation.z = this.pitch;
      rig.chassis.rotation.x = this.roll;
    }

    // ── 3. 差速车轮自转 ──
    const R_wheel = this._modelType === 'lifter' ? 0.09 : 0.105;
    const halfWidth = (this._modelType === 'lifter' ? LIFTER.width : AMR.width) / 2;
    const vLinear = (vehicle.isMovingBackward ? -1 : 1) * speed;
    const vLeft = vLinear - angVel * halfWidth;
    const vRight = vLinear + angVel * halfWidth;

    const spinLeft = -(vLeft * dt) / R_wheel;
    const spinRight = -(vRight * dt) / R_wheel;

    if (rig.driveWheels) {
      if (rig.driveWheels.left) rig.driveWheels.left.rotateOnAxis(new THREE.Vector3(0, 1, 0), spinLeft);
      if (rig.driveWheels.right) rig.driveWheels.right.rotateOnAxis(new THREE.Vector3(0, 1, 0), spinRight);
    }
    if (rig.wheels && rig.wheels.length > 2) {
      const avgSpin = -(vLinear * dt) / (R_wheel * 0.6);
      rig.wheels.slice(2).forEach(w => {
        w.rotateOnAxis(new THREE.Vector3(0, 1, 0), avgSpin);
      });
    }

    // ── 4. 协作机器人专有逻辑：机械臂与 8 储位 ──
    if (this._modelType === 'collaborative') {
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
        });
        const castorSpeed = Math.hypot(vLinear, angVel * 0.45);
        const castorSpin = -(Math.sign(vLinear || 1) * castorSpeed * dt) / 0.05;
        rig.castorWheels.forEach(w => {
          w.rotateOnAxis(new THREE.Vector3(0, 1, 0), castorSpin);
        });
      }

      const phase = String(vehicle.actionPhase || 'Idle');
      const working = phase === 'LiftingUp' || phase === 'PuttingDown';
      const rawProgress = Number(vehicle.actionProgress ?? 0);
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

      const slots = vehicle.onboardSlots;
      rig.slotMagazines.forEach((mag, i) => {
        let visible = slots ? Boolean(slots[i]) : i === 0 && Boolean(vehicle.holdingPayload);
        if (p.slotOverride && p.slotOverride.index === i) visible = p.slotOverride.visible;
        mag.visible = visible;
      });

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

    // ── 5. 顶升机器人专有逻辑：旋转顶升托盘与 FOUP 晶圆盒 ──
    if (this._modelType === 'lifter') {
      const liftTarget = Number(vehicle.liftProgress ?? (vehicle.holdingPayload ? 1 : 0));
      const targetPlateY = (LIFTER.height - 0.015) + LIFTER.liftStroke * Math.max(0, Math.min(1, liftTarget));
      if (rig.lifterPlate) {
        rig.lifterPlate.position.y += (targetPlateY - rig.lifterPlate.position.y) * (1 - Math.exp(-dt / 0.1));
      }
      if (rig.foupPayload) {
        rig.foupPayload.visible = Boolean(vehicle.holdingPayload);
        rig.foupPayload.position.y = (rig.lifterPlate ? rig.lifterPlate.position.y : LIFTER.height) + 0.018;
      }

      if (rig.hmi && clock - this.lastHmi > 0.5) {
        this.lastHmi = clock;
        rig.hmi.update([
          String(vehicle.name || vehicle.id).slice(0, 12),
          this.statusLabel(shown),
          `电量 ${Math.round(vehicle.batteryPercent ?? 0)}%`,
          vehicle.holdingPayload ? 'FOUP 载入' : '空载待命'
        ]);
      }
    }
  }

  private statusLabel(status: string) {
    const table: Record<string, string> = {
      Running: '行驶中',
      Idle: '待命就绪',
      Charging: '智能充电',
      WaitingLock: '等待放行',
      Avoiding: '避让减速',
      Error: '报警停机',
      Fault: '机构故障',
      Estop: '急停按下',
      Paused: '临时暂停',
      Offline: '通讯离线'
    };
    return table[status] ?? status;
  }

  get statusNow() {
    return this.statusShown;
  }

  focusPoint(out: any) {
    const h = this._modelType === 'lifter' ? 0.42 : 0.85;
    out.set(this.root.position.x, h, this.root.position.z);
    return out;
  }

  invalidateTheme() {
    this.lastStatusKey = '';
    this.lastLampSig = '';
  }

  dispose() {
    for (const key of ['full', 'mid', 'far'] as AmrDetail[]) {
      const rig = this.rigs[key];
      if (rig && rig.group.parent) {
        this.root.remove(rig.group);
      }
    }
    this.rigs = {};
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}

function dashedSilhouette(kit: TwinKit, modelType: AmrModelType) {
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

  if (modelType === 'lifter') {
    addBox(LIFTER.length, LIFTER.height, LIFTER.width, 0, LIFTER.height / 2, 0);
  } else {
    addBox(AMR.length, AMR.deck, AMR.width, 0, AMR.deck / 2, 0);
    addBox(AMR.tower.w, AMR.tower.h, AMR.tower.d, AMR.tower.x, AMR.deck + AMR.tower.h / 2, AMR.tower.z);
  }

  group.raycast = () => {};
  return group;
}

function blobTexture(kit: TwinKit) {
  return kit.geo('blob-tex-smooth', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
      g.addColorStop(0, 'rgba(0,0,0,0.8)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(canvas);
  });
}

export { DEFAULT_PORT_HEIGHT, PALETTE };
