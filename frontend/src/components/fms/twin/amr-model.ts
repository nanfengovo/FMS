/**
 * 工业洁净室 AMR 3D 程序化模型库。
 *
 * 支持两类半导体工厂核心机型，根据车型定义及业务场景动态加载：
 * 1. 协作机器人 (Collaborative Composite AMR):
 *    - 原型：工业 / AMR AMR 协作复合移动机器人 + CollaborativeArm 6轴协作臂
 *    - 配备：8 储位旋转料架、6 轴协作机械臂、晶圆弹匣夹爪、三色状态指示灯塔、车载 HMI
 * 2. 顶升机器人 (Latent Lifter AMR):
 *    - 原型：半导体洁净室低重心潜伏顶升机器人 (1180 x 740 x 280 mm)
 *    - 配备：双向激光雷达视窗、旋转顶升托盘、SEMI 300mm FOUP 晶圆载具、环绕呼吸灯条、尾部 HMI
 *
 * 局部坐标系规范：原点在底盘地面投影中心，+X 为行驶前方，+Y 为垂直向上，-Z 为车辆左侧。
 */
import * as THREE from 'three';
import {
  Assembly,
  PALETTE,
  TwinKit,
  addMesh,
  brushedSteel,
  cobotShell,
  emissive,
  glossPlastic,
  mergePainted,
  powderCoat,
  rubber,
  satinDark,
  smokedGlass
} from './kit';

export type AmrDetail = 'full' | 'mid' | 'far';
export type AmrModelType = 'collaborative' | 'lifter';

/** 协作复合移动机器人几何常量 */
export const AMR = {
  length: 1.25,
  width: 0.59,
  deck: 0.72,
  armRoot: { x: 0.3, z: -0.12 },
  j1Height: 0.13,
  j2Height: 0.2,
  j2Lateral: 0.09,
  L1: 0.64,
  L2: 0.59,
  L3: 0.47,
  lateralOffset: 0.07,
  tower: { x: -0.32, z: 0.04, w: 0.5, d: 0.34, h: 1.2, bayDepth: 0.24 },
  slotCount: 8,
  slotLevels: 4
} as const;

/** 潜伏顶升机器人几何常量 */
export const LIFTER = {
  length: 1.18,
  width: 0.74,
  height: 0.28,
  deck: 0.28,
  plateRadius: 0.26,
  liftStroke: 0.065
} as const;

/** 储位在料架局部坐标中的位置（料架开口朝 +X）。level 0 在最下层。 */
export function slotLocal(index: number) {
  const level = Math.floor(index / 2) % AMR.slotLevels;
  const side = index % 2;
  const shelfPitch = (AMR.tower.h - 0.12) / AMR.slotLevels;
  const shelfTop = 0.06 + level * shelfPitch + 0.014;
  return {
    x: AMR.tower.w / 2 - AMR.tower.bayDepth / 2,
    y: shelfTop,
    z: side === 0 ? -0.058 : 0.058
  };
}

export interface AmrRig {
  modelType: AmrModelType;
  detail: AmrDetail;
  group: any;
  chassis?: any;
  driveWheels?: { left: any; right: any };
  castorKnuckles?: any[];
  castorWheels?: any[];
  // 协作机器人专用：
  joints: { j1: any; j2: any; j3: any; j4: any; j5: any } | null;
  fingers: [any, any] | null;
  tower: any | null;
  slotMagazines: any[];
  heldMagazine: any | null;
  towerLamps: any[] | null;
  // 顶升机器人专用：
  lifterPlate?: any | null;
  foupPayload?: any | null;
  // 通用构件：
  wheels: any[];
  statusLeds: any[];
  marker: any | null;
  hmi: { update: (lines: string[]) => void } | null;
}

/* ================================================================== 1. 协作机器人专有构件 */

function magazineGeometry(kit: TwinKit) {
  return kit.geo('mgz', () => {
    const s = 0.82;
    const body = kit.roundedBox(0.285 * s, 0.148 * s, 0.107 * s, 0.006 * s, 2);
    const parts: Parameters<typeof mergePainted>[0] = [
      { geometry: body, color: PALETTE.magazineGrey, position: [0, 0.074 * s, 0] }
    ];
    const groove = kit.box(0.004 * s, 0.128 * s, 0.002 * s);
    for (let i = 0; i < 9; i += 1) {
      const x = (-0.11 + i * 0.0275) * s;
      parts.push({ geometry: groove, color: 0x2b2b2f, position: [x, 0.074 * s, 0.0545 * s] });
      parts.push({ geometry: groove, color: 0x2b2b2f, position: [x, 0.074 * s, -0.0545 * s] });
    }
    return kit.own(mergePainted(parts));
  });
}

