<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import MapCanvas from '@/components/fms/MapCanvas.vue';
import TwinViewport from '@/components/fms/TwinViewport.vue';
import FlightRecorderBar from '@/components/fms/FlightRecorderBar.vue';
import { useSimulationStore } from '@/store/modules/simulation';
import { useMapStore } from '@/store/modules/map';
import { actionPhaseLabel, nodeCaption, nodeTypeLabel, pathDirectionLabel, vehicleActivityLabel, vehicleStatusLabel } from '@/utils/fms-display';
import { fmsApi } from '@/service/api/fms';
import { resolveVehicleModelType, type AmrModelType } from '@/components/fms/twin/vehicle-view';

const simStore = useSimulationStore();
const mapStore = useMapStore();
const canvasRef = ref<any>(null);
const twinRef = ref<{ focusVehicle: (id: string | null, follow?: boolean) => void; frameOverview: () => void } | null>(null);
const sceneMode = ref<'3d' | '2d'>('3d');
const recorderOpen = ref(false);
const following = ref(false);
const togglingIgnoreResource = ref(false);
const togglingOnline = ref(false);

const vehicleModelOverrides = ref<Record<string, AmrModelType>>({});
const globalModelType = ref<'auto' | 'collaborative' | 'lifter'>('auto');

function getVehicleModelType(vehicle?: Fms.VehicleDto | null): AmrModelType {
  if (!vehicle) return 'collaborative';
  return resolveVehicleModelType(
    vehicle,
    globalModelType.value !== 'auto'
      ? globalModelType.value
      : vehicleModelOverrides.value[vehicle.id]
  );
}

function setVehicleModelType(vehicleId: string, type: AmrModelType) {
  vehicleModelOverrides.value = {
    ...vehicleModelOverrides.value,
    [vehicleId]: type
  };
}

async function toggleIgnoreResource() {
  if (!simStore.selectedVehicle) return;
  const target = !simStore.selectedVehicle.ignoreResource;
  togglingIgnoreResource.value = true;
  try {
    const data = await fmsApi.setVehicleIgnoreResource(simStore.selectedVehicle.id, target);
    if (data.success) {
      window.$message?.success(target ? '车辆已设为免占资源（人工移走，不影响全局规划调度）' : '车辆已恢复常规资源占用');
      await simStore.pollSimulationState();
    } else {
      window.$message?.error(data.error || '设置免占资源失败');
    }
  } catch (e: any) {
    window.$message?.error(e.message);
  } finally {
    togglingIgnoreResource.value = false;
  }
}

async function toggleOnline() {
  if (!simStore.selectedVehicle) return;
  const isOnline = simStore.selectedVehicle.online !== false;
  const target = !isOnline;
  togglingOnline.value = true;
  try {
    const data = await fmsApi.setVehicleOnline(simStore.selectedVehicle.id, target);
    if (data.success) {
      window.$message?.success(target ? '车辆已恢复在线状态' : '车辆已置为离线状态（释放资源拓扑占用）');
      await simStore.pollSimulationState();
    } else {
      window.$message?.error(data.error || '切换在线/离线失败');
    }
  } catch (e: any) {
    window.$message?.error(e.message);
  } finally {
    togglingOnline.value = false;
  }
}

const onboardSlots = computed(() => {
  const vehicle = simStore.selectedVehicle;
  const count = vehicle?.onboardSlotCount || 8;
  const slots = vehicle?.onboardSlots || [];
  return Array.from({ length: count }, (_, index) => slots[index] || '');
});

function lookAtSelected(follow: boolean) {
  if (follow && following.value) {
    following.value = false;
    twinRef.value?.focusVehicle(null, false);
    return;
  }
  const targetId = simStore.selectedVehicleId || simStore.vehicles[0]?.id || null;
  if (!simStore.selectedVehicleId && targetId) {
    simStore.selectedVehicleId = targetId;
  }
  following.value = follow;
  twinRef.value?.focusVehicle(targetId, follow);
}

function lookOverview() {
  following.value = false;
  twinRef.value?.frameOverview();
}

