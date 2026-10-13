using Fms.Domain.Shared.Geometry;
using Fms.Domain.Vehicles;

namespace Fms.Engine;

public class VirtualAmrDynamics
{
    public void StepSimulation(VehicleAggregate vehicle, double dtSec, DateTime currentTimeUtc)
    {
        if (!vehicle.IsOnline || vehicle.IsEstop || vehicle.IsPaused)
        {
            vehicle.CurrentSpeed = 0.0;
            vehicle.CurrentAngularVelocity = 0.0;
            return;
        }

        // 处于等待中 (以仿真时钟为唯一基准)
        if (vehicle.WaitUntilTime.HasValue)
        {
            if (currentTimeUtc < vehicle.WaitUntilTime.Value)
            {
                vehicle.CurrentSpeed = 0.0;
                vehicle.CurrentAngularVelocity = 0.0;
                // 工艺动作物理进度积分：进度按工步实际时长走，机械臂动作与引擎时间一致
                if (vehicle.ActionPhase is "LiftingUp" or "PuttingDown")
                {
                    double duration = Math.Max(0.5, vehicle.ActionDurationSec > 0 ? vehicle.ActionDurationSec : 2.0);
                    vehicle.ActionProgress = Math.Min(1.0, vehicle.ActionProgress + dtSec / duration);
                    vehicle.LiftProgress = vehicle.ActionPhase == "LiftingUp"
                        ? vehicle.ActionProgress
                        : 1.0 - vehicle.ActionProgress;
                }
                return;
            }
            vehicle.WaitUntilTime = null;
            if (vehicle.ActionPhase is "LiftingUp" or "PuttingDown") vehicle.ActionProgress = 1.0;
        }

        // 充电状态真实处理 (BMS 快充闭环)
        if (vehicle.Status == Domain.Shared.Enums.VehicleStatus.Charging)
        {
            vehicle.CurrentSpeed = 0.0;
            vehicle.CurrentAngularVelocity = 0.0;
            vehicle.Bms.Charge(dtSec);
            return;
        }

        // 沿规划采样点轨迹行进
        if (vehicle.TrajectoryPoints.Count == 0 || vehicle.CurrentTrajectoryIndex >= vehicle.TrajectoryPoints.Count)
        {
            vehicle.CurrentSpeed = 0.0;
            vehicle.CurrentAngularVelocity = 0.0;
            if (vehicle.Status == Domain.Shared.Enums.VehicleStatus.Running)
            {
                vehicle.Status = Domain.Shared.Enums.VehicleStatus.Idle;
            }
            return;
        }

        var currentPos = vehicle.Pose.Position;
        int ptsCount = vehicle.TrajectoryPoints.Count;

        // 若刚开始 (index == 0) 且车辆已经非常接近起点且存在下一段，直接对准首个路径段
        if (vehicle.CurrentTrajectoryIndex == 0 && ptsCount > 1)
        {
            double distToFirst = currentPos.DistanceTo(vehicle.TrajectoryPoints[0]);
            if (distToFirst < 0.15)
            {
                vehicle.CurrentTrajectoryIndex = 1;
            }
        }

        if (vehicle.CurrentTrajectoryIndex >= ptsCount)
        {
            vehicle.CurrentSpeed = 0.0;
            vehicle.CurrentAngularVelocity = 0.0;
            vehicle.Status = Domain.Shared.Enums.VehicleStatus.Idle;
            vehicle.IsMovingBackward = false;
            return;
        }

        var targetPoint = vehicle.TrajectoryPoints[vehicle.CurrentTrajectoryIndex];
        var prevWaypoint = vehicle.CurrentTrajectoryIndex > 0
            ? vehicle.TrajectoryPoints[vehicle.CurrentTrajectoryIndex - 1]
            : currentPos;

        // 检查倒车标志
        bool isBackward = false;
        if (vehicle.TrajectoryBackwardFlags != null &&
            vehicle.CurrentTrajectoryIndex < vehicle.TrajectoryBackwardFlags.Count)
        {
            isBackward = vehicle.TrajectoryBackwardFlags[vehicle.CurrentTrajectoryIndex];
        }
        vehicle.IsMovingBackward = isBackward;

        // ── 0. 计算剩余路径几何距离 (终点距离与当前段距离) ──
        double distToTarget = currentPos.DistanceTo(targetPoint);
        double distToEnd = distToTarget;
        for (int i = vehicle.CurrentTrajectoryIndex + 1; i < ptsCount; i++)
        {
            distToEnd += vehicle.TrajectoryPoints[i - 1].DistanceTo(vehicle.TrajectoryPoints[i]);
        }

        // 到达终点极小容差判定 (<= 3cm 且已处于最后一个航路段)：直接平稳停驻，杜绝原地抖动或自旋
        if (distToEnd <= 0.03 && vehicle.CurrentTrajectoryIndex >= ptsCount - 1)
        {
            vehicle.Pose = new Pose2D(targetPoint.X, targetPoint.Y, vehicle.Pose.ThetaRad);
            vehicle.CurrentSpeed = 0.0;
            vehicle.CurrentAngularVelocity = 0.0;
            vehicle.CurrentTrajectoryIndex = ptsCount;
            vehicle.Status = Domain.Shared.Enums.VehicleStatus.Idle;
            vehicle.IsMovingBackward = false;
            return;
        }

        // ── 1. 动态前瞻切线与斯坦利 (Stanley) 横向误差闭环解算 ──
        double lookaheadDist = Math.Clamp(0.30 + 0.40 * vehicle.CurrentSpeed, 0.30, 1.20);
        var lookaheadPoint = FindLookaheadPoint(vehicle.TrajectoryPoints, vehicle.CurrentTrajectoryIndex, currentPos, lookaheadDist);

        double segDx = targetPoint.X - prevWaypoint.X;
        double segDy = targetPoint.Y - prevWaypoint.Y;
        double segLen = Math.Sqrt(segDx * segDx + segDy * segDy);
        double segTangent = segLen > 1e-6 ? Math.Atan2(segDy, segDx) : vehicle.Pose.ThetaRad;

        double pathDx = lookaheadPoint.X - currentPos.X;
        double pathDy = lookaheadPoint.Y - currentPos.Y;
        double lookaheadDistSq = pathDx * pathDx + pathDy * pathDy;

        double pathTangentTheta;
        // 关键防打转算法 (Heading Lock)：
        // 当靠近目标点 (前瞻向量长度 < 0.15m) 或前瞻矢量与当前段前进方向反向投影时，
        // 严格锁定当前段标称切线，彻底防止 atan2(dy, dx) 因终点微过冲产生 180 度航向反向跳跃导致原地莫名打转！
        if (lookaheadDistSq >= 0.0225 && (segLen < 1e-6 || (pathDx * segDx + pathDy * segDy) >= 0))
        {
            pathTangentTheta = Math.Atan2(pathDy, pathDx);
        }
        else
        {
            pathTangentTheta = segTangent;
        }

        // 斯坦利横向误差补偿 (Signed Cross-track Error Correction)
        // 计算当前位置相对于正在跟踪的有向线段 prevWaypoint -> targetPoint 的带符号横向偏差 (左正右负)
        double crossTrackErr = ComputeCrossTrackError(currentPos, prevWaypoint, targetPoint);
        double kStanley = 1.2;
        double vSoft = 0.35;
        double stanleyCorrection = Math.Atan2(kStanley * crossTrackErr, vehicle.CurrentSpeed + vSoft);

        // 进站与末端平滑衰减 (Goal Approach Attenuation)：在终点前 0.35m 内线性衰减横向修正量，防止停车微抖动
        if (distToEnd < 0.35)
        {
            stanleyCorrection *= Math.Clamp(distToEnd / 0.35, 0.0, 1.0);
        }

        // 严格遵循 Stanley 控制律负反馈原则:
        // 当 crossTrackErr > 0 (车在路径左侧) 时，stanleyCorrection > 0，目标航向应向右偏转 (减去偏差角) 以引导车辆驶回中线！
        // 倒车时车尾朝向切线向量，车头反向 PI 弧度，同样遵循负反馈减法
        double targetTheta = isBackward
            ? Pose2D.NormalizeAngle(pathTangentTheta + Math.PI - stanleyCorrection)
            : Pose2D.NormalizeAngle(pathTangentTheta - stanleyCorrection);

        // ── 2. 非完整约束 (Unicycle Kinematics) 与 C1 平滑转向调制 ──
        double currentTheta = vehicle.Pose.ThetaRad;
        double deltaTheta = Pose2D.NormalizeAngle(targetTheta - currentTheta);
        double absDelta = Math.Abs(deltaTheta);

        // 消除蟹行 (Anti-Crab-Walking) 平滑调制:
        // 当偏差 >= 45° (PI/4) 时，线速度严格为 0，完全原地自旋，杜绝非完整约束横向漂移与蟹行
        // 当偏差 < 45° 时，采用三次 Hermite smoothstep 曲线平滑加速至 1.0，保证加速度一阶连续
        double headingAlignmentFactor;
        if (absDelta >= Math.PI / 4.0)
        {
            headingAlignmentFactor = 0.0;
        }
        else
        {
            double u = 1.0 - absDelta / (Math.PI / 4.0);
            headingAlignmentFactor = u * u * (3.0 - 2.0 * u);
        }

        // ── 3. 连续平滑角速度解算 (控制理论边界层 + 物理加速度与角速度约束) ──
        double maxAngularSpeed = vehicle.Kinematics.MaxAngularSpeed;
        double maxAngularAcc = 3.5; // rad/s^2 物理角加速度约束

        // 采用线性边界层控制 (Boundary Layer Control)，根除 sqrt(2*a*delta) 在零点处增益无穷大致使高频抖动 (Chatter) 的顽疾
        double targetOmega;
        if (absDelta < 0.003) // 约 0.17° 死区：精确锁定航向，角速度归零
        {
            targetOmega = 0.0;
        }
        else if (absDelta < 0.08) // 线性过渡层 (~4.6°)：平滑比例阻尼制动
        {
            double Kp = Math.Sqrt(2.0 * maxAngularAcc / 0.08);
            targetOmega = Math.Sign(deltaTheta) * Math.Min(maxAngularSpeed, Kp * absDelta);
        }
        else
        {
            targetOmega = Math.Sign(deltaTheta) * Math.Min(maxAngularSpeed, Math.Sqrt(2.0 * maxAngularAcc * absDelta));
        }

        // 180° 反向掉头防死锁振荡：当航向恰好正对车尾时，维持当前角速度旋转方向，防止顺逆时针随机跳跃
        if (Math.Abs(absDelta - Math.PI) < 0.08)
        {
            if (Math.Abs(vehicle.CurrentAngularVelocity) > 0.01)
            {
                targetOmega = Math.Sign(vehicle.CurrentAngularVelocity) * Math.Abs(targetOmega);
            }
            else
            {
                // 静止启动时严格单向决策 (优先正向旋转)，杜绝因浮点微小扰动在 +PI 与 -PI 之间振荡
                targetOmega = (deltaTheta >= 0 ? 1.0 : -1.0) * Math.Abs(targetOmega);
            }
        }

        double maxOmegaDelta = maxAngularAcc * dtSec;
        double nextOmega = Math.Clamp(targetOmega, vehicle.CurrentAngularVelocity - maxOmegaDelta, vehicle.CurrentAngularVelocity + maxOmegaDelta);
        nextOmega = Math.Clamp(nextOmega, -maxAngularSpeed, maxAngularSpeed);

        double rotStep = nextOmega * dtSec;
        if (Math.Abs(rotStep) > absDelta)
        {
            rotStep = deltaTheta;
            nextOmega = dtSec > 0 ? rotStep / dtSec : 0.0;
        }
        double newTheta = Pose2D.NormalizeAngle(currentTheta + rotStep);
        vehicle.CurrentAngularVelocity = nextOmega;

        // ── 4. 动力学速度规划：前瞻弯道离心力限速 + 锐角转向预判减速 + 终点制动 ──
        double aDec = Math.Max(0.5, vehicle.Kinematics.Deceleration);
        double maxAllowedSpeed = vehicle.Kinematics.MaxSpeed;

        double distAcc = distToTarget;

        // 检查当前路标点 B 是否为需要停车自旋的锐角拐角 (折角 >= 30 度)
        if (vehicle.CurrentTrajectoryIndex < ptsCount - 1)
        {
            double thCurr = Math.Atan2(targetPoint.Y - prevWaypoint.Y, targetPoint.X - prevWaypoint.X);
            var nextPt = vehicle.TrajectoryPoints[vehicle.CurrentTrajectoryIndex + 1];
            double thNext = Math.Atan2(nextPt.Y - targetPoint.Y, nextPt.X - targetPoint.X);
            double turnAngle = Math.Abs(Pose2D.NormalizeAngle(thNext - thCurr));
            if (turnAngle >= Math.PI / 6.0) // >= 30 度
            {
                // 到达拐弯点前必须减速至停车自旋初速
                double maxTurnEntrySpeed = Math.Sqrt(2.0 * aDec * Math.Max(0.01, distAcc));
                maxAllowedSpeed = Math.Min(maxAllowedSpeed, maxTurnEntrySpeed);
            }
        }

        // 向前遍历未来路径点 (前瞻范围 up to 10m / 50 点)，提前制动进入弯道与后续拐点
        for (int i = vehicle.CurrentTrajectoryIndex + 1; i < ptsCount; i++)
        {
            var pPrev = vehicle.TrajectoryPoints[i - 1];
            var pCurr = vehicle.TrajectoryPoints[i];
            distAcc += pPrev.DistanceTo(pCurr);

            // 1. 曲率离心限速前瞻: v <= sqrt(v_curve^2 + 2 * a_dec * s)
            double curKappa = ComputeLocalCurvature(vehicle.TrajectoryPoints, i);
            if (curKappa > 0.05)
            {
                double vCurveSafe = Math.Sqrt(0.85 / curKappa);
                double vLookaheadLimit = Math.Sqrt(vCurveSafe * vCurveSafe + 2.0 * aDec * distAcc);
                maxAllowedSpeed = Math.Min(maxAllowedSpeed, vLookaheadLimit);
            }

            // 2. 拐角预判减速: 若未来出现 sharp turn，提前按制动曲线降速
            if (i < ptsCount - 1)
            {
                var pNext = vehicle.TrajectoryPoints[i + 1];
                double th1 = Math.Atan2(pCurr.Y - pPrev.Y, pCurr.X - pPrev.X);
                double th2 = Math.Atan2(pNext.Y - pCurr.Y, pNext.X - pCurr.X);
                double turnDiff = Math.Abs(Pose2D.NormalizeAngle(th2 - th1));
                if (turnDiff >= Math.PI / 6.0)
                {
                    double vTurnLimit = Math.Sqrt(2.0 * aDec * Math.Max(0.01, distAcc));
                    maxAllowedSpeed = Math.Min(maxAllowedSpeed, vTurnLimit);
                }
            }

            if (distAcc > 8.0) break; // 超过 8 米无需继续过度前瞻
        }

        // 终点制动限速: v <= sqrt(2 * a_dec * distToEnd)
        double maxBrakingSpeed = distToEnd > 0.01
            ? Math.Sqrt(2.0 * aDec * distToEnd)
            : 0.0;

        double targetSpeed = maxAllowedSpeed * headingAlignmentFactor;
        targetSpeed = Math.Min(targetSpeed, maxBrakingSpeed);

        if (vehicle.CarFollowingTargetSpeed.HasValue)
        {
            targetSpeed = Math.Min(targetSpeed, vehicle.CarFollowingTargetSpeed.Value);
        }

        // 当朝向基本对齐且未到终点时，保证蠕行下限，避免因渐近线永远停不到终点
        if (distToEnd > 0.05 && headingAlignmentFactor > 0.3)
        {
            targetSpeed = Math.Max(0.12, targetSpeed);
        }

        // 若当前航向偏角过大 (>= 45度)，在线速度规划上严格强制为 0
        if (absDelta >= Math.PI / 4.0)
        {
            targetSpeed = 0.0;
        }

        // 动力学平滑加减速积分 (符合加速度与 Jerk 物理限制)
        if (vehicle.CurrentSpeed < targetSpeed)
        {
            vehicle.CurrentSpeed = Math.Min(targetSpeed, vehicle.CurrentSpeed + vehicle.Kinematics.Acceleration * dtSec);
        }
        else if (vehicle.CurrentSpeed > targetSpeed)
        {
            // 在大角度转弯或需要紧急降速时，采用物理制动力度
            double decRate = absDelta >= Math.PI / 4.0 ? Math.Max(aDec, 2.5) : aDec;
            vehicle.CurrentSpeed = Math.Max(targetSpeed, vehicle.CurrentSpeed - decRate * dtSec);
        }

        // ── 5. 非完整约束移动步长积分与真实斯坦利轨迹跟踪推进 ──
        double remainingMoveDist = vehicle.CurrentSpeed * dtSec;
        double actualMovedDist = 0.0;

        // 若航向偏差 >= 45 度，车辆严禁向前位移（彻底杜绝蟹行现象）
        if (absDelta >= Math.PI / 4.0)
        {
            remainingMoveDist = 0.0;
        }

        while (remainingMoveDist > 0 && vehicle.CurrentTrajectoryIndex < ptsCount)
        {
            targetPoint = vehicle.TrajectoryPoints[vehicle.CurrentTrajectoryIndex];
            prevWaypoint = vehicle.CurrentTrajectoryIndex > 0
                ? vehicle.TrajectoryPoints[vehicle.CurrentTrajectoryIndex - 1]
                : currentPos;

            segDx = targetPoint.X - prevWaypoint.X;
            segDy = targetPoint.Y - prevWaypoint.Y;
            segLen = Math.Sqrt(segDx * segDx + segDy * segDy);

            if (segLen < 1e-5)
            {
                vehicle.CurrentTrajectoryIndex++;
                continue;
            }

            // 计算当前点在段上的投影比例与纵向剩余距离
            double projT = ((currentPos.X - prevWaypoint.X) * segDx + (currentPos.Y - prevWaypoint.Y) * segDy) / (segLen * segLen);
            double distAlongSeg = (1.0 - projT) * segLen;

            if (distAlongSeg <= remainingMoveDist)
            {
                // 到达/越过当前段终点
                actualMovedDist += Math.Max(0.0, distAlongSeg);
                remainingMoveDist -= Math.Max(0.0, distAlongSeg);
                currentPos = targetPoint;
                vehicle.CurrentTrajectoryIndex++;

                if (vehicle.CurrentTrajectoryIndex >= ptsCount)
                {
                    vehicle.CurrentSpeed = 0.0;
                    vehicle.CurrentAngularVelocity = 0.0;
                    vehicle.Status = Domain.Shared.Enums.VehicleStatus.Idle;
                    vehicle.IsMovingBackward = false;
                    break;
                }

                // 检查进入下一段是否存在大角度拐角，若存在则当前步终止平移，等待下一周期自旋
                var nextTarget = vehicle.TrajectoryPoints[vehicle.CurrentTrajectoryIndex];
                double nextDx = nextTarget.X - targetPoint.X;
                double nextDy = nextTarget.Y - targetPoint.Y;
                double nextSegTheta = Math.Atan2(nextDy, nextDx);
                double currSegTheta = Math.Atan2(segDy, segDx);
                if (Math.Abs(Pose2D.NormalizeAngle(nextSegTheta - currSegTheta)) >= Math.PI / 6.0)
                {
                    vehicle.CurrentSpeed = 0.0;
                    remainingMoveDist = 0.0;
                    break;
                }
            }
            else
            {
                // 沿当前线段前移，并以斯坦利控制律连续收敛横向偏差
                double stepAlong = remainingMoveDist;
                double newT = Math.Clamp(projT + stepAlong / segLen, 0.0, 1.0);
                var centerlinePt = new Point2D(prevWaypoint.X + newT * segDx, prevWaypoint.Y + newT * segDy);

                // 带符号横向偏差更新：根据当前航向与斯坦利转向角收敛
                double currentLat = ComputeCrossTrackError(currentPos, prevWaypoint, targetPoint);
                double newLat = currentLat * Math.Exp(-stepAlong * (kStanley / (vehicle.CurrentSpeed + vSoft)));

                // 垂线单位法向量
                double nx = -segDy / segLen;
                double ny = segDx / segLen;

                currentPos = new Point2D(centerlinePt.X + nx * newLat, centerlinePt.Y + ny * newLat);
                actualMovedDist += remainingMoveDist;
                remainingMoveDist = 0.0;
                break;
            }
        }

        vehicle.Pose = new Pose2D(currentPos.X, currentPos.Y, newTheta);

        // 更新电量与里程
        vehicle.Bms.Consume(actualMovedDist, dtSec);
    }