function magazineMaterial(kit: TwinKit) {
  return kit.mat('mgz-mat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.05 }));
}

function ledMaterial(kit: TwinKit, color: number) {
  return emissive(kit, color, 1.5);
}

export function statusLedMaterials(kit: TwinKit) {
  return {
    cyan: ledMaterial(kit, PALETTE.ledCyan),
    blue: ledMaterial(kit, 0x3b82f6),
    amber: ledMaterial(kit, 0xf59e0b),
    red: ledMaterial(kit, 0xef4444),
    violet: ledMaterial(kit, 0x8b5cf6),
    green: ledMaterial(kit, 0x10b981),
    grey: ledMaterial(kit, 0x64748b)
  };
}

export function lampOffMaterial(kit: TwinKit, color: number) {
  return kit.mat(`lamp-off:${color}`, () => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.6,
    metalness: 0.1,
    opacity: 0.35,
    transparent: true
  }));
}

function createJoint(kit: TwinKit, radius: number, length: number, name: string, detail: AmrDetail) {
  const group = new THREE.Group();
  group.name = name;
  const shell = cobotShell(kit);
  const alu = brushedSteel(kit, 0x9fa4ab);
  const dark = satinDark(kit, PALETTE.jointCap);
  addMesh(group, kit.cylinder(radius, radius, length, detail === 'full' ? 36 : 16), shell, {
    rotation: [Math.PI / 2, 0, 0]
  });
  if (detail === 'full') {
    [-1, 1].forEach(side => {
      addMesh(group, kit.cylinder(radius * 0.72, radius * 0.72, 0.006, 24), dark, {
        position: [0, 0, (side * length) / 2 + side * 0.002],
        rotation: [Math.PI / 2, 0, 0],
        castShadow: false
      });
      addMesh(group, kit.cylinder(radius * 0.3, radius * 0.3, 0.01, 16), alu, {
        position: [0, 0, (side * length) / 2 + side * 0.003],
        rotation: [Math.PI / 2, 0, 0],
        castShadow: false
      });
    });
  }
  return group;
}

function createLink(kit: TwinKit, radius: number, length: number, name: string) {
  const group = new THREE.Group();
  group.name = name;
  const shell = cobotShell(kit);
  addMesh(group, kit.cylinder(radius, radius, length, 32), shell, {
    position: [0, length / 2, 0]
  });
  return group;
}

function createGripper(kit: TwinKit, detail: AmrDetail) {
  const group = new THREE.Group();
  group.name = 'gripper';
  const alu = brushedSteel(kit, 0xa5abb3);
  const dark = satinDark(kit, 0x22242a);
  const fingers: any[] = [];

  const mkFinger = (side: -1 | 1) => {
    const finger = new THREE.Group();
    finger.name = side === -1 ? 'finger-left' : 'finger-right';
    finger.position.x = side * 0.078;
    group.add(finger);
    fingers.push(finger);
    addMesh(finger, kit.box(0.014, 0.12, 0.038), alu, { position: [0, -0.06, 0] });
    addMesh(finger, kit.box(0.008, 0.11, 0.034), rubber(kit, 0x1b1d21), {
      position: [-side * 0.008, -0.065, 0],
      castShadow: false
    });
    addMesh(finger, kit.box(0.016, 0.012, 0.034), alu, { position: [-side * 0.008, -0.118, 0] });
  };

  if (detail === 'mid') {
    addMesh(group, kit.cylinder(0.045, 0.045, 0.02, 16), alu, { position: [0, -0.01, 0] });
    addMesh(group, kit.box(0.18, 0.07, 0.12), dark, { position: [0, -0.055, 0] });
    mkFinger(-1);
    mkFinger(1);
    return { group, fingers: fingers as [any, any] };
  }

  addMesh(group, kit.cylinder(0.045, 0.045, 0.012, 32), alu, { position: [0, -0.006, 0] });
  addMesh(group, kit.box(0.16, 0.012, 0.11), alu, { position: [0, -0.018, 0] });
  addMesh(group, kit.roundedBox(0.19, 0.075, 0.12, 0.006, 2), dark, { position: [0, -0.062, 0] });
  addMesh(group, kit.cylinder(0.016, 0.016, 0.012, 24), smokedGlass(kit, 0x1b1e24, 0.95), {
    position: [0.06, -0.062, 0.066],
    rotation: [Math.PI / 2, 0, 0],
    castShadow: false
  });
  addMesh(group, kit.box(0.05, 0.02, 0.004), emissive(kit, 0xef4444, 0.6), {
    position: [-0.04, -0.062, 0.062],
    castShadow: false
  });
  addMesh(group, kit.roundedBox(0.13, 0.05, 0.08, 0.005, 2), alu, { position: [0, -0.125, 0] });
  [-1, 1].forEach(side => {
    addMesh(group, kit.box(0.16, 0.012, 0.03), alu, { position: [0, -0.155, side * 0.03], castShadow: false });
  });
  mkFinger(-1);
  mkFinger(1);
  return { group, fingers: fingers as [any, any] };
}

interface ArmBuild {
  root: any;
  joints: { j1: any; j2: any; j3: any; j4: any; j5: any };
  fingers: [any, any];
  heldMagazine: any;
}

