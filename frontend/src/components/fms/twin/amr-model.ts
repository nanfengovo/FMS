/**
 * WB 上下料协作 AMR（工业 / AMR AMR + CollaborativeArm）的程序化模型。
 *
 * 尺寸取自方案 PDF p16-p23：车体 1250 x 600 x 720 mm（至台面），旋转料架 504 x 336 x 约 1200 mm，
 * 车载 8 个储位（4 层 x 2 位），CollaborativeArm 协作臂（臂展 1300 mm），末端电爪带视觉与扫码。
 *
 * 局部坐标：原点在车体地面中心，+X 为行驶方向，+Y 向上，-Z 为车辆左侧。
 * 料架开口朝 +X（朝向机械臂），因此取放时机械臂只需在一个平面内伸缩。
 *
 * 三档精度共用同一套关节层级，所以同一个动作控制器可以驱动任意一档：
 *  - full：近景，完整细节，静态零件按材质合并后绘制
 *  - mid ：中景，单网格车体 + 简化机械臂
 *  - far ：远景，单网格剪影 + 状态标记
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

/** 车体与机械臂几何常量，动作解算也用它们。 */
export const AMR = {
  length: 1.25,
  width: 0.59,
  deck: 0.72,
  armRoot: { x: 0.3, z: -0.12 },
  /** j1 轴在台面上的高度，以及 j2（肩关节）相对 j1 的偏置 */
  j1Height: 0.13,
  j2Height: 0.2,
  j2Lateral: 0.09,
  /** 大臂 j2->j3、小臂 j3->j4、手腕与末端 j4->指尖 */
  L1: 0.64,
  L2: 0.59,
  L3: 0.47,
  /** 肩关节枢轴到末端平面的横向偏置：0.09 - 0.11 + 0.09 */
  lateralOffset: 0.07,
  tower: { x: -0.32, z: 0.04, w: 0.5, d: 0.34, h: 1.2, bayDepth: 0.24 },
  slotCount: 8,
  slotLevels: 4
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
  detail: AmrDetail;
  group: any;
  chassis?: any;
  driveWheels?: { left: any; right: any };
  castorKnuckles?: any[];
  castorWheels?: any[];
  /** 机械臂：j1 偏航，j2/j3/j4 俯仰，j5 末端滚转 */
  joints: { j1: any; j2: any; j3: any; j4: any; j5: any } | null;
  fingers: [any, any] | null;
  tower: any | null;
  slotMagazines: any[];
  heldMagazine: any | null;
  wheels: any[];
  statusLeds: any[];
  towerLamps: any[] | null;
  marker: any | null;
  hmi: { update: (lines: string[]) => void } | null;
}

/* ------------------------------------------------------------------ shared parts */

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

/** 状态灯色：车体 LED 与三色灯共用。 */
export function statusLedMaterials(kit: TwinKit) {
  return {
    cyan: ledMaterial(kit, PALETTE.ledCyan),
    blue: ledMaterial(kit, 0x3b82f6),
    amber: ledMaterial(kit, 0xf59e0b),
    red: ledMaterial(kit, 0xef4444),
    violet: ledMaterial(kit, 0xa78bfa),
    green: ledMaterial(kit, 0x22c55e),
    grey: kit.mat('led-grey', () => new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.6 }))
  };
}

export function lampOffMaterial(kit: TwinKit, color: number) {
  return kit.mat(`lamp-off:${color}`, () => new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.06,
    transparent: true,
    opacity: 0.88,
    roughness: 0.4
  }));
}

function createJoint(kit: TwinKit, radius: number, length: number, name: string, detail: AmrDetail = 'full') {
  const group = new THREE.Group();
  group.name = name;
  addMesh(group, kit.cylinder(radius, radius, length, detail === 'full' ? 40 : 16), cobotShell(kit), { rotation: [Math.PI / 2, 0, 0] });
  if (detail !== 'full') {
    // 中景只保留壳体和一圈蓝环，足够辨认关节位置
    addMesh(group, kit.cylinder(radius * 1.01, radius * 1.01, 0.012, 16), emissive(kit, PALETTE.jointBlue, 0.55), {
      position: [0, 0, length / 2 - 0.012],
      rotation: [Math.PI / 2, 0, 0],
      castShadow: false
    });
    return group;
  }
  const cap = satinDark(kit, PALETTE.jointCap);
  const blue = emissive(kit, PALETTE.jointBlue, 0.55);
  [1, -1].forEach(side => {
    addMesh(group, kit.cylinder(radius * 0.86, radius * 0.86, 0.012, 40), cap, {
      position: [0, 0, side * (length / 2 + 0.004)],
      rotation: [Math.PI / 2, 0, 0],
      castShadow: false
    });
    // AMR 关节标志性的蓝色环
    addMesh(group, kit.cylinder(radius * 0.98, radius * 0.98, 0.01, 40), blue, {
      position: [0, 0, side * (length / 2 - 0.012)],
      rotation: [Math.PI / 2, 0, 0],
      castShadow: false
    });
    addMesh(group, kit.cylinder(radius * 0.32, radius * 0.32, 0.006, 24), brushedSteel(kit, 0x7e848d), {
      position: [0, 0, side * (length / 2 + 0.013)],
      rotation: [Math.PI / 2, 0, 0],
      castShadow: false
    });
  });
  return group;
}

