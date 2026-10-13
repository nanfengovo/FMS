/**
 * 数字孪生用的几何与材质工具包。
 *
 * 外形与配色参照 WB 上下料 AMR 方案（AMR / 工业 AMR + CollaborativeArm）与现场设备样机：
 * 车体 1250 x 600 x 700 mm、旋转料架 8 储位、MGZ 料盒 285 x 107 x 148 mm。
 * 1 个单位 = 1 米。几何和材质都按参数缓存，所有车辆、设备共用，卸载时统一释放。
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** 现场图样取色。 */
export const PALETTE = {
  anthracite: 0x414246,
  wheelRubber: 0x3b3c3f,
  bumperBlack: 0x24262b,
  amrWhite: 0xe3e1de,
  armWhite: 0xe6e4e3,
  jointCap: 0x414854,
  jointBlue: 0x2f6fdb,
  magazineGrey: 0x6c6c71,
  magazineRed: 0xc51a17,
  screenGlass: 0x5b5b5f,
  ledCyan: 0x22d3ee,
  rackCream: 0xebe4d4,
  rackCreamShade: 0xd9cfb8,
  rackOlive: 0xae982d,
  railSteel: 0x9aa0a6,
  monitorBlack: 0x323333,
  stkGrey: 0xb5b2ae,
  stkGreyDark: 0x9f9c9a,
  stkPortBeige: 0xd6ccb1,
  stkTrayGreen: 0x448853,
  epassWhite: 0xe8e7e5,
  epassLilac: 0xb7afbe,
  smokedGlass: 0x61605d,
  signalRed: 0xef4444,
  signalYellow: 0xfacc15,
  signalGreen: 0x22c55e,
  safetyYellow: 0xf2c200,
  teal: 0x14b8a6,
  tealGlow: 0x2dd4bf
} as const;

type MeshOptions = {
  name?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
};

export class TwinKit {
  private geos = new Map<string, any>();
  private mats = new Map<string, any>();
  private owned: any[] = [];

  geo(key: string, make: () => any) {
    let geometry = this.geos.get(key);
    if (!geometry) {
      geometry = make();
      this.geos.set(key, geometry);
    }
    return geometry;
  }

  mat(key: string, make: () => any) {
    let material = this.mats.get(key);
    if (!material) {
      material = make();
      this.mats.set(key, material);
    }
    return material;
  }

  /** 登记由工具包托管释放的对象（纹理、合并后的几何等）。 */
  own<T>(item: T): T {
    this.owned.push(item);
    return item;
  }

  box(w: number, h: number, d: number) {
    return this.geo(`b:${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
  }

  roundedBox(w: number, h: number, d: number, radius: number, segments = 3) {
    const r = Math.min(radius, w / 2, h / 2, d / 2);
    return this.geo(`rb:${w}|${h}|${d}|${r}|${segments}`, () => new RoundedBoxGeometry(w, h, d, segments, r));
  }

  cylinder(rTop: number, rBottom: number, h: number, segments = 32) {
    return this.geo(`c:${rTop}|${rBottom}|${h}|${segments}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, segments));
  }

  sphere(r: number, w = 16, h = 12) {
    return this.geo(`s:${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
  }

  dispose() {
    this.geos.forEach(geometry => geometry.dispose?.());
    this.mats.forEach(material => {
      material.map?.dispose?.();
      material.dispose?.();
    });
    this.owned.forEach(item => (item as any)?.dispose?.());
    this.geos.clear();
    this.mats.clear();
    this.owned.length = 0;
  }
}

/* ---------------------------------------------------------------- materials */

export function powderCoat(kit: TwinKit, color: number, roughness = 0.52) {
  return kit.mat(`pc:${color}:${roughness}`, () => new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.08,
    roughness,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.9
  }));
}

export function satinDark(kit: TwinKit, color: number) {
  return kit.mat(`sd:${color}`, () => new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.32,
    roughness: 0.42,
    clearcoat: 0.4,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1
  }));
}

export function cobotShell(kit: TwinKit) {
  return kit.mat('cobot-shell', () => new THREE.MeshPhysicalMaterial({
    color: PALETTE.armWhite,
    metalness: 0.05,
    roughness: 0.3,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.1
  }));
}

export function brushedSteel(kit: TwinKit, color: number = PALETTE.railSteel) {
  return kit.mat(`bs:${color}`, () => new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.92,
    roughness: 0.34,
    envMapIntensity: 1.1
  }));
}

export function glossPlastic(kit: TwinKit, color: number) {
  return kit.mat(`gp:${color}`, () => new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0,
    roughness: 0.28,
    clearcoat: 0.5,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1
  }));
}

export function rubber(kit: TwinKit, color: number = PALETTE.wheelRubber) {
  return kit.mat(`rb:${color}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.92, envMapIntensity: 0.5 }));
}