function createArm(kit: TwinKit, detail: AmrDetail): ArmBuild {
  const root = new THREE.Group();
  root.name = 'cobot-collaborativearm';
  const shell = cobotShell(kit);
  const full = detail === 'full';

  addMesh(root, kit.cylinder(0.09, 0.1, 0.02, 40), brushedSteel(kit, 0xb4b8be), { position: [0, 0.01, 0] });
  addMesh(root, kit.cylinder(0.082, 0.088, 0.1, 40), shell, { position: [0, 0.07, 0] });
  if (full) {
    addMesh(root, kit.cylinder(0.084, 0.084, 0.01, 40), satinDark(kit, PALETTE.jointCap), { position: [0, 0.125, 0], castShadow: false });
  }

  const j1 = new THREE.Group();
  j1.name = 'j1';
  j1.position.set(0, AMR.j1Height, 0);
  root.add(j1);
  addMesh(j1, kit.cylinder(0.072, 0.078, 0.13, 40), shell, { position: [0, 0.065, 0] });
  const shoulder = createJoint(kit, 0.07, 0.16, 'shoulder-joint', detail);
  shoulder.position.set(0, 0.2, 0);
  j1.add(shoulder);

  const j2 = new THREE.Group();
  j2.name = 'j2';
  j2.position.set(0, AMR.j2Height, AMR.j2Lateral);
  j1.add(j2);
  const upper = createLink(kit, 0.055, 0.6, 'upper-arm');
  upper.position.set(0, 0.04, 0);
  j2.add(upper);
  const elbow = createJoint(kit, 0.06, 0.15, 'elbow-joint', detail);
  elbow.position.set(0, 0.64, -0.03);
  j2.add(elbow);

  const j3 = new THREE.Group();
  j3.name = 'j3';
  j3.position.set(0, AMR.L1, -0.11);
  j2.add(j3);
  const fore = createLink(kit, 0.048, 0.55, 'forearm');
  fore.position.set(0, 0.04, 0);
  j3.add(fore);
  const wrist1 = createJoint(kit, 0.05, 0.12, 'wrist1-joint', detail);
  wrist1.position.set(0, 0.59, 0.02);
  j3.add(wrist1);

  const j4 = new THREE.Group();
  j4.name = 'j4';
  j4.position.set(0, AMR.L2, 0.09);
  j3.add(j4);
  addMesh(j4, kit.cylinder(0.042, 0.042, 0.1, 32), shell, { position: [0, 0.05, 0] });
  const wrist2 = createJoint(kit, 0.046, 0.11, 'wrist2-joint', detail);
  wrist2.position.set(0, 0.11, 0);
  wrist2.rotation.y = Math.PI / 2;
  j4.add(wrist2);

  const j5 = new THREE.Group();
  j5.name = 'j5';
  j5.position.set(0, 0.17, 0);
  j4.add(j5);
  addMesh(j5, kit.cylinder(0.04, 0.042, 0.06, 32), shell, { position: [0, 0.03, 0] });

  const grip = createGripper(kit, detail);
  grip.group.position.set(0, 0.07, 0);
  grip.group.rotation.x = Math.PI;
  j5.add(grip.group);

  const held = new THREE.Mesh(magazineGeometry(kit), magazineMaterial(kit));
  held.name = 'held-magazine';
  held.rotation.z = Math.PI / 2;
  held.position.set(0.0605, -0.2, 0);
  held.castShadow = true;
  held.visible = false;
  grip.group.add(held);

  return { root, joints: { j1, j2, j3, j4, j5 }, fingers: grip.fingers, heldMagazine: held };
}

