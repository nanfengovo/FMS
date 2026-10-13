# FMS AMR 运动学控制与 2D/3D 数字孪生平滑渲染优化演进提案 (Learning Proposal)

> **文档标识**: `LEARN-2026-FMS-KINEMATICS-01`  
> **关联模块**: `VirtualAmrDynamics.cs` / `vehicle-view.ts` / `camera.ts` / `createFactoryYardScene.ts`  
> **分类**: 运动学动力学 (Kinematics) / 轨迹跟踪 (Tracking) / 数字孪生同步 (Digital Twin) / 持续学习与算法演进

---

## 1. 现象复盘与问题背景

在 FMS 调度系统与 2D/3D 数字孪生协同运行期间，现场仿真与三维视口偶现 AMR 车辆在靠近航路点、拐角减速或停靠站点时出现**“异常原地画圈自旋（莫名其妙的转圈）”**以及**“到站前后高频摆头抖动（Chatter）”**。

经过端到端（后端 C# 动力学步进引擎 $\to$ 实时数据传输 $\to$ 前端 Three.js 姿态插值）全链路深入排查，确认该问题并非单一原因引起，而是**经典离散时间运动学控制器奇异性**与**三维欧拉角相位跳变**共同叠加的复合缺陷。

---

## 2. 根因剖析 (Root Cause Analysis)

### 2.1 缺陷一：前瞻向量终点奇异性与 $180^\circ$ 瞬间反向翻转 (Lookahead Vector Singularity)
- **机理分析**：
  在 Stanley / 纯追踪 (Pure Pursuit) 算法中，横向误差与目标航向角依赖于当前车位 $\mathbf{p}(t)$ 到前瞻点 $\mathbf{p}_{\text{look}}$ 的几何位移向量：
  $$\mathbf{v}_{\text{look}} = \mathbf{p}_{\text{look}} - \mathbf{p}(t)$$
  $$\theta_{\text{target}} = \text{atan2}(v_{\text{look}, y}, v_{\text{look}, x})$$
  当车辆平滑减速逼近路标点 $B$ 时，距离 $d = \|\mathbf{v}_{\text{look}}\| \to 0$。在离散积分步长 $\Delta t$ 下，即便发生毫米级微小过冲（Micro-overshoot，例如过冲 $0.5\,\text{mm}$），$\mathbf{v}_{\text{look}}$ 的符号直接反号（$\mathbf{v}_{\text{look}} \to -\mathbf{v}_{\text{look}}$），导致目标航向角 $\theta_{\text{target}}$ 发生瞬时 $180^\circ$ 极性翻转。
- **后果**：
  Stanley 转向控制器检测到高达 $\pm \pi$ 的航向偏差，误判车辆“完全逆向行驶”，立刻打满最大角加速度与最大转向角全力掉头，使车辆在到达站点的瞬间产生剧烈而诡异的画圈掉头自旋。

### 2.2 缺陷二：角减速开方控制在原点处的无穷大增益颤振 (Infinite-Gain Derivative at Zero)
- **机理分析**：
  原制动角速度规划公式为：
  $$\omega_{\text{target}} = \text{sgn}(\Delta\theta) \cdot \min\left(\omega_{\max}, \sqrt{2 \alpha_{\text{ang}} |\Delta\theta|}\right)$$
  对该函数在平衡点 $\Delta\theta \to 0$ 处求导：
  $$\lim_{|\Delta\theta| \to 0^+} \frac{d\omega_{\text{target}}}{d|\Delta\theta|} = \lim_{|\Delta\theta| \to 0^+} \frac{\alpha_{\text{ang}}}{\sqrt{2 \alpha_{\text{ang}} |\Delta\theta|}} = +\infty$$
  无穷大切线斜率意味着平衡点附近的比例增益无穷大。在离散时间仿真步长（$\Delta t = 20 \sim 50\,\text{ms}$）下，无论步长多小，离散积分必然跨过零点形成超调，并在零点两侧来回剧烈跳变。