export function smokedGlass(kit: TwinKit, color: number = PALETTE.smokedGlass, opacity = 0.78) {
  return kit.mat(`sg:${color}:${opacity}`, () => new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity,
    envMapIntensity: 1.4
  }));
}

export function emissive(kit: TwinKit, color: number, intensity: number) {
  return kit.mat(`em:${color}:${intensity}`, () => new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    metalness: 0,
    roughness: 0.3,
    toneMapped: false
  }));
}

/** 中低精度 LOD 共用的轻量材质（不带清漆，开销小）。 */
export function lite(kit: TwinKit, color: number, roughness = 0.5, metalness = 0.1) {
  return kit.mat(`lt:${color}:${roughness}:${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
}

/* ---------------------------------------------------------------- mesh helpers */

export function addMesh(parent: any, geometry: any, material: any, options: MeshOptions = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  if (options.name) mesh.name = options.name;
  if (options.position) mesh.position.set(...options.position);
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.scale) mesh.scale.set(...options.scale);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

/**
 * 把一组静态零件按材质合并成少数几个网格。
 * 合并后的几何缓存在工具包里，所有车辆共用，所以 76 台车的静态车体只有几次绘制。
 */
export class Assembly {
  private buckets = new Map<any, any[]>();
  private tmp = new THREE.Object3D();

  add(geometry: any, material: any, options: MeshOptions = {}) {
    const clone = geometry.index ? geometry.clone().toNonIndexed() : geometry.clone();
    const t = this.tmp;
    t.position.set(...(options.position ?? [0, 0, 0]));
    t.rotation.set(...(options.rotation ?? [0, 0, 0]));
    t.scale.set(...(options.scale ?? [1, 1, 1]));
    t.updateMatrix();
    clone.applyMatrix4(t.matrix);
    const list = this.buckets.get(material) ?? [];
    list.push(clone);
    this.buckets.set(material, list);
  }

  /** 返回 [几何, 材质] 对；调用方用同一份几何创建任意多个网格。 */
  build(kit: TwinKit): Array<{ geometry: any; material: any }> {
    const out: Array<{ geometry: any; material: any }> = [];
    this.buckets.forEach((list, material) => {
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      list.forEach(g => {
        if (g !== merged) g.dispose();
      });
      if (merged) out.push({ geometry: kit.own(merged), material });
    });
    this.buckets.clear();
    return out;
  }
}

/** 给几何写入顶点色（用于单次绘制的远景外形）。 */
export function paintGeometry(geometry: any, color: number) {
  const count = geometry.getAttribute('position').count;
  const array = new Float32Array(count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i += 1) {
    array[i * 3] = c.r;
    array[i * 3 + 1] = c.g;
    array[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(array, 3));
  return geometry;
}

export function mergePainted(parts: Array<{ geometry: any; color: number; position?: [number, number, number]; rotation?: [number, number, number] }>) {
  const t = new THREE.Object3D();
  const list = parts.map(part => {
    const clone = part.geometry.index ? part.geometry.clone().toNonIndexed() : part.geometry.clone();
    if (clone.getAttribute('uv')) clone.deleteAttribute('uv');
    t.position.set(...(part.position ?? [0, 0, 0]));
    t.rotation.set(...(part.rotation ?? [0, 0, 0]));
    t.updateMatrix();
    clone.applyMatrix4(t.matrix);
    return paintGeometry(clone, part.color);
  });
  const merged = mergeGeometries(list, false);
  list.forEach(g => g.dispose());
  return merged;
}