function staticCollaborativeBodyParts(kit: TwinKit, detail: 'full' | 'mid') {
  const key = `amr-static:${detail}`;
  return kit.geo(key, () => {
    const asm = new Assembly();
    const L = AMR.length;
    const W = AMR.width;
    const deck = AMR.deck;
    const white = powderCoat(kit, PALETTE.amrWhite, 0.46);
    const towerPaint = powderCoat(kit, PALETTE.rackCream, 0.5);
    const anthracite = satinDark(kit, PALETTE.anthracite);
    const black = satinDark(kit, PALETTE.bumperBlack);
    const dark = satinDark(kit, 0x2a2c31);
    const steel = brushedSteel(kit, 0xb7bcc3);
    const rubberMat = rubber(kit, 0x1d1f23);

    // 底盘裙边、安全触边、车身、台面
    asm.add(kit.roundedBox(L - 0.01, 0.16, W - 0.01, 0.03), black, { position: [0, 0.13, 0] });
    asm.add(kit.roundedBox(L + 0.01, 0.035, W + 0.01, 0.015), rubberMat, { position: [0, 0.075, 0] });
    asm.add(kit.roundedBox(L - 0.05, 0.42, W - 0.03, 0.04, 4), anthracite, { position: [0, 0.43, 0] });
    asm.add(kit.roundedBox(L, 0.09, W, 0.025, 3), white, { position: [0, deck - 0.045, 0] });

    if (detail === 'full') {
      [1, -1].forEach(side => {
        const z = side * (W / 2 - 0.013);
        const seam = (len: number, y: number, x = 0, horizontal = true) => {
          asm.add(horizontal ? kit.box(len, 0.004, 0.002) : kit.box(0.004, len, 0.002), dark, { position: [x, y, z] });
        };
        seam(L - 0.12, 0.5);
        seam(0.7, 0.62, 0.12);
        seam(0.7, 0.27, 0.12);
        seam(0.35, 0.445, -0.23, false);
        seam(0.35, 0.445, 0.47, false);
        [0.36, 0.3].forEach(y => {
          asm.add(kit.box(0.32, 0.012, 0.006), black, { position: [-0.25, y, side * (W / 2 - 0.012)] });
        });
        asm.add(kit.cylinder(0.13, 0.13, 0.012, 48), anthracite, {
          position: [0.05, 0.16, side * (W / 2 + 0.004)],
          rotation: [Math.PI / 2, 0, 0]
        });
      });
      asm.add(kit.cylinder(0.048, 0.048, 0.042, 32), satinDark(kit, 0x1a1c20), { position: [L / 2 - 0.06, 0.19, -W / 2 + 0.06] });
      asm.add(kit.cylinder(0.048, 0.048, 0.042, 32), satinDark(kit, 0x1a1c20), { position: [-L / 2 + 0.06, 0.19, W / 2 - 0.06] });
    }

    // 旋转料架静态框架
    const T = AMR.tower;
    const base = { x: T.x, y: deck, z: T.z };
    const spineW = T.w - T.bayDepth;
    asm.add(kit.cylinder(0.14, 0.14, 0.018, 36), steel, { position: [base.x, base.y + 0.009, base.z] });
    asm.add(kit.box(T.w, 0.02, T.d), towerPaint, { position: [base.x, base.y + 0.028, base.z] });
    asm.add(kit.box(spineW, T.h, T.d), towerPaint, { position: [base.x - T.w / 2 + spineW / 2, base.y + T.h / 2 + 0.038, base.z] });
    asm.add(kit.box(T.w, 0.022, T.d), towerPaint, { position: [base.x, base.y + T.h + 0.027, base.z] });
    [-1, 1].forEach(side => {
      asm.add(kit.box(T.bayDepth, T.h, 0.014), towerPaint, {
        position: [base.x + spineW / 2, base.y + T.h / 2 + 0.038, base.z + side * (T.d / 2 - 0.007)]
      });
    });

    const shelfRear = base.x - T.w / 2 + spineW;
    const shelfFront = base.x + T.w / 2 - 0.016;
    const shelfLen = Math.max(0.08, shelfFront - shelfRear);
    const shelfX = (shelfRear + shelfFront) / 2;
    const shelfDepth = T.d - 0.1;
    const pitch = (T.h - 0.12) / AMR.slotLevels;
    for (let i = 0; i < AMR.slotLevels; i += 1) {
      const y = base.y + 0.06 + i * pitch;
      asm.add(kit.box(shelfLen, 0.01, shelfDepth), steel, { position: [shelfX, y + 0.01, base.z] });
      if (detail === 'full') {
        [-1, 1].forEach(side => {
          asm.add(kit.box(shelfLen - 0.02, 0.012, 0.006), dark, {
            position: [shelfX, y + 0.02, base.z + side * (shelfDepth / 2 - 0.01)]
          });
        });
      }
    }
    asm.add(kit.cylinder(0.008, 0.008, 0.02, 12), steel, { position: [base.x - T.w / 2 + spineW / 2, base.y + T.h + 0.01, base.z] });
    return asm.build(kit);
  }) as Array<{ geometry: any; material: any }>;
}

/* ================================================================== 2. 顶升机器人专有构件 */

function foupGeometry(kit: TwinKit) {
  return kit.geo('foup-300mm', () => {
    const asm = new Assembly();
    const darkHousing = satinDark(kit, 0x1b202a);
    const clearGlass = smokedGlass(kit, 0x0f2027, 0.85);
    const orangeSeal = emissive(kit, 0xf97316, 0.45);
    const steelMat = brushedSteel(kit, 0x9ca3af);

    // 晶圆盒主体 (SEMI E47.1 300mm FOUP)
    asm.add(kit.roundedBox(0.36, 0.32, 0.36, 0.02, 3), darkHousing, { position: [0, 0.16, 0] });
    // 前面密封晶圆门
    asm.add(kit.box(0.012, 0.24, 0.28), clearGlass, { position: [0.181, 0.16, 0] });
    asm.add(kit.box(0.004, 0.25, 0.29), orangeSeal, { position: [0.177, 0.16, 0] });
    // 顶部机械手接口法兰 (Robotic Handling Flange)
    asm.add(kit.box(0.12, 0.016, 0.12), steelMat, { position: [0, 0.328, 0] });
    asm.add(kit.cylinder(0.022, 0.022, 0.03, 16), steelMat, { position: [0, 0.345, 0] });
    // 底部运动学耦合槽与把手
    [-0.12, 0.12].forEach(x => {
      [-0.12, 0.12].forEach(z => {
        asm.add(kit.cylinder(0.014, 0.014, 0.014, 12), steelMat, { position: [x, 0.007, z] });
      });
    });
    return asm.build(kit);
  }) as Array<{ geometry: any; material: any }>;
}