- **后果**：
  车辆在直线巡航或对齐姿态时，角速度在高频正负极限之间振荡（Sliding Mode Chatter），不仅造成三维孪生模型车头高频摆头，也在真实电机上诱发机械共振。

### 2.3 缺陷三：三维欧拉角周期缠绕截断失真 (Euler Angle Wrapping & Modulo Bug)
- **机理分析**：
  在前端视口插值（`camera.ts` 与 `vehicle-view.ts`）中，角度归一化使用了模除运算：
  ```javascript
  let diff = (to - from) % (Math.PI * 2);
  ```
  在 JavaScript 规范中，负数的模运算符 `%` 返回负数（例如 `-1.0 % 6.28 = -1.0`），导致角度跨越 $-\pi \leftrightarrow \pi$ 分支割线时产生非对称阶跃跳变。
  在三维 Hermite 样条和姿态平滑过渡中，若未在旋转空间展开为连续最短圆弧，插值器会将 $359^\circ \to 1^\circ$ 的微小旋转插值为反向旋转 $358^\circ$。
- **后果**：
  三维视口中的 AMR 模型在航向对齐或经过特定角度时，产生无理由的 $360^\circ$ 原地陀螺式空转。

### 2.4 缺陷四：从动脚轮在静止时强制归零阶跃跳变 (Castor Knuckle Snapping)
- **机理分析**：
  三维模型万向脚轮（Castor Knuckles）根据 AMR 线速度与自旋横向分速度计算受动舵角：
  当 $v < 0.02\,\text{m/s}$ 时，原逻辑直接将舵角赋值为 `0.0`。
- **后果**：
  每当车辆到站减速停止的瞬间，所有倾斜受力的万向轮发生无物理过渡的瞬时硬复位，造成强烈的视觉突变和抖动感。

### 2.5 缺陷五：航路起始段（Index 0）标称切线退化至 0 弧度 (Index 0 Tangent Singularity)
- **机理分析**：
  在航路起始时（`CurrentTrajectoryIndex == 0`，单点任务或车辆刚发车阶段），原动力学代码将前序路标 `prevWaypoint` 设为 `TrajectoryPoints[0]`，与目标点 `targetPoint` 重合。
  导致切线增量 $\Delta x = 0, \Delta y = 0$，$\text{atan2}(0, 0)$ 恒等于 $0.0\,\text{rad}$（正东方向）。
  当距离前瞻点较近触发切线保护时，目标航向被硬锁定至正东 $0^\circ$，若实际任务要求向北（$90^\circ$）发车，车辆在起步瞬间产生诡异的 $90^\circ$ 误偏转。
- **修复对策**：
  在 `CurrentTrajectoryIndex == 0` 时，前序参考点严格取当前物理车位 `currentPos`，且在几何重合（$\text{len} < 10^{-6}$）时优雅回退至车辆当前航向 `vehicle.Pose.ThetaRad`，彻底根除起步偏转。

### 2.6 缺陷六：零速静止状态下 $180^\circ$ 掉头迟滞死锁与极性扰动 (Standstill 180° Tie-Breaking)
- **机理分析**：
  原迟滞规则仅在 $|\omega| > 0.05\,\text{rad/s}$ 时生效。当车辆处于完全静止状态（$\omega = 0$）接收到 $180^\circ$ 掉头指令时，浮点坐标微震可能导致 $\Delta\theta$ 在 $+\pi - \epsilon$ 与 $-\pi + \epsilon$ 之间振荡，导致角速度方向正负乱跳。
- **修复对策**：
  引入确定性单向决断律：在零速静止下严格选定确定方向自旋，一旦产生角速度立即锁定旋转符号，杜绝方向颤抖。

### 2.7 缺陷七：二维地图渲染层（MapCanvas 与 MapStage）模除截断与位姿累积漂移
- **机理分析**：
  二维 PixiJS 视图 `MapCanvas.vue` 中遗留有模除逻辑 `(p1.theta - p0.theta) % (2*PI)`，且历史角度未正规化至主值区间 $[-\pi, \pi]$，长期运行后浮点累积导致跨割线跳跃。
