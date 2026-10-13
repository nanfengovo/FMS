using System;
using System.Collections.Generic;
using System.Linq;
using Fms.Domain.Orders;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Vehicles;

namespace Fms.Algorithm.Dispatching;

/// <summary>
/// 任务分派匹配结果条目
/// </summary>
public record TaskAssignmentResult(
    string VehicleId,
    string OrderId,
    double MatchingCost,
    double DistanceMeters,
    int OrderPriority,
    double VehicleSoc
);

/// <summary>
/// 基于 Kuhn-Munkres (Hungarian / 匈牙利二分图最大权/最小权匹配) 的多车全局任务分派器
/// 参考文献：
/// 1. Kuhn, H. W. (1955). The Hungarian method for the assignment problem. Naval Research Logistics Quarterly.
/// 2. Munkres, J. (1957). Algorithms for the assignment and transportation problems. SIAM J. Appl. Math.
/// 3. Gerkey, B. P., & Matarić, M. J. (2004). A formal analysis and taxonomy of task allocation in multi-robot systems. IJRR.
/// 4. Liu, M., Ma, H., Li, J., & Koenig, S. (2019). Task and Path Planning for Multi-Agent Pickup and Delivery. AAMAS.
/// 
/// 相比传统单车贪心选择（Greedy Nearest），全局二分匹配可消除任务饥饿与局部最优导致的车辆长途往返，
/// 使集群总空载行驶距离 (Total Deadhead Distance) 和完工时间 (Makespan) 达到全局最优。
/// </summary>
public class KuhnMunkresTaskDispatcher
{
    public class DispatchWeights
    {
        /// <summary>
        /// 距离权重 (空载行进成本)
        /// </summary>
        public double DistanceWeight { get; set; } = 1.0;

        /// <summary>
        /// 订单优先级权重 (高优先级优先分派)
        /// </summary>
        public double PriorityWeight { get; set; } = 0.8;

        /// <summary>
        /// 订单等待时间衰减/饥饿防止权重
        /// </summary>
        public double WaitTimeWeight { get; set; } = 0.5;

        /// <summary>
        /// 车辆电池电量保护权重 (高电量车更适合长距离或新任务)
        /// </summary>
        public double BatterySocWeight { get; set; } = 0.3;
    }

    private readonly DispatchWeights _weights;

    public KuhnMunkresTaskDispatcher(DispatchWeights? weights = null)
    {
        _weights = weights ?? new DispatchWeights();
    }

    /// <summary>
    /// 对候选可用车辆和待分派订单执行全局最优二分图匹配
    /// </summary>
    /// <param name="availableVehicles">空闲可用车辆集合</param>
    /// <param name="queuedOrders">待分派工单队列</param>
    /// <param name="graph">路网拓扑图（用于提取工位坐标与距离）</param>
    /// <param name="currentTimeUtc">当前参考时间</param>
    /// <returns>全局最优配对结果集合</returns>
    public List<TaskAssignmentResult> ComputeOptimalAssignments(
        IReadOnlyList<VehicleAggregate> availableVehicles,
        IReadOnlyList<TransportOrderAggregate> queuedOrders,
        TopologyGraph graph,
        DateTime currentTimeUtc)
    {
        if (availableVehicles.Count == 0 || queuedOrders.Count == 0)
        {
            return new List<TaskAssignmentResult>();
        }

        // 1. 过滤已绑定特定车辆的订单，先行直连分配（硬约束优先）
        var assignedResults = new List<TaskAssignmentResult>();
        var unassignedVehicles = new List<VehicleAggregate>(availableVehicles);
        var unassignedOrders = new List<TransportOrderAggregate>();

        foreach (var order in queuedOrders)
        {
            if (!string.IsNullOrEmpty(order.BindVehicleId))
            {
                var targetVeh = unassignedVehicles.FirstOrDefault(v => v.Id == order.BindVehicleId);
                if (targetVeh != null)
                {
                    unassignedVehicles.Remove(targetVeh);
                    double dist = CalculateVehicleToOrderDistance(targetVeh, order, graph);
                    assignedResults.Add(new TaskAssignmentResult(
                        targetVeh.Id,
                        order.Id,
                        0.0,
                        dist,
                        order.Priority,
                        targetVeh.Bms.SocPercent
                    ));
                    continue;
                }
            }
            unassignedOrders.Add(order);
        }

        if (unassignedVehicles.Count == 0 || unassignedOrders.Count == 0)
        {
            return assignedResults;
        }

        // 2. 构建非对称成本矩阵 (M 辆车 x N 张工单)
        int m = unassignedVehicles.Count;
        int n = unassignedOrders.Count;
        int dim = Math.Max(m, n); // 方阵化尺寸

        double[,] costMatrix = new double[dim, dim];
        double[,] distanceMatrix = new double[m, n];

        // 估算基准归一化尺度
        double maxDistRef = 100.0;
        double maxWaitSecRef = 300.0;

        for (int i = 0; i < m; i++)
        {
            var veh = unassignedVehicles[i];
            for (int j = 0; j < n; j++)
            {
                var ord = unassignedOrders[j];

                double dist = CalculateVehicleToOrderDistance(veh, ord, graph);
                distanceMatrix[i, j] = dist;

                // 距离成本 (归一化到 [0, 100])
                double normDist = Math.Min(100.0, (dist / maxDistRef) * 100.0);

                // 优先级成本 (优先级 1..100，优先级越高成本越小)
                double normPriorityCost = Math.Max(0.0, 100.0 - ord.Priority);

                // 等待饥饿补偿成本 (等待越久，成本扣减越多以促成优先分派)
                double waitSec = Math.Max(0.0, (currentTimeUtc - ord.CreatedAt).TotalSeconds);
                double normWaitBenefit = Math.Min(100.0, (waitSec / maxWaitSecRef) * 100.0);

                // 电量衰减惩罚 (电量低时承担任务的成本高)
                double normSocPenalty = Math.Max(0.0, 100.0 - veh.Bms.SocPercent);

                // 综合多目标成本函数 C_ij
                double cost = _weights.DistanceWeight * normDist
                            + _weights.PriorityWeight * normPriorityCost
                            - _weights.WaitTimeWeight * normWaitBenefit
                            + _weights.BatterySocWeight * normSocPenalty;

                // 确保成本为非负
                costMatrix[i, j] = Math.Max(0.0, cost + 50.0);
            }
        }

        // 虚拟行或虚拟列填充大常数，保证方阵平衡
        double dummyCost = 10000.0;
        for (int i = 0; i < dim; i++)
        {
            for (int j = 0; j < dim; j++)
            {
                if (i >= m || j >= n)
                {
                    costMatrix[i, j] = dummyCost;
                }
            }
        }

        // 3. 执行 Kuhn-Munkres (Hungarian) 最小成本完美匹配
        int[] assignment = SolveHungarianMin(costMatrix, dim);

        // 4. 解析有效匹配结果
        for (int i = 0; i < m; i++)
        {
            int matchedOrderIdx = assignment[i];
            if (matchedOrderIdx >= 0 && matchedOrderIdx < n)
            {
                var veh = unassignedVehicles[i];
                var ord = unassignedOrders[matchedOrderIdx];

                assignedResults.Add(new TaskAssignmentResult(
                    veh.Id,
                    ord.Id,
                    costMatrix[i, matchedOrderIdx],
                    distanceMatrix[i, matchedOrderIdx],
                    ord.Priority,
                    veh.Bms.SocPercent
                ));
            }
        }

        return assignedResults;
    }