function lifterPlateGeometry(kit: TwinKit) {
  return kit.geo('lifter-plate', () => {
    const asm = new Assembly();
    const R = LIFTER.plateRadius;
    const steel = brushedSteel(kit, 0x8a929e);
    const rub = rubber(kit, 0x22252a);

    // 顶升旋转托盘
    asm.add(kit.cylinder(R, R, 0.032, 36), steel, { position: [0, 0.016, 0] });
    // 4 点防滑橡胶高摩擦衬垫
    for (let i = 0; i < 4; i += 1) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const px = Math.cos(angle) * (R * 0.65);
      const pz = Math.sin(angle) * (R * 0.65);
      asm.add(kit.box(0.065, 0.005, 0.065), rub, { position: [px, 0.034, pz] });
    }
    return asm.build(kit);
  }) as Array<{ geometry: any; material: any }>;
}

function staticLifterBodyParts(kit: TwinKit, detail: 'full' | 'mid') {
  const key = `lifter-static:${detail}`;
  return kit.geo(key, () => {
    const asm = new Assembly();
    const L = LIFTER.length;
    const W = LIFTER.width;
    const H = LIFTER.height;
    const shell = cobotShell(kit);
    const black = satinDark(kit, 0x141820);
    const dark = satinDark(kit, 0x222732);
    const glass = smokedGlass(kit, 0x111622, 0.9);

    // 1. 底盘黑曜石裙边与防撞橡胶缓冲带
    asm.add(kit.roundedBox(L - 0.02, 0.11, W - 0.02, 0.03, 3), black, { position: [0, 0.065, 0] });
    asm.add(kit.roundedBox(L + 0.008, 0.03, W + 0.008, 0.015), satinDark(kit, 0x1a1a1f), { position: [0, 0.045, 0] });

    // 2. 瓷白低矮流线型上壳
    asm.add(kit.roundedBox(L - 0.04, H - 0.11, W - 0.04, 0.035, 4), shell, { position: [0, 0.11 + (H - 0.11) / 2, 0] });

    // 3. 对角对置安全激光雷达 (Front-Right & Rear-Left LiDAR SICK)
    const lidarCut = (x: number, z: number) => {
      asm.add(kit.cylinder(0.06, 0.06, 0.065, 24), glass, { position: [x, 0.12, z] });
      asm.add(kit.cylinder(0.045, 0.045, 0.07, 16), dark, { position: [x, 0.12, z] });
    };
    lidarCut(L / 2 - 0.08, -(W / 2 - 0.08));
    lidarCut(-(L / 2 - 0.08), W / 2 - 0.08);

    // 4. 顶升沉槽导轨圈 (中央旋转升降槽)
    asm.add(kit.cylinder(LIFTER.plateRadius + 0.02, LIFTER.plateRadius + 0.02, 0.015, 36), dark, { position: [0, H - 0.005, 0] });

    return asm.build(kit);
  }) as Array<{ geometry: any; material: any }>;
}

/* ================================================================== 3. 模型构建工厂 */