function createLink(kit: TwinKit, radius: number, length: number, name: string) {
  const group = new THREE.Group();
  group.name = `${name}-link`;
  addMesh(group, kit.cylinder(radius * 0.92, radius, length, 36), cobotShell(kit), { position: [0, length / 2, 0] });
  return group;
}

/** 末端夹爪（含视觉、扫码、测距）。手指沿局部 X 开合，工具方向为局部 -Y。 */
function createGripper(kit: TwinKit, detail: AmrDetail) {
  const group = new THREE.Group();
  group.name = 'gripper-unit';
  const dark = satinDark(kit, 0x2c2e33);
  const alu = brushedSteel(kit, 0xb9bec5);
  const finger = satinDark(kit, 0x2c2e33);

  const fingers: any[] = [];
  const mkFinger = (side: number) => {
    const mesh = addMesh(group, kit.box(0.012, 0.09, 0.07), finger, { position: [side * 0.105, -0.185, 0] });
    fingers.push(mesh);
  };

  if (detail === 'mid') {
    addMesh(group, kit.box(0.17, 0.05, 0.11), dark, { position: [0, -0.05, 0] });
    addMesh(group, kit.box(0.13, 0.05, 0.08), alu, { position: [0, -0.125, 0] });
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

  // 夹爪里夹着的料盒：长轴沿工具方向，手指夹在料盒宽度方向
  const held = new THREE.Mesh(magazineGeometry(kit), magazineMaterial(kit));
  held.name = 'held-magazine';
  held.rotation.z = Math.PI / 2;
  // 料盒几何原点在底面中心，旋转后沿 -X 方向展开，补回半个高度让它居中夹在两指之间
  held.position.set(0.0605, -0.2, 0);
  held.castShadow = true;
  held.visible = false;
  grip.group.add(held);

  return { root, joints: { j1, j2, j3, j4, j5 }, fingers: grip.fingers, heldMagazine: held };
}

/* ------------------------------------------------------------------ 静态车体与料架 */

/** 车体 + 料架的静态零件，按材质合并后所有车辆共用几何。 */
function staticBodyParts(kit: TwinKit, detail: 'full' | 'mid') {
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

    // 侧面板缝、散热槽（近景细节）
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
      asm.add(kit.roundedBox(0.03, 0.05, 0.16, 0.008, 2), black, { position: [L / 2 - 0.03, 0.5, 0] });
      [
        [L / 2 - 0.09, -(W / 2 - 0.08)],
        [-(L / 2 - 0.09), W / 2 - 0.08]
      ].forEach(([x, z]) => {
        asm.add(kit.cylinder(0.034, 0.038, 0.05, 28), dark, { position: [x, 0.235, z] });
        asm.add(kit.cylinder(0.03, 0.03, 0.01, 28), smokedGlass(kit, 0x1a1c22, 0.9), { position: [x, 0.263, z] });
      });
      // 急停与控制按钮
      asm.add(kit.cylinder(0.02, 0.02, 0.012, 20), glossPlastic(kit, 0xef4444), {
        position: [L / 2 - 0.08, deck + 0.006, W / 2 - 0.08]
      });
      [0.56, 0.5, 0.44].forEach((y, i) => {
        asm.add(kit.cylinder(0.011, 0.011, 0.008, 18), glossPlastic(kit, i === 0 ? 0xef4444 : 0xd4d4d8), {
          position: [-0.52, y, W / 2 - 0.01],
          rotation: [Math.PI / 2, 0, 0]
        });
      });
      asm.add(kit.cylinder(0.02, 0.024, 0.04, 20), glossPlastic(kit, 0x38bdf8), { position: [-0.05, deck + 0.02, -0.22] });
    }

    // 机械臂底座
    // （底座本身在 createArm 内部，这里只放料架）
    const T = AMR.tower;
    const base = { x: T.x, y: deck, z: T.z };
    const bay = T.bayDepth;
    const spineW = T.w - bay;
    asm.add(kit.roundedBox(T.w, 0.06, T.d, 0.03, 3), towerPaint, { position: [base.x, base.y + 0.03, base.z] });
    asm.add(kit.roundedBox(T.w, 0.06, T.d, 0.03, 3), towerPaint, { position: [base.x, base.y + T.h - 0.03, base.z] });
    // 脊柱在 -X，开口朝 +X。后壁和层板都留出间隙，避免和脊柱共面，鼠标转动时不会抢深度闪成马赛克
    const spineFront = base.x - T.w / 2 + spineW;
    asm.add(kit.roundedBox(spineW - 0.01, T.h - 0.14, T.d - 0.012, 0.04, 3), towerPaint, {
      position: [base.x - T.w / 2 + (spineW - 0.01) / 2, base.y + T.h / 2, base.z]
    });
    const sideThick = 0.024;
    [-1, 1].forEach(side => {
      const sideOuter = T.d / 2 - 0.008;
      asm.add(kit.box(bay - 0.02, T.h - 0.16, sideThick), towerPaint, {
        position: [spineFront + (bay - 0.02) / 2 + 0.008, base.y + T.h / 2, base.z + side * (sideOuter - sideThick / 2)]
      });
    });
    const panelDepth = 0.006;
    const panelX = spineFront + 0.004 + panelDepth / 2;
    asm.add(kit.box(panelDepth, T.h - 0.18, T.d - 0.08), dark, {
      position: [panelX, base.y + T.h / 2, base.z]
    });
    const shelfRear = panelX + panelDepth / 2 + 0.006;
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
    // 三色灯立杆底座
    asm.add(kit.cylinder(0.008, 0.008, 0.02, 12), steel, { position: [base.x - T.w / 2 + spineW / 2, base.y + T.h + 0.01, base.z] });
    return asm.build(kit);
  }) as Array<{ geometry: any; material: any }>;
}