    /// <summary>
    /// 沿轨迹折线计算前瞻距离处的平滑前瞻目标点
    /// </summary>
    private static Point2D FindLookaheadPoint(IReadOnlyList<Point2D> pts, int startIndex, Point2D currentPos, double lookaheadDist)
    {
        if (pts.Count == 0) return currentPos;
        if (startIndex >= pts.Count - 1) return pts[^1];

        double acc = 0.0;
        var prev = currentPos;

        for (int i = startIndex; i < pts.Count; i++)
        {
            var next = pts[i];
            double segLen = prev.DistanceTo(next);
            if (acc + segLen >= lookaheadDist)
            {
                double remain = lookaheadDist - acc;
                double t = segLen > 1e-6 ? remain / segLen : 0.0;
                return Point2D.Lerp(prev, next, Math.Clamp(t, 0.0, 1.0));
            }
            acc += segLen;
            prev = next;
        }

        return pts[^1];
    }

    /// <summary>
    /// 计算车身点相对于线段 AB 的带符号横向偏差 (左正右负)
    /// </summary>
    private static double ComputeCrossTrackError(Point2D p, Point2D a, Point2D b)
    {
        double dx = b.X - a.X;
        double dy = b.Y - a.Y;
        double len = Math.Sqrt(dx * dx + dy * dy);
        if (len < 1e-6) return 0.0;

        // 叉积 (dx * (p.Y - a.Y) - dy * (p.X - a.X)) / len
        return (dx * (p.Y - a.Y) - dy * (p.X - a.X)) / len;
    }

    /// <summary>
    /// 估算当前轨迹采样点处的 Menger 离散曲率
    /// </summary>
    private static double ComputeLocalCurvature(IReadOnlyList<Point2D> pts, int index)
    {
        if (pts.Count < 3 || index <= 0 || index >= pts.Count - 1) return 0.0;

        var p0 = pts[index - 1];
        var p1 = pts[index];
        var p2 = pts[index + 1];

        double d01 = p0.DistanceTo(p1);
        double d12 = p1.DistanceTo(p2);
        double d02 = p0.DistanceTo(p2);

        double denom = d01 * d12 * d02;
        if (denom < 1e-6) return 0.0;

        double cross = Math.Abs((p1.X - p0.X) * (p2.Y - p0.Y) - (p1.Y - p0.Y) * (p2.X - p0.X));
        return (2.0 * cross) / denom;
    }
}