/** 构建协作机器人 (AMR 复合移动机器人) */
export function buildCollaborativeAmr(kit: TwinKit, detail: AmrDetail): AmrRig {
  const group = new THREE.Group();
  group.name = `amr-collab-${detail}`;
  const rig: AmrRig = {
    modelType: 'collaborative',
    detail,
    group,
    joints: null,
    fingers: null,
    tower: null,
    slotMagazines: [],
    heldMagazine: null,
    wheels: [],
    statusLeds: [],
    towerLamps: null,
    marker: null,
    hmi: null
  };
  const L = AMR.length;
  const W = AMR.width;

  if (detail === 'far') {
    const geometry = kit.geo('amr-far', () => {
      const parts: Parameters<typeof mergePainted>[0] = [
        { geometry: kit.box(L, 0.42, W), color: PALETTE.anthracite, position: [0, 0.28, 0] },
        { geometry: kit.box(L, 0.08, W), color: PALETTE.amrWhite, position: [0, AMR.deck - 0.04, 0] },
        { geometry: kit.box(AMR.tower.w, AMR.tower.h, AMR.tower.d), color: PALETTE.rackCream, position: [AMR.tower.x, AMR.deck + AMR.tower.h / 2, AMR.tower.z] },
        { geometry: kit.box(0.16, AMR.tower.h - 0.2, 0.22), color: 0x3a3c40, position: [AMR.tower.x + 0.12, AMR.deck + AMR.tower.h / 2, AMR.tower.z] },
        { geometry: kit.cylinder(0.055, 0.055, 0.62, 10), color: PALETTE.armWhite, position: [0.34, AMR.deck + 0.36, -0.08], rotation: [0, 0, 0.7] },
        { geometry: kit.cylinder(0.045, 0.045, 0.5, 10), color: 0xd5d8dc, position: [0.62, AMR.deck + 0.42, -0.08], rotation: [0, 0, -0.8] },
        { geometry: kit.cylinder(0.07, 0.07, 0.05, 12), color: 0x314155, position: [L / 2 - 0.12, AMR.deck + 0.04, 0] }
      ];
      return kit.own(mergePainted(parts));
    });
    const material = kit.mat('amr-far-mat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 }));
    const body = new THREE.Mesh(geometry, material);
    group.add(body);
    const lamp = new THREE.Mesh(kit.box(0.04, 0.06, 0.28), statusLedMaterials(kit).green);
    lamp.position.set(L / 2 + 0.01, 0.32, 0);
    group.add(lamp);
    rig.statusLeds.push(lamp);
    return rig;
  }

  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  group.add(chassis);
  rig.chassis = chassis;

  for (const part of staticCollaborativeBodyParts(kit, detail)) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    chassis.add(mesh);
  }

  const tyre = rubber(kit);
  const hubMat = brushedSteel(kit, 0x8b9096);
  const driveWheels: { left: any; right: any } = { left: null, right: null };
  const castorKnuckles: any[] = [];
  const castorWheels: any[] = [];

  [-1, 1].forEach(side => {
    const driveKnuckle = new THREE.Group();
    driveKnuckle.position.set(0.05, 0.105, side * (W / 2 - 0.04));
    group.add(driveKnuckle);

    const wheel = addMesh(driveKnuckle, kit.cylinder(0.105, 0.105, 0.06, detail === 'full' ? 40 : 16), tyre, {
      position: [0, 0, 0],
      rotation: [Math.PI / 2, 0, 0]
    });
    rig.wheels.push(wheel);
    if (side === -1) {
      driveWheels.left = wheel;
    } else {
      driveWheels.right = wheel;
    }

    if (detail === 'full') {
      addMesh(wheel, kit.cylinder(0.06, 0.06, 0.064, 32), hubMat, { castShadow: false });
      [-0.5, 0.5].forEach(x => {
        const knuckle = new THREE.Group();
        knuckle.position.set(x, 0.05, side * 0.2);
        knuckle.userData.armX = x;
        group.add(knuckle);
        castorKnuckles.push(knuckle);

        const castor = addMesh(knuckle, kit.cylinder(0.05, 0.05, 0.035, 24), tyre, {
          position: [0, 0, 0],
          rotation: [Math.PI / 2, 0, 0]
        });
        castorWheels.push(castor);
        rig.wheels.push(castor);
      });
    }
  });

  rig.driveWheels = driveWheels;
  rig.castorKnuckles = castorKnuckles;
  rig.castorWheels = castorWheels;

  const leds = statusLedMaterials(kit);
  const ledSpots: Array<[number, number, number, number, number]> =
    detail === 'full'
      ? [
          [L / 2 - 0.03, 0.14, W / 2 + 0.002, 0.05, 0.006],
          [L / 2 - 0.03, 0.14, -W / 2 - 0.002, 0.05, 0.006],
          [-L / 2 + 0.03, 0.14, W / 2 + 0.002, 0.05, 0.006],
          [-L / 2 + 0.03, 0.14, -W / 2 - 0.002, 0.05, 0.006]
        ]
      : [];
  ledSpots.forEach(([x, y, z, sx, sz]) => {
    const mesh = addMesh(chassis, kit.box(sx, 0.08, sz), leds.cyan, { position: [x, y, z], castShadow: false });
    rig.statusLeds.push(mesh);
  });
  const frontBar = addMesh(chassis, kit.box(0.006, 0.014, 0.42), leds.cyan, {
    position: [L / 2 + 0.002, 0.1, 0],
    castShadow: false
  });
  rig.statusLeds.push(frontBar);

  const tower = new THREE.Group();
  tower.name = 'tower';
  tower.position.set(AMR.tower.x, AMR.deck, AMR.tower.z);
  chassis.add(tower);
  rig.tower = tower;

  const magGeo = magazineGeometry(kit);
  const magMat = magazineMaterial(kit);
  for (let i = 0; i < AMR.slotCount; i += 1) {
    const p = slotLocal(i);
    const mag = new THREE.Mesh(magGeo, magMat);
    mag.name = `slot-${i}`;
    mag.position.set(p.x, p.y, p.z);
    mag.castShadow = true;
    mag.receiveShadow = true;
    mag.visible = false;
    tower.add(mag);
    rig.slotMagazines.push(mag);
  }

  const lampY = AMR.tower.h + 0.03;
  const lampX = -AMR.tower.w / 2 + (AMR.tower.w - AMR.tower.bayDepth) / 2;
  const colors = [PALETTE.signalGreen, PALETTE.signalYellow, PALETTE.signalRed];
  rig.towerLamps = colors.map((color, index) => {
    const lamp = new THREE.Mesh(kit.cylinder(0.026, 0.026, 0.05, 20), lampOffMaterial(kit, color));
    lamp.position.set(lampX, lampY + 0.027 + index * 0.052, 0);
    lamp.userData.color = color;
    tower.add(lamp);
    return lamp;
  });

  const arm = createArm(kit, detail);
  arm.root.position.set(AMR.armRoot.x, AMR.deck, AMR.armRoot.z);
  chassis.add(arm.root);
  rig.joints = arm.joints;
  rig.fingers = arm.fingers;
  rig.heldMagazine = arm.heldMagazine;

  if (detail === 'full') {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 224;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshStandardMaterial({
      map: texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texture,
      emissiveIntensity: 0.6,
      roughness: 0.15,
      toneMapped: false
    });
    const bezel = addMesh(tower, kit.roundedBox(0.2, 0.14, 0.02, 0.006, 2), satinDark(kit, 0x1f2125), {
      position: [AMR.tower.w / 2 - 0.05, AMR.tower.h * 0.66, -(AMR.tower.d / 2 + 0.008)],
      rotation: [0, Math.PI, 0]
    });
    const panel = new THREE.Mesh(kit.box(0.18, 0.12, 0.002), screenMat);
    panel.position.set(0, 0, 0.011);
    bezel.add(panel);
    let lastKey = '';
    rig.hmi = {
      update(lines: string[]) {
        const key = lines.join('|');
        if (!ctx || key === lastKey) return;
        lastKey = key;
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(0, 0, canvas.width, 34);
        ctx.fillStyle = '#04201d';
        ctx.font = 'bold 22px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(lines[0] ?? '', 12, 18);
        ctx.fillStyle = '#e5eef5';
        ctx.font = '600 24px sans-serif';
        lines.slice(1, 4).forEach((line, i) => ctx.fillText(line, 12, 66 + i * 44));
        texture.needsUpdate = true;
      }
    };
    kit.own(texture);
    kit.own(screenMat);
  }

  return rig;
}

