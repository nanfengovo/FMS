/**
 * 孪生场景的环境：IBL 环境光、跟随镜头的软阴影、洁净室环氧地坪、激光点云生成的矮隔墙。
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PALETTE, TwinKit } from './kit';

export interface SceneTheme {
  bg: number;
  floor: number;
  seam: string;
  fog: boolean;
  envIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sun: number;
  sunIntensity: number;
  fill: number;
  fillIntensity: number;
  wall: number;
  wallTop: number;
  exposure: number;
}

export function sceneTheme(dark: boolean): SceneTheme {
  return dark
    ? {
        bg: 0x0e1318,
        floor: 0x232c35,
        seam: 'rgba(120,150,170,0.20)',
        fog: true,
        envIntensity: 0.5,
        hemiSky: 0x8ea0b4,
        hemiGround: 0x10161c,
        hemiIntensity: 0.35,
        sun: 0xdbe6f2,
        sunIntensity: 1.7,
        fill: 0x8aa0b8,
        fillIntensity: 0.25,
        wall: 0x4b5a69,
        wallTop: 0x6c7e90,
        exposure: 1.0
      }
    : {
        bg: 0xe9eef3,
        floor: 0xd8e0e6,
        seam: 'rgba(95,115,130,0.20)',
        fog: true,
        envIntensity: 0.85,
        hemiSky: 0xffffff,
        hemiGround: 0xcfd8e0,
        hemiIntensity: 0.4,
        sun: 0xffffff,
        sunIntensity: 2.1,
        fill: 0xe7eef6,
        fillIntensity: 0.3,
        wall: 0xb4bfc9,
        wallTop: 0xdce3ea,
        exposure: 1.0
      };
}

/** 洁净室环氧地坪贴图：每 0.6 m 一条接缝，重复平铺。 */
function floorTexture(kit: TwinKit, seam: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    // 极轻的涂层起伏，避免大面积纯色
    for (let i = 0; i < 70; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 40 + Math.random() * 90;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.10)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = seam;
    ctx.lineWidth = 3;
    ctx.beginPath();
    // 贴图覆盖 2 x 2 块地砖（1.2 m），接缝在 0、256 和边缘
    [1, 256, 511].forEach(p => {
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
    });
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return kit.own(texture);
}

/** 光照与阴影装置。 */
export class SceneRig {
  readonly ambient: any;
  readonly hemi: any;
  readonly sun: any;
  readonly fill: any;
  private env: any = null;
  private floorMat: any;
  private floorTex: any = null;
  private theme: SceneTheme;
  shadowsOn = true;

  constructor(
    private scene: any,
    private renderer: any,
    private kit: TwinKit,
    dark: boolean
  ) {
    this.theme = sceneTheme(dark);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.0);
    this.hemi = new THREE.HemisphereLight(this.theme.hemiSky, this.theme.hemiGround, this.theme.hemiIntensity);
    this.sun = new THREE.DirectionalLight(this.theme.sun, this.theme.sunIntensity);
    this.sun.position.set(28, 64, 22);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.radius = 2;
    this.fill = new THREE.DirectionalLight(this.theme.fill, this.theme.fillIntensity);
    this.fill.position.set(-26, 34, -16);
    scene.add(this.ambient, this.hemi, this.sun, this.sun.target, this.fill);

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = this.theme.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = this.env;
    scene.environmentIntensity = this.theme.envIntensity;