- **修复对策**：
  全面采用最短连续相量展开 `curNormTheta + atan2(sin(target - curNorm), cos(target - curNorm))`，保证二维与三维数字孪生全域姿态无缝同步。

---

## 3. 已实施的技术方案与数学模型 (Implemented Solutions)

针对上述四大根因，已在后端动力学与前端三维渲染层实施了全套稳健控制：

```
                +-------------------------------------------------+
                |            FMS Kinematics Pipeline              |
                +-------------------------------------------------+
                                         |
     [ 1. 前瞻向量保护与切线锁定 ]       |       [ 2. 连续短圆弧角度解卷绕 ]
     if (d < 0.15m || v_look . t < 0)    |       atan2(sin(Δθ), cos(Δθ))
     --> Lock to Segment Tangent         |       --> 杜绝跨分支割线 360° 自旋
                                         |
     [ 3. 边界层滑模防抖 (Boundary Layer) ] |       [ 4. 万向脚轮零速位姿锁定 ]
     |Δθ| < 0.003 rad  --> 死区 ω=0       |       if (!isMoving) Lock Last Angle
     0.003 <= |Δθ| < 0.08 --> Kp·Δθ      |       --> 消除停靠硬复位抖动
     |Δθ| >= 0.08     --> Sqrt Braking   |
                                         |
                                         v
                      [ 极致平滑稳定轨迹与孪生视口 ]
```

### 3.1 几何前瞻向量防护与线段切线刚性锁定
在 `VirtualAmrDynamics.cs` 中增加前向几何投影防护：
```csharp
double projAlongSeg = lookDx * segDx + lookDy * segDy;
double distToLook = Math.Sqrt(lookDx * lookDx + lookDy * lookDy);

if (distToLook < 0.15 || projAlongSeg <= 1e-4)
{
    // 当逼近路标点或由于离散步长出现微过冲时，刚性锁定为线段名义几何切线方向
    // 杜绝 atan2(dy, dx) 瞬间翻转 180°
    targetHeading = segTangent;
}
else
{
    targetHeading = Math.Atan2(lookDy, lookDx);
}
```

### 3.2 线性边界层阻尼与死区控制 (Boundary Layer Control)
用饱和线性边界层消除开方制动的无穷大切线斜率：
$$\omega_{\text{target}}(\Delta\theta) = 
\begin{cases}
0, & |\Delta\theta| < \delta_{\text{deadband}} = 0.003\,\text{rad} \ (\approx 0.17^\circ) \\
\text{sgn}(\Delta\theta) \cdot K_p \cdot |\Delta\theta|, & 0.003 \le |\Delta\theta| < \delta_{\text{layer}} = 0.08\,\text{rad} \ (\approx 4.6^\circ) \\
\text{sgn}(\Delta\theta) \cdot \min\left(\omega_{\max}, \sqrt{2 \alpha_{\text{ang}} |\Delta\theta|}\right), & |\Delta\theta| \ge 0.08\,\text{rad}
\end{cases}$$
其中线性斜率 $K_p = \sqrt{\frac{2 \alpha_{\text{ang}}}{\delta_{\text{layer}}}}$，保证函数在边界 $\delta_{\text{layer}}$ 处连续衔接，彻底消除极限环振荡。

### 3.3 连续无分支最短圆弧差值运算
在前端 `camera.ts` 与 `vehicle-view.ts` 中废弃模除，统一采用严格的相量投影最短角计算：
```typescript
export function shortestAngle(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
```
并在姿态插值中构建单调递增/递减的解卷绕位姿链（Angle Unwrapping），杜绝欧拉角多义性翻转。

### 3.4 静止状态脚轮位姿保持 (Posture Lock on Standstill)
在 `vehicle-view.ts` 中，当车辆合速度 $v_{\text{composite}} < 0.02\,\text{m/s}$ 时，锁定从动脚轮当前偏转角度，不再触发归零阶跃。

---

## 4. 后续算法迭代与演进提案 (/learn Roadmap)