/* ------------------------------------------------------------------ 构建 */

export function buildAmr(kit: TwinKit, detail: AmrDetail): AmrRig {
  const group = new THREE.Group();
  group.name = `amr-${detail}`;
  const rig: AmrRig = {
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
    body.castShadow = false;
    body.receiveShadow = false;
    group.add(body);
    const lamp = new THREE.Mesh(kit.box(0.04, 0.06, 0.28), statusLedMaterials(kit).green);
    lamp.position.set(L / 2 + 0.01, 0.32, 0);
    group.add(lamp);
    rig.statusLeds.push(lamp);
    return rig;
  }

  // 悬挂与车身倾角组（俯仰与侧倾动效作用于此，车轮保持贴地）
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  group.add(chassis);
  rig.chassis = chassis;

  // 静态车体（合并网格，所有车辆共用几何）
  for (const part of staticBodyParts(kit, detail)) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    chassis.add(mesh);
  }

  // 驱动轮与脚轮
  const tyre = rubber(kit);
  const hubMat = brushedSteel(kit, 0x8b9096);
  const driveWheels: { left: any; right: any } = { left: null, right: null };
  const castorKnuckles: any[] = [];
  const castorWheels: any[] = [];

  [-1, 1].forEach(side => {
    // 左右独立驱动轮（差速动效，原点置于轮毂轴心）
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
        // 前后独立万向转向节脚轮（具备随速偏转与转向自转）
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

  // 状态 LED：近景为四角灯条 + 前灯条，中景只有前灯条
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

  // 料架：开口始终朝 +X（朝向机械臂），挂在车身倾角组上
  const tower = new THREE.Group();
  tower.name = 'tower';
  tower.position.set(AMR.tower.x, AMR.deck, AMR.tower.z);
  chassis.add(tower);
  rig.tower = tower;

  // 8 个储位里的料盒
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

  // 三色灯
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

  // 机械臂挂在车身倾角组上
  const arm = createArm(kit, detail);
  arm.root.position.set(AMR.armRoot.x, AMR.deck, AMR.armRoot.z);
  chassis.add(arm.root);
  rig.joints = arm.joints;
  rig.fingers = arm.fingers;
  rig.heldMagazine = arm.heldMagazine;

  // 显示屏（近景）：显示车号、作业状态与电量，状态变化时才重绘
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

/** 远景标记的共用材质：按状态色缓存，所有车辆复用。 */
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

/** 远景标记：始终保持固定屏幕大小的状态圆点。 */
export function createMarker(kit: TwinKit, color: number) {
  const sprite = new THREE.Sprite(markerMaterialFor(kit, color));
  sprite.scale.set(0.022, 0.022, 1);
  sprite.renderOrder = 30;
  sprite.raycast = () => {};
  return sprite;
}