    this.floorMat = new THREE.MeshStandardMaterial({
      color: this.theme.floor,
      roughness: 0.5,
      metalness: 0.02,
      envMapIntensity: 0.45
    });
  }

  /** 地坪：单位平面，外部按地图尺寸缩放；贴图按 1.2 m 一块地砖重复。 */
  createFloor(size: number) {
    this.floorTex?.dispose?.();
    this.floorTex = floorTexture(this.kit, this.theme.seam);
    this.floorTex.repeat.set(size / 1.2, size / 1.2);
    this.floorMat.map = this.floorTex;
    this.floorMat.needsUpdate = true;
    const mesh = new THREE.Mesh(this.kit.geo('floor-plane', () => new THREE.PlaneGeometry(1, 1)), this.floorMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** 地图尺寸变化后调整地砖重复次数，保持每块砖 0.6 m。 */
  resizeFloor(size: number) {
    if (!this.floorTex) return;
    this.floorTex.repeat.set(size / 1.2, size / 1.2);
  }

  setTheme(dark: boolean) {
    this.theme = sceneTheme(dark);
    const t = this.theme;
    this.hemi.color.setHex(t.hemiSky);
    this.hemi.groundColor.setHex(t.hemiGround);
    this.hemi.intensity = t.hemiIntensity;
    this.sun.color.setHex(t.sun);
    this.sun.intensity = t.sunIntensity;
    this.fill.color.setHex(t.fill);
    this.fill.intensity = t.fillIntensity;
    this.scene.environmentIntensity = t.envIntensity;
    this.renderer.toneMappingExposure = t.exposure;
    this.floorMat.color.setHex(t.floor);
    if (this.floorTex) {
      this.floorTex.dispose?.();
      const repeat = this.floorTex.repeat.clone();
      this.floorTex = floorTexture(this.kit, t.seam);
      this.floorTex.repeat.copy(repeat);
      this.floorMat.map = this.floorTex;
      this.floorMat.needsUpdate = true;
    }
  }

  get current() {
    return this.theme;
  }

  /** 让阴影相机罩住当前注视点附近，近处清晰，远景（车很小）时直接关掉阴影省开销。 */
  followTarget(target: any, distance: number) {
    const shadows = distance < 90;
    if (shadows !== this.shadowsOn) {
      this.shadowsOn = shadows;
      this.sun.castShadow = shadows;
    }
    if (!shadows) return;
    const half = THREE.MathUtils.clamp(distance * 0.5, 4, 36);
    const cam = this.sun.shadow.camera;
    if (Math.abs(cam.right - half) > 1) {
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.near = 1;
      cam.far = 180;
      cam.updateProjectionMatrix();
    }
    // 吸附得粗一点：鼠标小幅转动时阴影贴图不跟着每一像素重铺，避免表面闪马赛克
    const snap = Math.max(0.08, (half * 2) / 512);
    const sx = Math.round(target.x / snap) * snap;
    const sz = Math.round(target.z / snap) * snap;
    if (Math.abs(this.sun.target.position.x - sx) < 1e-4 && Math.abs(this.sun.target.position.z - sz) < 1e-4) return;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx + 28, 64, sz + 22);
    this.sun.target.updateMatrixWorld();
  }

  dispose() {
    this.env?.dispose?.();
    this.floorMat.dispose();
    this.floorTex?.dispose?.();
    this.scene.environment = null;
    this.scene.remove(this.ambient, this.hemi, this.sun, this.sun.target, this.fill);
  }
}

/**
 * 由激光点云生成矮隔墙。格子要连成一段才算墙：
 * 零散的两三格拉高后会变成通道里的孤立灰柱，那种直接丢掉。
 * 至少 12 格、长边达到 2 米，才保留。
 */
export function buildLidarWalls(points: Array<{ x: number; y: number }>, theme: SceneTheme, cell = 0.25, minHits = 3, height = 1.1) {
  if (!points.length) return null;
  const counts = new Map<number, number>();
  // 坐标可能为负：加偏移后再编码，保证解码时不丢符号
  const OFFSET = 100000;
  const cols = 2 * OFFSET;
  const keyOf = (ix: number, iy: number) => (ix + OFFSET) * cols + (iy + OFFSET);
  for (const p of points) {
    const ix = Math.floor(p.x / cell);
    const iy = Math.floor(p.y / cell);
    const key = keyOf(ix, iy);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const cells: Array<[number, number]> = [];
  counts.forEach((hits, key) => {
    if (hits < minHits) return;
    const kx = Math.floor(key / cols);
    const ky = key - kx * cols;
    cells.push([kx - OFFSET, ky - OFFSET]);
  });
  if (!cells.length) return null;
  const present = new Set(cells.map(([ix, iy]) => keyOf(ix, iy)));
  const kept = keepWallRuns(cells, present, keyOf);
  if (!kept.length) return null;
  const geometry = new THREE.BoxGeometry(cell, height, cell);
  geometry.translate(0, height / 2, 0);
  const material = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82, metalness: 0.02, transparent: true, opacity: 0.9 });
  const mesh = new THREE.InstancedMesh(geometry, material, kept.length);
  const dummy = new THREE.Object3D();
  kept.forEach(([ix, iy], index) => {
    dummy.position.set((ix + 0.5) * cell, 0, (iy + 0.5) * cell);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.tone = 'wall';
  return mesh;
}

/** 只留下连成墙的格子。四连通，短于 2 米或不足 12 格的碎块不算墙。 */
function keepWallRuns(
  cells: Array<[number, number]>,
  present: Set<number>,
  keyOf: (ix: number, iy: number) => number
) {
  const minCells = 12;
  const minSpan = 8;
  const seen = new Set<number>();
  const kept: Array<[number, number]> = [];
  const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [sx, sy] of cells) {
    const start = keyOf(sx, sy);
    if (seen.has(start)) continue;
    const stack: Array<[number, number]> = [[sx, sy]];
    seen.add(start);
    const group: Array<[number, number]> = [];
    let minX = sx;
    let maxX = sx;
    let minY = sy;
    let maxY = sy;
    while (stack.length) {
      const [x, y] = stack.pop()!;
      group.push([x, y]);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        const key = keyOf(nx, ny);
        if (!present.has(key) || seen.has(key)) continue;
        seen.add(key);
        stack.push([nx, ny]);
      }
    }
    const span = Math.max(maxX - minX, maxY - minY) + 1;
    if (group.length < minCells || span < minSpan) continue;
    kept.push(...group);
  }
  return kept;
}

export { PALETTE };