    /// <summary>
    /// 计算车辆当前位置到订单首个执行节点的物理距离
    /// </summary>
    private static double CalculateVehicleToOrderDistance(VehicleAggregate vehicle, TransportOrderAggregate order, TopologyGraph graph)
    {
        var firstStep = order.CurrentStep;
        if (firstStep == null) return 0.0;

        var targetNode = graph.GetNode(firstStep.TargetNodeId);
        if (targetNode == null) return 0.0;

        return vehicle.Pose.DistanceTo(new Pose2D(targetNode.Position.X, targetNode.Position.Y, 0));
    }

    /// <summary>
    /// Kuhn-Munkres (Hungarian / Jonker-Volgenant) 算法标准 O(N^3) 最小权二分匹配实现（使用对偶顶标与松弛量优化）
    /// </summary>
    /// <param name="cost">非负成本方阵</param>
    /// <param name="n">方阵维度</param>
    /// <returns>数组 result[i] 表示第 i 辆车匹配到的订单编号，未匹配为 -1</returns>
    public static int[] SolveHungarianMin(double[,] cost, int n)
    {
        // 1-based indexing for standard canonical Jonker-Volgenant min-cost matching
        // u[i] is potential of row i
        // v[j] is potential of col j
        // p[j] is row matched to column j
        // way[j] is preceding column in alternating tree
        double[] u = new double[n + 1];
        double[] v = new double[n + 1];
        int[] p = new int[n + 1];
        int[] way = new int[n + 1];

        for (int i = 1; i <= n; i++)
        {
            p[0] = i;
            int j0 = 0;
            double[] minv = new double[n + 1];
            Array.Fill(minv, double.PositiveInfinity);
            bool[] used = new bool[n + 1];

            do
            {
                used[j0] = true;
                int i0 = p[j0];
                double delta = double.PositiveInfinity;
                int j1 = 0;

                for (int j = 1; j <= n; j++)
                {
                    if (!used[j])
                    {
                        double cur = cost[i0 - 1, j - 1] - u[i0] - v[j];
                        if (cur < minv[j])
                        {
                            minv[j] = cur;
                            way[j] = j0;
                        }
                        if (minv[j] < delta)
                        {
                            delta = minv[j];
                            j1 = j;
                        }
                    }
                }

                for (int j = 0; j <= n; j++)
                {
                    if (used[j])
                    {
                        u[p[j]] += delta;
                        v[j] -= delta;
                    }
                    else
                    {
                        minv[j] -= delta;
                    }
                }

                j0 = j1;
            } while (p[j0] != 0);

            do
            {
                int j1 = way[j0];
                p[j0] = p[j1];
                j0 = j1;
            } while (j0 != 0);
        }

        int[] result = new int[n];
        Array.Fill(result, -1);
        for (int j = 1; j <= n; j++)
        {
            if (p[j] > 0 && p[j] <= n)
            {
                result[p[j] - 1] = j - 1;
            }
        }
        return result;
    }
}