/** 构建潜伏顶升机器人 (Cleanroom Latent Lifter AMR) */
export function buildLifterAmr(kit: TwinKit, detail: AmrDetail): AmrRig {
  const group = new THREE.Group();
  group.name = `amr-lifter-${detail}`;
  const rig: AmrRig = {
    modelType: 'lifter',
    detail,
    group,
    joints: null,
    fingers: null,
    tower: null,
    slotMagazines: [],
    heldMagazine: null,
    wheels: [],
    statusLeds: [],
    towerLamps: null,
    marker: null,
    hmi: null
  };
  const L = LIFTER.length;
  const W = LIFTER.width;
  const H = LIFTER.height;

  if (detail === 'far') {
    const geometry = kit.geo('lifter-far', () => {
      const parts: Parameters<typeof mergePainted>[0] = [
        { geometry: kit.box(L, 0.11, W), color: PALETTE.anthracite, position: [0, 0.055, 0] },
        { geometry: kit.box(L - 0.04, 0.17, W - 0.04), color: PALETTE.amrWhite, position: [0, 0.195, 0] },
        { geometry: kit.cylinder(0.26, 0.26, 0.03, 16), color: 0x475569, position: [0, 0.29, 0] }
      ];
      return kit.own(mergePainted(parts));
    });
    const material = kit.mat('lifter-far-mat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 }));
    const body = new THREE.Mesh(geometry, material);
    group.add(body);
    const lamp = new THREE.Mesh(kit.box(0.04, 0.04, 0.32), statusLedMaterials(kit).green);
    lamp.position.set(L / 2 + 0.01, 0.2, 0);
    group.add(lamp);
    rig.statusLeds.push(lamp);
    return rig;
  }

  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  group.add(chassis);
  rig.chassis = chassis;

  for (const part of staticLifterBodyParts(kit, detail)) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    chassis.add(mesh);
  }

  // 顶升旋转托盘组
  const lifterPlateGroup = new THREE.Group();
  lifterPlateGroup.name = 'lifter-plate';
  lifterPlateGroup.position.set(0, H - 0.015, 0);
  for (const part of lifterPlateGeometry(kit)) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    lifterPlateGroup.add(mesh);
  }
  chassis.add(lifterPlateGroup);
  rig.lifterPlate = lifterPlateGroup;

  // SEMI 300mm FOUP 载具（顶升负载，根据 holdingPayload 显隐）
  const foupParts = foupGeometry(kit);
  const foupGroup = new THREE.Group();
  foupGroup.name = 'foup-payload';
  foupGroup.position.set(0, H + 0.018, 0);
  for (const part of foupParts) {
    const pMesh = new THREE.Mesh(part.geometry, part.material);
    pMesh.castShadow = true;
    pMesh.receiveShadow = true;
    foupGroup.add(pMesh);
  }
  foupGroup.visible = false;
  chassis.add(foupGroup);
  rig.foupPayload = foupGroup;

  // 驱动轮与 4 角辅助脚轮
  const tyre = rubber(kit);
  const hubMat = brushedSteel(kit, 0x8b9096);
  const driveWheels: { left: any; right: any } = { left: null, right: null };

  [-1, 1].forEach(side => {
    const driveKnuckle = new THREE.Group();
    driveKnuckle.position.set(0, 0.09, side * (W / 2 - 0.038));
    group.add(driveKnuckle);

    const wheel = addMesh(driveKnuckle, kit.cylinder(0.09, 0.09, 0.055, detail === 'full' ? 36 : 16), tyre, {
      position: [0, 0, 0],
      rotation: [Math.PI / 2, 0, 0]
    });
    rig.wheels.push(wheel);
    if (side === -1) {
      driveWheels.left = wheel;
    } else {
      driveWheels.right = wheel;
    }

    if (detail === 'full') {
      addMesh(wheel, kit.cylinder(0.055, 0.055, 0.058, 24), hubMat, { castShadow: false });
      [-0.45, 0.45].forEach(x => {
        const castor = new THREE.Group();
        castor.position.set(x, 0.045, side * 0.25);
        group.add(castor);
        const cWheel = addMesh(castor, kit.cylinder(0.042, 0.042, 0.03, 16), tyre, {
          position: [0, 0, 0],
          rotation: [Math.PI / 2, 0, 0]
        });
        rig.wheels.push(cWheel);
      });
    }
  });

  rig.driveWheels = driveWheels;

  // 状态 LED：低矮前贯穿呼吸灯带 + 4 角示宽灯
  const leds = statusLedMaterials(kit);
  const frontBar = addMesh(chassis, kit.box(0.006, 0.016, 0.46), leds.cyan, {
    position: [L / 2 + 0.002, 0.16, 0],
    castShadow: false
  });
  rig.statusLeds.push(frontBar);

  if (detail === 'full') {
    const cornerSpots: Array<[number, number, number, number, number]> = [
      [L / 2 - 0.02, 0.16, W / 2 + 0.002, 0.04, 0.006],
      [L / 2 - 0.02, 0.16, -W / 2 - 0.002, 0.04, 0.006],
      [-L / 2 + 0.02, 0.16, W / 2 + 0.002, 0.04, 0.006],
      [-L / 2 + 0.02, 0.16, -W / 2 - 0.002, 0.04, 0.006]
    ];
    cornerSpots.forEach(([x, y, z, sx, sz]) => {
      const mesh = addMesh(chassis, kit.box(sx, 0.06, sz), leds.cyan, { position: [x, y, z], castShadow: false });
      rig.statusLeds.push(mesh);
    });

    // 尾部微型车况状态屏
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshStandardMaterial({
      map: texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texture,
      emissiveIntensity: 0.7,
      roughness: 0.15,
      toneMapped: false
    });
    const bezel = addMesh(chassis, kit.roundedBox(0.2, 0.07, 0.01, 0.005, 2), satinDark(kit, 0x111317), {
      position: [-(L / 2 + 0.002), 0.21, 0],
      rotation: [0, Math.PI, 0]
    });
    const panel = new THREE.Mesh(kit.box(0.18, 0.054, 0.002), screenMat);
    panel.position.set(0, 0, 0.006);
    bezel.add(panel);

    let lastKey = '';
    rig.hmi = {
      update(lines: string[]) {
        const key = lines.join('|');
        if (!ctx || key === lastKey) return;
        lastKey = key;
        ctx.fillStyle = '#0a0e17';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#00d2ff';
        ctx.fillRect(0, 0, canvas.width, 24);
        ctx.fillStyle = '#041824';
        ctx.font = 'bold 16px monospace';
        ctx.textBaseline = 'middle';
        ctx.fillText(lines[0] ?? '', 8, 12);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 18px sans-serif';
        lines.slice(1, 3).forEach((line, i) => ctx.fillText(line, 8, 54 + i * 36));
        texture.needsUpdate = true;
      }
    };
    kit.own(texture);
    kit.own(screenMat);
  }

  return rig;
}

/** 统一调度入口：根据机型构建协作机器人或顶升机器人 */
export function buildAmr(kit: TwinKit, detail: AmrDetail, modelType: AmrModelType = 'collaborative'): AmrRig {
  if (modelType === 'lifter') {
    return buildLifterAmr(kit, detail);
  }
  return buildCollaborativeAmr(kit, detail);
}

/** 远景状态圆点（共用纹理材质，不分配额外内存） */
export function markerMaterialFor(kit: TwinKit, color: number) {
  const texture = kit.geo('marker-tex', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.arc(32, 32, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(8,12,18,0.85)';
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
  return kit.mat(`marker:${color}`, () => new THREE.SpriteMaterial({
    map: texture,
    color,
    sizeAttenuation: false,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false
  }));
}

export function createMarker(kit: TwinKit, color: number) {
  const sprite = new THREE.Sprite(markerMaterialFor(kit, color));
  sprite.scale.set(0.02, 0.02, 1);
  sprite.renderOrder = 30;
  sprite.raycast = () => {};
  return sprite;
}