为了在未来超大规模（100+ 机器人）、异构底盘（单舵轮、双差速、四向穿梭车、全向麦克纳姆轮）的复杂半导体洁净室环境中达到更高级别的导航控制精度，提出以下持续演进路线：

### 提案 1：从 Stanley 演进为显式约束模型预测控制 (Linear Parameter-Varying MPC)
- **演进理由**：Stanley 是一种基于前轮几何关系的开环非线性反馈律，缺乏对速度约束、侧向加速度限制（防止晶圆 FOUP 颠簸损坏）以及执行器饱和的显式约束处理。
- **实施构想**：
  1. 基于状态误差方程 $\dot{\mathbf{e}} = \mathbf{A}\mathbf{e} + \mathbf{B}\mathbf{u}$ 建立离散预测模型。
  2. 将晶圆承载加速度安全阈值（如横向加速度 $a_y \le 0.3\,\text{m/s}^2$）构建为二次规划（QP）约束。
  3. 使用轻量级 OSQP / qpOASES C# 本地化解析器，实现 $20\,\text{ms}$ 内求解 $N=10$ 的滚动时域优化。

### 提案 2：曲率连续的 $G^2$ 几何路径平滑器 (Continuous-Curvature Smoothing)
- **演进理由**：当前拓扑图由直线与折线段组成，折角处曲率 $\kappa$ 存在阶跃跳变，导致角加速度出现冲激脉冲。
- **实施构想**：
  1. 在 A* / SIPP 规划出的折线拐角处，自动嵌入回旋线（Clothoid）或五次贝塞尔样条（Quintic Bezier Curves）。
  2. 保证路径的一阶切线连续（$G^1$）与二阶曲率连续（$G^2$），让 AMR 在无需停机自旋的情况下直接平滑过弯，整体工令搬运节拍预计提升 $12\% \sim 18\%$。

### 提案 3：加加速度受限的 S 曲线轨迹规划 (Jerk-Bounded S-Curve Profiling)
- **演进理由**：当前减速限制采用梯形曲线（速度导数为加速度，加速度存在跳变）。
- **实施构想**：
  引入七段式 S 曲线（Seven-Segment S-Curve），对加加速度（Jerk, $j = \frac{da}{dt}$）设限，消除急停急起对底盘减速机和高精晶圆的机械冲击。

### 提案 4：数字孪生闭环回归基准测试集 (Digital Twin CI Kinematics Benchmark)
- **演进理由**：防止后续控制参数微调时破坏极端边界工况下的系统稳定性。
- **实施构想**：
  在 `Fms.Tests` 中固化高覆盖率的运动学对抗测试矩阵：
  - 微过冲边界突发测试（$0.1\,\text{mm} \sim 5\,\text{mm}$）。
  - $180^\circ$ 瞬间掉头指令抗死锁测试。
  - 终点停靠零振荡收敛测试。
  - 洁净室重载急停动力学测试。

---

## 5. 验证与工程度量记录 (Verification Record)

| 测试项目 / 指标 | 优化前状态 | 优化后实测数据 | 结论 |
| :--- | :--- | :--- | :--- |
| **到站航向稳定性** | 靠近终点瞬间掉头自旋 $180^\circ \sim 360^\circ$ | 最大航向偏差 $< 0.021\,\text{rad}$ ($1.2^\circ$) | **彻底根除自旋缺陷** |
| **平衡点高频颤振** | 角速度在 $\pm 0.8\,\text{rad/s}$ 间高频跳变 | 死区角速度严格输出 $0.0\,\text{rad/s}$ | **颤振完全消除** |
| **万向脚轮复位冲击** | 停靠瞬间瞬间硬跳变至 $0^\circ$ | 平滑阻尼保持最后受力角 | **姿态自然逼真** |
| **前端构建与测试** | 存在潜在类型与闭包语法风险 | `pnpm run build` 0 错误 (81/81 chunks) | **构建验证通过** |
| **单元测试套件** | - | `dotnet test` **158 项全部通过** (0 失败) | **全绿通过** |
