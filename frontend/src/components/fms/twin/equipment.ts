/**
 * 产线设备模型：E-Rack、STK 立库、N2 传递窗、WB 打线机、充电桩、MD 缓存小桌。
 *
 * 尺寸取自方案 PDF（E-Rack 1.4x0.4x1.7、STK 2.2x1.6x1.9、传递窗 0.8x0.7x1.8、小桌 0.6x0.65x0.7、
 * 充电桩 0.6x0.26x0.45）。局部坐标：原点在占地中心的地面上，正面朝 +Z。
 * 静态零件按材质合并，同类设备共用几何；可变部分（信号灯、料盒占用）单独成网格。
 */
import * as THREE from 'three';
import {
  Assembly,
  PALETTE,
  TwinKit,
  addMesh,
  brushedSteel,
  emissive,
  glossPlastic,
  powderCoat,
  satinDark,
  smokedGlass
} from './kit';
import { lampOffMaterial } from './amr-model';

export type EquipmentKind = 'stocker' | 'erack' | 'epass' | 'wb' | 'charger' | 'table';

export interface EquipmentSpec {
  kind: EquipmentKind;
  label: string;
  width: number;
  depth: number;
  height: number;
  /** 机械臂取放口距地面的高度 */
  portHeight: number;
}

export const EQUIPMENT_SPECS: Record<EquipmentKind, EquipmentSpec> = {
  stocker: { kind: 'stocker', label: 'STK 立库', width: 2.2, depth: 1.6, height: 1.9, portHeight: 0.92 },
  erack: { kind: 'erack', label: 'E-Rack 料架', width: 1.4, depth: 0.4, height: 1.7, portHeight: 1.1 },
  epass: { kind: 'epass', label: 'N2 传递窗', width: 0.93, depth: 0.7, height: 1.87, portHeight: 1.05 },
  wb: { kind: 'wb', label: 'WB 打线机', width: 0.95, depth: 0.85, height: 1.9, portHeight: 0.98 },
  charger: { kind: 'charger', label: '充电桩', width: 0.6, depth: 0.26, height: 0.45, portHeight: 0.4 },
  table: { kind: 'table', label: 'MD 缓存小桌', width: 0.6, depth: 0.65, height: 0.7, portHeight: 0.78 }
};

export interface EquipmentInstance {
  spec: EquipmentSpec;
  group: any;
  /** 绿/黄/红三色灯，可为空 */
  lamps: any[] | null;
  /** 料盒位（E-Rack）：按占用刷新 */
  magazines: any[];
  /** 充电桩 LED */
  led: any | null;
  state: { busy: boolean; fault: boolean };
}