watch(
  () => simStore.selectedVehicleId,
  id => {
    if (!following.value || sceneMode.value !== '3d') return;
    if (!id) {
      following.value = false;
      twinRef.value?.focusVehicle(null, false);
      return;
    }
    twinRef.value?.focusVehicle(id, true);
  }
);

function onSelectVehicle(id: string | null) {
  simStore.selectedVehicleId = id;
}

function onSelectNode(id: string | null) {
  mapStore.selectedNodeId = id;
  if (id) mapStore.selectedPathId = null;
}

function onSelectPath(id: string | null) {
  mapStore.selectedPathId = id;
  if (id) mapStore.selectedNodeId = null;
}

function handleReplayFrame(frame: Fms.FlightRecorderFrame) {
  simStore.applyTelemetry(frame);
}

async function handleExitReplay() {
  await simStore.init();
}

async function injectFault(faultType: any) {
  if (simStore.selectedVehicle) {
    await simStore.injectFault(simStore.selectedVehicle.id, faultType);
  }
}

onMounted(async () => {
  await simStore.init();
  if (!mapStore.currentGraph) {
    await mapStore.loadCurrentMap();
  }
});
</script>

<template>
  <div class="relative h-[calc(100vh-164px)] min-h-0 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-[#0c1018] dark:shadow-2xl">
    <!-- PixiJS Map Canvas (Underlay) -->
    <div class="absolute inset-0 z-0">
      <TwinViewport
        v-if="sceneMode === '3d'"
        ref="twinRef"
        :graph="mapStore.currentGraph"
        :vehicles="simStore.vehicles"
        :orders="simStore.liveOrders"
        :mutex-zones="simStore.mutexZones"
        :point-cloud="mapStore.pointCloud"
        :raster="mapStore.raster"
        :selected-vehicle-id="simStore.selectedVehicleId"
        :selected-node-id="mapStore.selectedNodeId"
        :selected-path-id="mapStore.selectedPathId"
        :vehicle-model-types="vehicleModelOverrides"
        :global-model-type="globalModelType"
        @select-vehicle="onSelectVehicle"
        @select-node="onSelectNode"
        @select-path="onSelectPath"
        @release-follow="following = false"
      />
      <MapCanvas
        v-else
        ref="canvasRef"
        :graph="mapStore.currentGraph"
        :vehicles="simStore.vehicles"
        :orders="simStore.liveOrders"
        :mutex-zones="simStore.mutexZones"
        :point-cloud="mapStore.pointCloud"
        :raster="mapStore.raster"
        :selected-vehicle-id="simStore.selectedVehicleId"
        :selected-node-id="mapStore.selectedNodeId"
        :selected-path-id="mapStore.selectedPathId"
        :layer-visibility="mapStore.layerVisibility"
        :hud-inset="{ bottom: 96 }"
        @select-vehicle="onSelectVehicle"
        @select-node="onSelectNode"
        @select-path="onSelectPath"
      />
    </div>

    <div class="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
      <div class="pointer-events-auto flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white/90 dark:bg-[#11151f]/90 px-3 py-2 shadow-xl backdrop-blur-xl">
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white">
          <div class="i-carbon-delivery-parcel text-lg" />
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2 font-mono text-13px font-bold text-slate-900 dark:text-white">
            <span class="truncate">集群数字孪生</span>
            <span class="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
          </div>
          <div class="mt-1 flex items-center gap-1.5">
            <button class="rounded px-2 py-0.5 text-10px font-bold" :class="sceneMode === '3d' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'" @click="sceneMode = '3d'">3D</button>
            <button class="rounded px-2 py-0.5 text-10px font-bold" :class="sceneMode === '2d' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'" @click="sceneMode = '2d'">2D</button>
            <span class="text-slate-300 dark:text-slate-700">|</span>
            <select
              v-model="globalModelType"
              class="rounded bg-slate-100 dark:bg-slate-800 text-10px px-1 py-0.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer focus:outline-none font-sans"
              title="3D机型外观显示模式"
            >
              <option value="auto">外观：智能匹配车型</option>
              <option value="collaborative">外观：全协作复合</option>
              <option value="lifter">外观：全潜伏顶升</option>
            </select>
          </div>
        </div>
      </div>

      <div class="pointer-events-auto flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white/90 dark:bg-[#11151f]/90 px-4 py-2 shadow-xl backdrop-blur-xl font-mono text-12px">
        <div class="flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full bg-blue-500" />
          <span class="text-11px text-slate-500 dark:text-slate-400">在线:</span>
          <span class="font-extrabold text-blue-600 dark:text-blue-400 text-13px">{{ simStore.fleetStats.online }}</span>
        </div>
        <div class="h-4 w-px bg-slate-200 dark:bg-slate-700/80" />
        <div class="flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full bg-emerald-500" />
          <span class="text-11px text-slate-500 dark:text-slate-400">运行/待命:</span>
          <span class="font-extrabold text-emerald-600 dark:text-emerald-400 text-13px">{{ simStore.fleetStats.running }}/{{ simStore.fleetStats.idle }}</span>
        </div>
        <div class="h-4 w-px bg-slate-200 dark:bg-slate-700/80" />
        <div class="flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full bg-amber-500" />
          <span class="text-11px text-slate-500 dark:text-slate-400">任务:</span>
          <span class="font-extrabold text-amber-600 dark:text-amber-400 text-13px">{{ simStore.liveOrders.length }}</span>
        </div>
        <div class="h-4 w-px bg-slate-200 dark:bg-slate-700/80" />
        <div class="flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full" :class="simStore.activeConflicts.length > 0 ? 'bg-red-500 animate-ping' : 'bg-slate-400'" />
          <span class="text-11px text-slate-500 dark:text-slate-400">冲突告警:</span>
          <span class="font-extrabold text-13px" :class="simStore.activeConflicts.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'">
            {{ simStore.activeConflicts.length }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="mapStore.selectedNode" class="pointer-events-auto absolute left-1/2 top-20 z-30 w-[min(20rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-2xl border border-amber-500/50 bg-white p-3 font-mono text-12px shadow-2xl dark:bg-[#11151f]">
      <div class="mb-2 flex items-center justify-between gap-2">
        <div>
          <div class="text-13px font-extrabold text-slate-900 dark:text-white">{{ mapStore.selectedNode.name || mapStore.selectedNode.id }}</div>
          <div class="text-10px text-slate-400">{{ nodeTypeLabel(mapStore.selectedNode.type) }} · {{ mapStore.selectedNode.id }}</div>
        </div>
        <button class="h-7 w-7 flex-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" @click="onSelectNode(null)">×</button>
      </div>
      <div class="grid grid-cols-2 gap-1.5 text-11px">
        <div>X <span class="font-bold text-blue-600 dark:text-blue-400">{{ mapStore.selectedNode.x.toFixed(2) }} m</span></div>
        <div>Y <span class="font-bold text-blue-600 dark:text-blue-400">{{ mapStore.selectedNode.y.toFixed(2) }} m</span></div>
        <div class="col-span-2 flex items-center gap-2">
          朝向
          <span class="inline-block h-0 w-0 border-y-[4px] border-l-[9px] border-y-transparent border-l-amber-600" :style="{ transform: `rotate(${-(mapStore.selectedNode.headingDeg || 0)}deg)` }" />
          <span class="font-bold text-slate-900 dark:text-white">{{ (mapStore.selectedNode.headingDeg || 0).toFixed(1) }}°</span>
        </div>
        <div>旋转 <span class="font-bold">{{ mapStore.selectedNode.allowRevolve ? '允许' : '不允许' }}</span></div>
        <div>停留 <span class="font-bold">{{ mapStore.selectedNode.dwellSec ?? 0 }} s</span></div>
      </div>
    </div>

    <div v-else-if="mapStore.selectedPath" class="pointer-events-auto absolute left-1/2 top-20 z-30 w-[min(20rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-2xl border border-orange-500/50 bg-white p-3 font-mono text-12px shadow-2xl dark:bg-[#11151f]">
      <div class="mb-2 flex items-center justify-between gap-2">
        <div>
          <div class="text-13px font-extrabold text-slate-900 dark:text-white">{{ mapStore.selectedPath.id }}</div>
          <div class="text-10px text-slate-400">{{ pathDirectionLabel(mapStore.selectedPath) }} · {{ mapStore.selectedPath.pathType }}</div>
        </div>
        <button class="h-7 w-7 flex-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" @click="onSelectPath(null)">×</button>
      </div>
      <div class="space-y-1 text-11px">
        <div>起点 <span class="font-bold">{{ nodeCaption(mapStore.selectedPath.startNodeId, mapStore.currentGraph?.nodes) }}</span></div>
        <div>终点 <span class="font-bold">{{ nodeCaption(mapStore.selectedPath.endNodeId, mapStore.currentGraph?.nodes) }}</span></div>
        <div class="flex items-center gap-2">
          方向
          <span class="text-orange-600">▶ 前进</span>
          <span v-if="mapStore.selectedPath.isBidirectional || mapStore.selectedPath.bidirectional || mapStore.selectedPath.direction === 'backward'" class="text-violet-600">◀ 倒车</span>
        </div>
        <div>限速 <span class="font-bold">{{ mapStore.selectedPath.maxSpeed }} m/s</span> · 路宽 <span class="font-bold">{{ mapStore.selectedPath.roadWidth ?? 0.9 }} m</span></div>
        <div>长度 <span class="font-bold">{{ (mapStore.selectedPath.length || 0).toFixed(2) }} m</span></div>
      </div>
    </div>

    <div class="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex flex-col gap-2">
      <div class="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
        <div class="flex gap-1 rounded-xl border border-slate-200/80 bg-white/90 p-1 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-[#11151f]/90">
          <button
            class="rounded-lg px-2.5 py-1 text-11px font-bold transition-all"
            :class="following ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'"
            :disabled="!simStore.vehicles.length"
            title="跟着选中小车。再点一次，或按住右键拖动，就放开"
            @click="lookAtSelected(true)"
          >
            {{ following ? '跟随中' : '跟随' }}
          </button>
          <button
            class="rounded-lg px-2.5 py-1 text-11px font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            :disabled="!simStore.vehicles.length"
            title="平滑对焦选中小车"
            @click="lookAtSelected(false)"
          >
            聚焦
          </button>
          <button
            class="rounded-lg px-2.5 py-1 text-11px font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            @click="lookOverview"
          >
            全景
          </button>
        </div>
        <button
          class="rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 text-11px font-bold text-slate-700 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-[#11151f]/90 dark:text-slate-200"
          @click="recorderOpen = !recorderOpen"
        >
          {{ recorderOpen ? '收起黑匣子' : '黑匣子' }}
        </button>
      </div>
      <FlightRecorderBar
        v-show="recorderOpen"
        @replay-frame="handleReplayFrame"
        @exit-replay="handleExitReplay"
      />
    </div>

    <div v-if="simStore.selectedVehicle" class="pointer-events-none absolute bottom-16 right-3 top-24 z-20 flex max-w-[calc(100%-1.5rem)] flex-col justify-start">
      <div class="pointer-events-auto w-[min(21rem,100%)] overflow-y-auto rounded-2xl border border-blue-500/40 bg-white/95 dark:bg-[#11151f]/95 p-4 shadow-2xl backdrop-blur-xl font-mono text-12px space-y-3">
        <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-500/20">
              <div class="i-carbon-delivery-truck text-base" />
            </div>
            <div>
              <div class="text-14px font-extrabold text-slate-900 dark:text-white">{{ simStore.selectedVehicle.name || simStore.selectedVehicle.id }}</div>
              <div class="text-10px text-slate-400">{{ vehicleActivityLabel(simStore.selectedVehicle) }} · {{ simStore.selectedVehicle.id }}</div>
            </div>
          </div>
          <button
            class="h-7 w-7 flex-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            @click="simStore.selectedVehicleId = null"
          >
            <div class="i-carbon-close text-base" />
          </button>
        </div>

        <!-- 3D 车型外观选择 -->
        <div class="rounded-xl bg-slate-50 dark:bg-black/40 p-2 border border-slate-100 dark:border-slate-800/80 space-y-1.5">
          <div class="flex items-center justify-between text-11px">
            <span class="text-slate-500 dark:text-slate-400">3D机型外观:</span>
            <span class="font-bold text-cyan-600 dark:text-cyan-400">
              {{ getVehicleModelType(simStore.selectedVehicle) === 'collaborative' ? '协作复合机器人' : '潜伏顶升机器人' }}
            </span>
          </div>
          <div class="flex items-center gap-1 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 p-1">
            <button
              class="flex-1 rounded-md py-1 text-10px font-bold transition-all flex items-center justify-center gap-1"
              :class="getVehicleModelType(simStore.selectedVehicle) === 'collaborative' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
              @click="setVehicleModelType(simStore.selectedVehicle.id, 'collaborative')"
            >
              <span>🤖 协作复合型</span>
            </button>
            <button
              class="flex-1 rounded-md py-1 text-10px font-bold transition-all flex items-center justify-center gap-1"
              :class="getVehicleModelType(simStore.selectedVehicle) === 'lifter' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
              @click="setVehicleModelType(simStore.selectedVehicle.id, 'lifter')"
            >
              <span>📦 潜伏顶升型</span>
            </button>
          </div>
        </div>

        <div class="space-y-2.5">
          <div class="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 dark:bg-black/40 p-3 border border-slate-100 dark:border-slate-800/80">
            <div>状态: <span class="text-slate-900 dark:text-white font-bold">{{ vehicleStatusLabel(simStore.selectedVehicle.status) }}</span></div>
            <div>工步: <span class="text-slate-900 dark:text-white font-bold">{{ actionPhaseLabel(simStore.selectedVehicle.actionPhase) }}</span></div>
            <div>在线: <span class="font-bold" :class="simStore.selectedVehicle.online === false ? 'text-slate-400' : 'text-emerald-500'">{{ simStore.selectedVehicle.online === false ? '离线 (不占资源)' : '在线' }}</span></div>
            <div>资源: <span class="font-bold" :class="simStore.selectedVehicle.ignoreResource ? 'text-amber-500' : simStore.selectedVehicle.online === false ? 'text-slate-400' : 'text-blue-500'">{{ simStore.selectedVehicle.ignoreResource ? '免占 (人工移走)' : simStore.selectedVehicle.online === false ? '离线释放' : '正常占用' }}</span></div>
            <div class="col-span-2">站点: <span class="text-slate-700 dark:text-slate-300">{{ nodeCaption(simStore.selectedVehicle.currentNodeId, mapStore.currentGraph?.nodes) }}</span></div>
            <div>速度: <span class="text-emerald-600 dark:text-emerald-400 font-bold">{{ simStore.selectedVehicle.currentSpeed.toFixed(2) }} m/s</span></div>
            <div>X坐标: <span class="text-blue-600 dark:text-blue-400 font-bold">{{ simStore.selectedVehicle.pose.x.toFixed(2) }}m</span></div>
            <div>Y坐标: <span class="text-blue-600 dark:text-blue-400 font-bold">{{ simStore.selectedVehicle.pose.y.toFixed(2) }}m</span></div>
            <div class="col-span-2">航向角: <span class="text-slate-700 dark:text-slate-300">{{ ((simStore.selectedVehicle.pose.theta * 180) / Math.PI).toFixed(1) }}°</span></div>
          </div>

          <!-- 协作机器人：机械臂动作与 8 储位料架 -->
          <div
            v-if="getVehicleModelType(simStore.selectedVehicle) === 'collaborative'"
            class="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800/80 dark:bg-black/40 space-y-2"
          >
            <div class="flex justify-between text-11px">
              <span class="text-slate-500 dark:text-slate-400">机械臂作业进度</span>
              <span class="font-bold text-slate-900 dark:text-white">{{ Math.round((simStore.selectedVehicle.actionProgress || 0) * 100) }}% · 储位 {{ (simStore.selectedVehicle.actionSlotIndex ?? -1) >= 0 ? (simStore.selectedVehicle.actionSlotIndex ?? 0) + 1 : '—' }}</span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div class="h-full rounded-full bg-cyan-500" :style="{ width: `${Math.min(100, Math.max(0, (simStore.selectedVehicle.actionProgress || 0) * 100))}%` }" />
            </div>
            <div class="grid grid-cols-4 gap-1">
              <div
                v-for="(slot, index) in onboardSlots"
                :key="index"
                class="truncate rounded px-1 py-1 text-center text-9px"
                :class="slot ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300' : 'bg-slate-200/80 text-slate-400 dark:bg-slate-800'"
                :title="slot || '空'"
              >
                {{ index + 1 }} {{ slot ? slot : '空' }}
              </div>
            </div>
          </div>

          <!-- 顶升机器人：顶升行程与 FOUP 晶圆盒载具 -->
          <div
            v-else
            class="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800/80 dark:bg-black/40 space-y-2"
          >
            <div class="flex justify-between text-11px">
              <span class="text-slate-500 dark:text-slate-400">顶升托盘状态</span>
              <span class="font-bold text-slate-900 dark:text-white">
                {{ simStore.selectedVehicle.holdingPayload ? '顶起上升 (70mm)' : '回落待命 (0mm)' }}
              </span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                class="h-full rounded-full bg-cyan-500 transition-all duration-300"
                :style="{ width: `${simStore.selectedVehicle.holdingPayload ? 100 : 0}%` }"
              />
            </div>
            <div class="flex items-center justify-between text-10px pt-1 text-slate-600 dark:text-slate-300">
              <div class="flex items-center gap-1">
                <span>载具类别:</span>
                <span class="font-bold text-cyan-600 dark:text-cyan-400">SEMI 300mm FOUP</span>
              </div>
              <span
                class="rounded px-1.5 py-0.5 text-9px font-bold"
                :class="simStore.selectedVehicle.holdingPayload ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-slate-200 text-slate-500 dark:bg-slate-800'"
              >
                {{ simStore.selectedVehicle.holdingPayload ? '晶圆盒载入' : '空载就绪' }}
              </span>
            </div>
          </div>

          <div class="rounded-xl bg-slate-50 dark:bg-black/40 p-3 border border-slate-100 dark:border-slate-800/80 space-y-1.5">
            <div class="flex justify-between text-11px">
              <span class="text-slate-500 dark:text-slate-400">电池荷电状态 (SOC):</span>
              <strong :class="simStore.selectedVehicle.batteryPercent > 20 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'">
                {{ simStore.selectedVehicle.batteryPercent.toFixed(1) }}%
              </strong>
            </div>
            <div class="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="simStore.selectedVehicle.batteryPercent > 20 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-red-500'"
                :style="{ width: `${Math.min(100, Math.max(0, simStore.selectedVehicle.batteryPercent))}%` }"
              />
            </div>
          </div>

          <div class="flex gap-2 pt-1">
            <button
              class="flex-1 rounded-xl py-1.5 font-bold transition-all active:scale-95 text-10px flex items-center justify-center gap-1 border"
              :class="simStore.selectedVehicle.ignoreResource ? 'bg-amber-500/20 text-amber-600 border-amber-500/40 hover:bg-amber-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'"
              :disabled="togglingIgnoreResource"
              @click="toggleIgnoreResource"
            >
              <span>{{ simStore.selectedVehicle.ignoreResource ? '恢复资源占用' : '免占资源(人工移走)' }}</span>
            </button>
            <button
              class="flex-1 rounded-xl py-1.5 font-bold transition-all active:scale-95 text-10px flex items-center justify-center gap-1 border"
              :class="simStore.selectedVehicle.online === false ? 'bg-emerald-500/20 text-emerald-600 border-emerald-500/40 hover:bg-emerald-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'"
              :disabled="togglingOnline"
              @click="toggleOnline"
            >
              <span>{{ simStore.selectedVehicle.online === false ? '模拟上线' : '模拟离线' }}</span>
            </button>
          </div>

          <div class="flex gap-2.5 pt-1">
            <button
              class="flex-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-2 font-bold text-white shadow-md shadow-red-500/20 hover:from-red-500 hover:to-rose-500 transition-all active:scale-95 text-11px flex items-center justify-center gap-1.5"
              @click="injectFault('Estop')"
            >
              <div class="i-carbon-stop-filled text-sm" />
              <span>物理急停</span>
            </button>
            <button
              class="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2 font-bold text-white shadow-md shadow-emerald-500/20 hover:from-emerald-500 hover:to-teal-500 transition-all active:scale-95 text-11px flex items-center justify-center gap-1.5"
              @click="injectFault('ClearFault')"
            >
              <div class="i-carbon-checkmark-filled text-sm" />
              <span>复位恢复</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
