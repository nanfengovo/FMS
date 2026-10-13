/**
 * 地图坐标 (x 向东, y 向北) 到三维场景 (x, z) 的统一换算。
 *
 * 场景取 z = -y，保证从南向北看过去的方向与 2D 地图一致（不是镜像），
 * 车辆左侧（局部 -Z）与地图上的左侧一致，设备按车头朝向摆放时左右才不会反。
 */
export const worldX = (x: number) => x;
export const worldZ = (y: number) => -y;
/** 车头朝向（地图系，逆时针为正）-> 绕 Y 轴的偏航角。 */
export const worldYaw = (thetaRad: number) => thetaRad;

/** 车辆局部坐标 (lx, lz) 转世界水平坐标，yaw 为车辆偏航。 */
export function localToWorld(px: number, pz: number, yaw: number, lx: number, lz: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: px + lx * c + lz * s, z: pz - lx * s + lz * c };
}