function bake(kit: TwinKit, key: string, build: (asm: Assembly) => void) {
  const parts = kit.geo(`eq:${key}`, () => {
    const asm = new Assembly();
    build(asm);
    return asm.build(kit);
  }) as Array<{ geometry: any; material: any }>;
  const group = new THREE.Group();
  for (const part of parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function signalTower(kit: TwinKit, parent: any, x: number, y: number, z: number) {
  addMesh(parent, kit.cylinder(0.008, 0.008, 0.3, 12), brushedSteel(kit), { position: [x, y + 0.15, z], castShadow: false });
  addMesh(parent, kit.cylinder(0.03, 0.034, 0.03, 20), satinDark(kit, PALETTE.bumperBlack), { position: [x, y + 0.315, z], castShadow: false });
  const colors = [PALETTE.signalGreen, PALETTE.signalYellow, PALETTE.signalRed];
  return colors.map((color, i) => {
    const lamp = addMesh(parent, kit.cylinder(0.026, 0.026, 0.05, 20), lampOffMaterial(kit, color), {
      position: [x, y + 0.36 + i * 0.052, z],
      castShadow: false
    });
    lamp.userData.color = color;
    return lamp;
  });
}

let magazineGeoCache: any = null;
function redMagazine(kit: TwinKit) {
  if (!magazineGeoCache) {
    const s = 0.96;
    const body = kit.roundedBox(0.285 * s, 0.148 * s, 0.107 * s, 0.006 * s, 2);
    const g = body.clone();
    g.translate(0, 0.074 * s, 0);
    magazineGeoCache = kit.own(g);
  }
  return magazineGeoCache;
}

/* ------------------------------------------------------------------ E-Rack */

function createERack(kit: TwinKit): EquipmentInstance {
  const spec = EQUIPMENT_SPECS.erack;
  const W = spec.width;
  const D = spec.depth;
  const H = spec.height;
  const group = bake(kit, 'erack', asm => {
    const cream = powderCoat(kit, PALETTE.rackCream, 0.5);
    const shade = powderCoat(kit, PALETTE.rackCreamShade, 0.55);
    const olive = powderCoat(kit, PALETTE.rackOlive, 0.45);
    const rail = brushedSteel(kit, PALETTE.railSteel);
    const dark = satinDark(kit, 0x2b2d31);
    const ft = 0.04;
    const bottom = 0.1;
    const top = bottom + H;
    const cabinetH = 0.72;
    const zoneBottom = bottom + cabinetH;
    const zoneH = top - ft - zoneBottom;
    const rowPitch = zoneH / 4;
    [-1, 1].forEach(side => {
      asm.add(kit.roundedBox(ft, H, D, 0.008, 2), cream, { position: [side * (W / 2 - ft / 2), bottom + H / 2, 0] });
    });
    asm.add(kit.roundedBox(W, ft, D, 0.008, 2), cream, { position: [0, top - ft / 2, 0] });
    asm.add(kit.box(W - ft * 2, H - ft, 0.012), shade, { position: [0, bottom + (H - ft) / 2, -D / 2 + 0.006] });
    asm.add(kit.box(ft, zoneH, D - 0.02), cream, { position: [0, zoneBottom + zoneH / 2, 0] });
    asm.add(kit.box(W - ft * 2, cabinetH, D - 0.03), olive, { position: [0, bottom + cabinetH / 2, -0.005] });
    const doorW = (W - ft * 2) / 4;
    for (let i = 0; i < 4; i += 1) {
      const x = -W / 2 + ft + doorW * (i + 0.5);
      asm.add(kit.roundedBox(doorW - 0.012, cabinetH - 0.04, 0.012, 0.004, 2), olive, {
        position: [x, bottom + cabinetH / 2, D / 2 - 0.02 + 0.006]
      });
      asm.add(kit.box(0.006, 0.09, 0.008), dark, {
        position: [x + (i % 2 === 0 ? doorW / 2 - 0.03 : -doorW / 2 + 0.03), bottom + cabinetH / 2 + 0.05, D / 2 - 0.004]
      });
    }
    asm.add(kit.box(W - ft * 2, 0.02, D - 0.02), cream, { position: [0, zoneBottom + 0.01, 0] });
    const colW = (W - ft * 3) / 2;
    for (let col = 0; col < 2; col += 1) {
      const colX = (col === 0 ? -1 : 1) * (ft / 2 + colW / 2);
      for (let row = 0; row < 4; row += 1) {
        const y = zoneBottom + 0.02 + row * rowPitch;
        asm.add(kit.box(colW - 0.01, 0.014, D - 0.05), cream, { position: [colX, y + 0.007, -0.01] });
        [-1, 0, 1].forEach(k => {
          asm.add(kit.box(0.012, 0.03, D - 0.06), rail, { position: [colX + k * (colW / 2 - 0.012), y + 0.029, -0.01] });
        });
      }
    }
    // 底部脚轮与调平脚
    [
      [-W / 2 + 0.1, D / 2 - 0.08],
      [W / 2 - 0.1, D / 2 - 0.08],
      [-W / 2 + 0.1, -D / 2 + 0.08],
      [W / 2 - 0.1, -D / 2 + 0.08]
    ].forEach(([x, z]) => {
      asm.add(kit.cylinder(0.04, 0.04, 0.03, 20), satinDark(kit, 0x3f4247), { position: [x, 0.04, z], rotation: [0, 0, Math.PI / 2] });
      asm.add(kit.box(0.012, 0.06, 0.05), rail, { position: [x + 0.028, 0.055, z] });
      asm.add(kit.box(0.012, 0.06, 0.05), rail, { position: [x - 0.028, 0.055, z] });
    });
  });

  // 16 个料盒位：2 列 x 4 行 x 每格 2 个，按真实占用显示
  const magazines: any[] = [];
  const ft = 0.04;
  const bottom = 0.1;
  const cabinetH = 0.72;
  const zoneBottom = bottom + cabinetH;
  const zoneH = bottom + H - ft - zoneBottom;
  const rowPitch = zoneH / 4;
  const colW = (W - ft * 3) / 2;
  const magMat = glossPlastic(kit, PALETTE.magazineRed);
  const geo = redMagazine(kit);
  for (let col = 0; col < 2; col += 1) {
    const colX = (col === 0 ? -1 : 1) * (ft / 2 + colW / 2);
    for (let row = 0; row < 4; row += 1) {
      for (const k of [-1, 1]) {
        const mag = new THREE.Mesh(geo, magMat);
        mag.scale.z = 2.4;
        mag.position.set(colX + k * (colW / 4), zoneBottom + 0.02 + row * rowPitch + 0.044, 0.005);
        mag.castShadow = true;
        mag.visible = false;
        group.add(mag);
        magazines.push(mag);
      }
    }
  }
  const lamps = signalTower(kit, group, -W / 2 + 0.1, bottom + H, D / 2 - 0.1);
  return { spec, group, lamps, magazines, led: null, state: { busy: false, fault: false } };
}

/* ------------------------------------------------------------------ STK */

function createStocker(kit: TwinKit): EquipmentInstance {
  const spec = EQUIPMENT_SPECS.stocker;
  const W = spec.width;
  const D = spec.depth;
  const H = spec.height;
  const group = bake(kit, 'stocker', asm => {
    const grey = powderCoat(kit, PALETTE.stkGrey, 0.5);
    const greyDark = powderCoat(kit, PALETTE.stkGreyDark, 0.55);
    const beige = powderCoat(kit, PALETTE.stkPortBeige, 0.5);
    const dark = satinDark(kit, 0x2b2d31);
    const teal = powderCoat(kit, 0x1fb6a6, 0.4);
    const steel = brushedSteel(kit, 0xb4b8be);
    const cream = powderCoat(kit, 0xe2d8bf, 0.5);
    const bottom = 0.12;
    const top = bottom + H;
    asm.add(kit.box(W - 0.04, 0.08, D - 0.04), dark, { position: [0, bottom + 0.04, 0] });
    asm.add(kit.roundedBox(W, H - 0.08, D, 0.012, 2), grey, { position: [0, bottom + 0.08 + (H - 0.08) / 2, 0] });
    asm.add(kit.roundedBox(W + 0.02, 0.03, D + 0.02, 0.008, 2), greyDark, { position: [0, top - 0.015, 0] });
    // 青绿色立柱（方案图里的四角型材）
    [-1, 1].forEach(sx => {
      [-1, 1].forEach(sz => {
        asm.add(kit.box(0.06, H, 0.06), teal, { position: [sx * (W / 2 - 0.03), bottom + H / 2, sz * (D / 2 - 0.03)] });
      });
    });
    const frontZ = D / 2;
    // 左侧自动口：米色边框 + 暗腔 + 上下两层托盘
    const portCX = -0.62;
    const portW = 0.86;
    const portBottom = bottom + 0.5;
    const portH = 1.12;
    asm.add(kit.box(portW + 0.06, portH + 0.06, 0.03), beige, { position: [portCX, portBottom + portH / 2, frontZ + 0.012] });
    asm.add(kit.box(portW - 0.02, portH - 0.02, 0.012), satinDark(kit, 0x15171b), { position: [portCX, portBottom + portH / 2, frontZ + 0.03] });
    [portBottom + portH * 0.58, portBottom + portH * 0.3].forEach(y => {
      asm.add(kit.box(portW - 0.16, 0.016, 0.24), powderCoat(kit, PALETTE.stkTrayGreen, 0.4), { position: [portCX, y, frontZ + 0.1] });
    });
    asm.add(kit.roundedBox(portW - 0.02, 0.26, 0.03, 0.006, 2), cream, { position: [portCX, portBottom + portH - 0.16, frontZ + 0.05] });
    asm.add(kit.box(portW * 0.62, 0.13, 0.008), smokedGlass(kit, 0x4a4d52, 0.9), { position: [portCX, portBottom + portH - 0.16, frontZ + 0.068] });
    // 右侧控制区：显示器、面板、下方双开门
    asm.add(kit.roundedBox(0.4, 0.3, 0.03, 0.008, 2), satinDark(kit, 0x1f2125), { position: [0.5, bottom + 1.46, frontZ + 0.016] });
    asm.add(kit.box(0.36, 0.26, 0.004), emissive(kit, 0x1d4e5f, 0.5), { position: [0.5, bottom + 1.46, frontZ + 0.034] });
    asm.add(kit.box(0.36, 0.22, 0.02), greyDark, { position: [0.5, bottom + 1.08, frontZ + 0.01] });
    for (let i = 0; i < 4; i += 1) {
      asm.add(kit.cylinder(0.014, 0.014, 0.01, 16), glossPlastic(kit, i === 0 ? 0xef4444 : 0xd4d4d8), {
        position: [0.36 + i * 0.065, bottom + 1.2, frontZ + 0.024],
        rotation: [Math.PI / 2, 0, 0]
      });
    }
    [-1, 1].forEach(side => {
      asm.add(kit.roundedBox(0.46, 0.72, 0.014, 0.004, 2), grey, { position: [0.5 + side * 0.24, bottom + 0.5, frontZ + 0.01] });
      asm.add(kit.box(0.008, 0.1, 0.01), steel, { position: [0.5 + side * 0.04, bottom + 0.55, frontZ + 0.022] });
    });
    // 调平脚
    [-1, 1].forEach(sx => {
      [-1, 1].forEach(sz => {
        asm.add(kit.cylinder(0.04, 0.045, 0.012, 20), satinDark(kit, 0x2c2e33), { position: [sx * (W / 2 - 0.12), 0.006, sz * (D / 2 - 0.12)] });
      });
    });
  });
  const lamps = signalTower(kit, group, W / 2 - 0.12, 0.12 + H, D / 2 - 0.1);
  return { spec, group, lamps, magazines: [], led: null, state: { busy: false, fault: false } };
}

/* ------------------------------------------------------------------ N2 传递窗 */

function createEPass(kit: TwinKit): EquipmentInstance {
  const spec = EQUIPMENT_SPECS.epass;
  const W = spec.width;
  const D = spec.depth;
  const standH = 0.6;
  const bodyH = 1.27;
  const group = bake(kit, 'epass', asm => {
    const white = powderCoat(kit, PALETTE.epassWhite, 0.48);
    const lilac = powderCoat(kit, PALETTE.epassLilac, 0.5);
    const stand = powderCoat(kit, 0xd5d4d5, 0.42);
    const dark = satinDark(kit, 0x2b2d31);
    const steel = brushedSteel(kit, 0xb4b8be);
    const glass = smokedGlass(kit, 0x7d8a96, 0.55);
    const legT = 0.04;
    const lx = [-W / 2 + legT / 2 + 0.02, W / 2 - legT / 2 - 0.02];
    const lz = [-D / 2 + legT / 2 + 0.02, D / 2 - legT / 2 - 0.02];
    lx.forEach(x => {
      lz.forEach(z => {
        asm.add(kit.box(legT, standH - 0.06, legT), stand, { position: [x, 0.06 + (standH - 0.06) / 2, z] });
        asm.add(kit.cylinder(0.04, 0.045, 0.012, 20), dark, { position: [x, 0.006, z] });
      });
    });
    [0.2, standH - 0.04].forEach(y => {
      lz.forEach(z => asm.add(kit.box(lx[1] - lx[0], legT * 0.8, legT * 0.8), stand, { position: [0, y, z] }));
      lx.forEach(x => asm.add(kit.box(legT * 0.8, legT * 0.8, lz[1] - lz[0]), stand, { position: [x, y, 0] }));
    });
    asm.add(kit.box(W - 0.04, bodyH, D - 0.04), white, { position: [0, standH + bodyH / 2, 0] });
    [-1, 1].forEach(side => {
      asm.add(kit.roundedBox(0.03, bodyH, D, 0.008, 2), lilac, { position: [side * (W / 2 - 0.015), standH + bodyH / 2, 0] });
    });
    asm.add(kit.roundedBox(W, 0.035, D, 0.008, 2), white, { position: [0, standH + bodyH - 0.0175, 0] });
    // 上部电气仓两扇平门
    const upperH = 0.42;
    const upperY = standH + bodyH - 0.035 - upperH / 2 - 0.03;
    [-1, 1].forEach(side => {
      asm.add(kit.roundedBox((W - 0.16) / 2 - 0.006, upperH, 0.014, 0.004, 2), white, {
        position: [side * ((W - 0.16) / 4), upperY, D / 2 + 0.002]
      });
    });
    // 下部上滑门：2x2 圆角窗，窗后是三层托盘
    const doorH = bodyH - upperH - 0.14;
    const doorY = standH + 0.04 + doorH / 2;
    asm.add(kit.roundedBox(W - 0.16, doorH, 0.02, 0.01, 2), white, { position: [0, doorY, D / 2 + 0.004] });
    [-1, 1].forEach(sx => {
      [-1, 1].forEach(sy => {
        asm.add(kit.roundedBox(0.26, 0.34, 0.012, 0.03, 3), glass, {
          position: [sx * 0.15, doorY + sy * 0.22, D / 2 + 0.016]
        });
      });
    });
    [0.7, 0.9, 1.2].forEach(y => {
      asm.add(kit.box(W - 0.2, 0.02, D - 0.1), steel, { position: [0, y + 0.1, 0] });
    });
    // 右侧 4 个层选择按钮
    [0, 1, 2, 3].forEach(i => {
      asm.add(kit.cylinder(0.018, 0.018, 0.01, 18), emissive(kit, 0x22c55e, 0.6), {
        position: [W / 2 - 0.045, standH + 0.18 + i * 0.12, D / 2 + 0.012],
        rotation: [Math.PI / 2, 0, 0]
      });
    });
  });
  return { spec, group, lamps: null, magazines: [], led: null, state: { busy: false, fault: false } };
}

/* ------------------------------------------------------------------ WB 打线机 */

function createWb(kit: TwinKit): EquipmentInstance {
  const spec = EQUIPMENT_SPECS.wb;
  const W = spec.width;
  const D = spec.depth;
  const group = bake(kit, 'wb', asm => {
    const white = powderCoat(kit, 0xeceae6, 0.45);
    const grey = powderCoat(kit, 0xb9bcc0, 0.5);
    const dark = satinDark(kit, 0x2a2c31);
    const steel = brushedSteel(kit, 0xc3c7cc);
    const glass = smokedGlass(kit, 0x86a0ab, 0.5);
    const baseH = 0.78;
    asm.add(kit.roundedBox(W, baseH, D, 0.02, 3), white, { position: [0, baseH / 2 + 0.06, 0] });
    asm.add(kit.box(W - 0.06, 0.05, D - 0.06), dark, { position: [0, 0.025, 0] });
    // 工作台玻璃台面与打线头
    asm.add(kit.box(W - 0.04, 0.02, D - 0.04), glass, { position: [0, baseH + 0.07, 0] });
    asm.add(kit.roundedBox(0.36, 0.22, 0.34, 0.02, 3), grey, { position: [0, baseH + 0.19, -0.04] });
    asm.add(kit.cylinder(0.05, 0.06, 0.2, 24), dark, { position: [0, baseH + 0.4, -0.04] });
    asm.add(kit.box(0.2, 0.05, 0.14), dark, { position: [0.02, baseH + 0.52, -0.02] });
    // 左右料盒装卸口：立柱 + 料盒夹槽
    [-1, 1].forEach(side => {
      asm.add(kit.box(0.12, 0.62, 0.3), grey, { position: [side * (W / 2 - 0.1), baseH + 0.4, 0.04] });
      for (let i = 0; i < 4; i += 1) {
        asm.add(kit.box(0.12, 0.01, 0.3), steel, { position: [side * (W / 2 - 0.1), baseH + 0.2 + i * 0.13, 0.04] });
      }
      asm.add(kit.box(0.04, 0.62, 0.3), dark, { position: [side * (W / 2 - 0.17), baseH + 0.4, 0.04] });
    });
    // 显示器与支臂
    asm.add(kit.box(0.04, 0.5, 0.04), dark, { position: [0, baseH + 0.4, -D / 2 + 0.1] });
    asm.add(kit.roundedBox(0.58, 0.36, 0.04, 0.01, 2), satinDark(kit, 0x1f2125), { position: [0, 1.58, -D / 2 + 0.16] });
    asm.add(kit.box(0.54, 0.32, 0.004), emissive(kit, 0x2b6a8c, 0.7), { position: [0, 1.58, -D / 2 + 0.184] });
    // 脚轮
    [-1, 1].forEach(sx => {
      [-1, 1].forEach(sz => {
        asm.add(kit.cylinder(0.04, 0.04, 0.03, 18), satinDark(kit, 0x3f4247), { position: [sx * (W / 2 - 0.1), 0.04, sz * (D / 2 - 0.1)], rotation: [0, 0, Math.PI / 2] });
      });
    });
  });
  const lamps = signalTower(kit, group, W / 2 - 0.1, 1.74, -D / 2 + 0.12);
  return { spec, group, lamps, magazines: [], led: null, state: { busy: false, fault: false } };
}

/* ------------------------------------------------------------------ 充电桩与缓存小桌 */

function createCharger(kit: TwinKit): EquipmentInstance {
  const spec = EQUIPMENT_SPECS.charger;
  const group = bake(kit, 'charger', asm => {
    asm.add(kit.roundedBox(0.6, 0.45, 0.26, 0.02, 2), powderCoat(kit, 0xd9dee3, 0.5), { position: [0, 0.225, 0] });
    asm.add(kit.box(0.4, 0.06, 0.012), satinDark(kit, 0x2b2d31), { position: [0, 0.16, 0.134] });
    asm.add(kit.box(0.5, 0.012, 0.2), satinDark(kit, 0x2b2d31), { position: [0, 0.006, 0] });
    asm.add(kit.box(0.36, 0.1, 0.01), satinDark(kit, 0x1f2125), { position: [0, 0.34, 0.134] });
  });
  const led = addMesh(group, kit.box(0.05, 0.05, 0.006), emissive(kit, 0x22c55e, 1.2), {
    position: [0.2, 0.38, 0.136],
    castShadow: false
  });
  return { spec, group, lamps: null, magazines: [], led, state: { busy: false, fault: false } };
}

function createTable(kit: TwinKit): EquipmentInstance {
  const spec = EQUIPMENT_SPECS.table;
  const group = bake(kit, 'table', asm => {
    const top = powderCoat(kit, 0xe7e7e4, 0.45);
    const leg = powderCoat(kit, 0xb4b8be, 0.4);
    asm.add(kit.roundedBox(0.6, 0.03, 0.65, 0.01, 2), top, { position: [0, 0.685, 0] });
    [-1, 1].forEach(sx => {
      [-1, 1].forEach(sz => asm.add(kit.box(0.04, 0.67, 0.04), leg, { position: [sx * 0.27, 0.335, sz * 0.29] }));
    });
    for (let i = 0; i < 5; i += 1) {
      asm.add(kit.box(0.08, 0.012, 0.3), satinDark(kit, 0x2b2d31), { position: [-0.22 + i * 0.11, 0.706, 0] });
    }
    asm.add(kit.box(0.54, 0.02, 0.6), leg, { position: [0, 0.2, 0] });
  });
  return { spec, group, lamps: null, magazines: [], led: null, state: { busy: false, fault: false } };
}

export function createEquipment(kit: TwinKit, kind: EquipmentKind): EquipmentInstance {
  switch (kind) {
    case 'stocker':
      return createStocker(kit);
    case 'erack':
      return createERack(kit);
    case 'epass':
      return createEPass(kit);
    case 'wb':
      return createWb(kit);
    case 'charger':
      return createCharger(kit);
    default:
      return createTable(kit);
  }
}

/** 点亮三色灯中的一盏（0 绿 1 黄 2 红），其余熄灭。 */
export function setLamp(kit: TwinKit, lamps: any[] | null, index: number | null) {
  if (!lamps) return;
  lamps.forEach((lamp, i) => {
    lamp.material = i === index ? emissive(kit, lamp.userData.color, 1.6) : lampOffMaterial(kit, lamp.userData.color);
  });
}

/** 用节点名称识别设备类型：站点编号和名称里带 STK / WB / RACK / PASS / 小桌 等关键字。 */
export function classifyByName(id: string, name?: string | null): EquipmentKind | null {
  const text = `${id} ${name ?? ''}`.toUpperCase();
  if (/(^|[^A-Z])STK|STOCKER|立库|STK-?\d/.test(text)) return 'stocker';
  if (/E-?RACK|RACK|料架/.test(text)) return 'erack';
  if (/PASS|传递窗|PASSBOX/.test(text)) return 'epass';
  if (/(^|[^A-Z])WB|WIRE ?BOND|打线|BONDER/.test(text)) return 'wb';
  if (/MD ?TABLE|BUFFER|缓存|小桌/.test(text)) return 'table';
  return null;
}
