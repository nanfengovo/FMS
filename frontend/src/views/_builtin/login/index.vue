<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref } from 'vue';
import type { Component } from 'vue';
import { NConfigProvider, darkTheme } from 'naive-ui';
import type { GlobalThemeOverrides } from 'naive-ui';
import { loginModuleRecord } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import ThemeSchemaSwitch from '@/components/common/theme-schema-switch.vue';
import LangSwitch from '@/components/common/lang-switch.vue';
import { formatKpi, useLoginSummary } from './composables/use-login-summary';
import FactoryYardCanvas from './scene/factory-yard-canvas.vue';
import Mini3dFactoryMap from './scene/mini-3d-factory-map.vue';
import PwdLogin from './modules/pwd-login.vue';
import CodeLogin from './modules/code-login.vue';
import Register from './modules/register.vue';
import ResetPwd from './modules/reset-pwd.vue';
import BindWechat from './modules/bind-wechat.vue';

interface Props {
  /** The login module */
  module?: UnionKey.LoginModule;
}

const props = defineProps<Props>();

const appStore = useAppStore();
const themeStore = useThemeStore();
const { summary } = useLoginSummary();

const isConsoleVisible = ref(true);
const showTelemetryDrawer = ref(false);
const isConverging = ref(false);
const canvasRef = ref<{ triggerWarp?: () => void } | null>(null);

function triggerConvergenceAnimation() {
  if (isConverging.value) return;
  isConverging.value = true;
  canvasRef.value?.triggerWarp?.();
}

function cancelConvergence() {
  isConverging.value = false;
}

provide('triggerLoginConvergence', triggerConvergenceAnimation);
provide('cancelLoginConvergence', cancelConvergence);

interface LoginModule {
  label: App.I18n.I18nKey;
  component: Component;
}

const moduleMap: Record<UnionKey.LoginModule, LoginModule> = {
  'pwd-login': { label: loginModuleRecord['pwd-login'], component: PwdLogin },
  'code-login': { label: loginModuleRecord['code-login'], component: CodeLogin },
  register: { label: loginModuleRecord.register, component: Register },
  'reset-pwd': { label: loginModuleRecord['reset-pwd'], component: ResetPwd },
  'bind-wechat': { label: loginModuleRecord['bind-wechat'], component: BindWechat }
};

const activeModule = computed(() => moduleMap[props.module || 'pwd-login']);

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

const clockDate = ref('');
const clockTime = ref('');
let clockTimer: number | null = null;

function tickClock() {
  const now = new Date();
  clockDate.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  clockTime.value = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

onMounted(() => {
  tickClock();
  clockTimer = window.setInterval(tickClock, 1000);
});

onUnmounted(() => {
  if (clockTimer !== null) window.clearInterval(clockTimer);
});

// ── Top KPI Bar ───────────────────────────────────────────────────────────────
const kpis = computed(() => [
  { key: 'total', label: '车队总数', value: summary.value.totalVehicles ?? 77, color: themeStore.darkMode ? '#00e5ff' : '#0055ff' },
  { key: 'online', label: '在线待命', value: summary.value.onlineVehicles ?? 15, color: themeStore.darkMode ? '#3ee0c8' : '#00b894' },
  { key: 'running', label: '搬运作流', value: summary.value.running ?? 0, color: themeStore.darkMode ? '#38bdf8' : '#0284c7' },
  { key: 'fault', label: '异常警报', value: summary.value.fault ?? 0, color: '#f07178' }
]);

// ── Left Drawer Data: Donut & Tasks ───────────────────────────────────────────
const statusSlices = computed(() => {
  const items = [
    { key: 'running', label: '运行中', color: '#00e5ff', value: summary.value.running ?? 0 },
    { key: 'idle', label: '待命', color: '#3ee0c8', value: summary.value.idle ?? 15 },
    { key: 'charging', label: '充电', color: '#f0b429', value: summary.value.charging ?? 0 },
    { key: 'fault', label: '故障', color: '#f07178', value: summary.value.fault ?? 0 }
  ];
  const total = items.reduce((sum, item) => sum + (item.value || 0), 0);
  return { items, total: total > 0 ? total : 15, known: total > 0 };
});

const donutStyle = computed(() => {
  const { items, total, known } = statusSlices.value;
  if (!known || !total) {
    return { background: 'conic-gradient(#00e5ff 0deg 240deg, #3ee0c8 240deg 345deg, #f0b429 345deg 352deg, #f07178 352deg 360deg)' };
  }
  let cursor = 0;
  const stops: string[] = [];
  for (const item of items) {
    const amount = item.value || 0;
    if (amount <= 0) continue;
    const start = (cursor / total) * 360;
    cursor += amount;
    const end = (cursor / total) * 360;
    stops.push(`${item.color} ${start}deg ${end}deg`);
  }
  if (stops.length === 0) return { background: '#3ee0c8' };
  return { background: `conic-gradient(${stops.join(',')})` };
});

interface TaskRow {
  id: string;
  type: string;
  from: string;
  to: string;
  status: 'running' | 'waiting' | 'done';
  progress?: string;
  vehicleId?: string;
}

const displayTasks = computed<TaskRow[]>(() => {
  if (summary.value.tasks && summary.value.tasks.length > 0) {
    return summary.value.tasks;
  }
  return [
    { id: 'TSK-FOUP-0842', type: '晶圆搬运', from: 'TK-01(立体仓)', to: 'LITH-02(光刻)', status: 'running', progress: '68%' },
    { id: 'TSK-DOCK-0839', type: '机台对接', from: 'LITH-01(光刻)', to: 'DIFF-03(扩散)', status: 'running', progress: '82%' },
    { id: 'TSK-MES-0343', type: '机台导航', from: 'STK-02(立库)', to: 'LITH-04(光刻)', status: 'done', progress: '已完成' },
    { id: 'TSK-MES-0263', type: '工序转运', from: 'BUFFER-C1', to: 'CMP-01(抛光)', status: 'done', progress: '已完成' }
  ];
});

// ── Right Drawer Data: Zones & Alarms ─────────────────────────────────────────
interface ZoneRow {
  name: string;
  metric?: string;
  tag?: string;
  status: 'normal' | 'fault';
}

const displayZones = computed<ZoneRow[]>(() => {
  if (summary.value.zones && summary.value.zones.length > 0) {
    return summary.value.zones.slice(0, 5);
  }
  return [
    { name: 'LITH 光刻区', metric: '4/4 在线 · OEE 96.4%', tag: 'ISO 1级', status: 'normal' },
    { name: 'ETCH 刻蚀区', metric: '6/6 作业 · 腔压 1.2e-4 Pa', tag: '真空正常', status: 'normal' },
    { name: 'CVD 沉积区', metric: '4 腔室运转 · 气流平衡', tag: '温控优', status: 'normal' },
    { name: 'CMP 抛光区', metric: '3/4 研磨线 · 负荷 82%', tag: '流量稳定', status: 'normal' },
    { name: 'FOUP 立体仓', metric: '占用 142/180 (78.8%)', tag: '待命就绪', status: 'normal' }
  ];
});

interface AlarmRow {
  vehicle: string;
  msg: string;
  time: string;
  level: 'warn' | 'info';
}

const displayAlarms = computed<AlarmRow[]>(() => {
  if (summary.value.alarms && summary.value.alarms.length > 0) {
    return summary.value.alarms.slice(0, 4);
  }
  return [
    { vehicle: 'AMR-003', msg: '跨洁净区 LITH-02 气闸门感应联动，时空窗准入放行', time: '23:02:23', level: 'info' },
    { vehicle: 'AMR-012', msg: '激光雷达避让通道临时物料车，执行动态路径再规划 (+1.2s)', time: '22:59:23', level: 'warn' },
    { vehicle: 'StorageManager', msg: '晶圆盒 FOUP-W892 入库确认，RFID 校验与货位绑定完成', time: '22:56:23', level: 'info' }
  ];
});

// ── 24h Trend Points ──────────────────────────────────────────────────────────
const trendPoints = computed(() => {
  const trend = (summary.value.trend && summary.value.trend.length > 0)
    ? summary.value.trend
    : [28, 35, 52, 68, 54, 42, 60, 76, 58, 64, 72, 76];
  const count = trend.length;
  const max = Math.max(80, ...trend);
  const width = 216;
  return trend.map((v, i) => {
    const x = Math.round(12 + (i / Math.max(1, count - 1)) * width);
    const y = Math.round(48 - ((v / max) * 36));
    return { x, y, v };
  });
});

const sparklineD = computed(() => {
  const pts = trendPoints.value;
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
});

const sparklineAreaD = computed(() => {
  const pts = trendPoints.value;
  if (pts.length === 0) return '';
  const last = pts[pts.length - 1];
  const first = pts[0];
  return `${sparklineD.value} L ${last.x} 56 L ${first.x} 56 Z`;
});

// ── Theme Overrides (High-Tech Cleanroom) ──────────────────────────────────────
const darkCommandThemeOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#00e5ff',
    primaryColorHover: '#4df1ff',
    primaryColorPressed: '#00b8cc',
    primaryColorSuppl: '#00e5ff',
    textColorBase: '#e8f6ff',
    textColor1: '#ffffff',
    textColor2: '#c0dcf5',
    textColor3: '#8cb3d9',
    borderRadius: '12px'
  },
  Input: {
    color: 'rgba(6, 18, 36, 0.75)',
    colorFocus: 'rgba(8, 26, 52, 0.92)',
    textColor: '#ffffff',
    placeholderColor: 'rgba(140, 190, 235, 0.45)',
    border: '1px solid rgba(0, 229, 255, 0.28)',
    borderHover: '1px solid rgba(0, 229, 255, 0.65)',
    borderFocus: '1px solid #00e5ff',
    caretColor: '#00e5ff',
    boxShadowFocus: '0 0 16px rgba(0, 229, 255, 0.35)',
    borderRadius: '12px',
    heightLarge: '46px'
  },
  Checkbox: {
    textColor: 'rgba(210, 235, 255, 0.85)',
    border: '1px solid rgba(0, 229, 255, 0.45)',
    colorChecked: '#00e5ff'
  },
  Alert: {
    colorError: 'rgba(90, 24, 32, 0.75)',
    borderError: '1px solid rgba(240, 113, 120, 0.55)',
    titleTextColorError: '#ffc4c7'
  }
};

const lightCommandThemeOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#0055ff',
    primaryColorHover: '#2673ff',
    primaryColorPressed: '#0040cc',
    primaryColorSuppl: '#0055ff',
    textColorBase: '#0f172a',
    textColor1: '#0f172a',
    textColor2: '#334155',
    textColor3: '#64748b',
    borderRadius: '12px'
  },
  Input: {
    color: 'rgba(255, 255, 255, 0.88)',
    colorFocus: '#ffffff',
    textColor: '#0f172a',
    placeholderColor: 'rgba(100, 116, 139, 0.6)',
    border: '1px solid rgba(0, 85, 255, 0.25)',
    borderHover: '1px solid rgba(0, 85, 255, 0.65)',
    borderFocus: '1px solid #0055ff',
    caretColor: '#0055ff',
    boxShadowFocus: '0 0 16px rgba(0, 85, 255, 0.22)',
    borderRadius: '12px',
    heightLarge: '46px'
  },
  Checkbox: {
    textColor: 'rgba(30, 41, 59, 0.9)',
    border: '1px solid rgba(0, 85, 255, 0.45)',
    colorChecked: '#0055ff'
  },
  Alert: {
    colorError: 'rgba(254, 226, 226, 0.9)',
    borderError: '1px solid rgba(239, 68, 68, 0.5)',
    titleTextColorError: '#991b1b'
  }
};
</script>

<template>
  <div :class="['login-console', 'is-command-center', themeStore.darkMode ? 'is-dark' : 'is-light', { 'is-converging': isConverging }]">
    <NConfigProvider
      :theme="themeStore.darkMode ? darkTheme : null"
      :theme-overrides="themeStore.darkMode ? darkCommandThemeOverrides : lightCommandThemeOverrides"
      class="login-console__provider"
    >
      <!-- Layer 0: Photorealistic Cleanroom Background + Three.js Optical Motes Canvas -->
      <FactoryYardCanvas ref="canvasRef" :dark="themeStore.darkMode" />
      <div class="console-vignette" />

      <!-- Layer 1: Floating Glass Island Capsule (Header) -->
      <header class="fab-top-island">
        <!-- Brand & System Identity -->
        <div class="brand">
          <div class="brand__logo-wrap">
            <img src="/logo.svg" alt="调度 FMS" class="brand__logo-img" />
          </div>
          <div class="brand__divider" />
          <div class="brand__text">
            <h1 class="brand__title">半导体调度中枢</h1>
            <p class="brand__sub">AMR FLEET DISPATCH OS</p>
          </div>
          <div class="cleanroom-grade-pill">
            <span class="grade-beacon" />
            <span>ISO CLASS 1</span>
          </div>
        </div>

        <!-- Center: Telemetry Summary Pills -->
        <div class="telemetry-capsules">
          <div v-for="item in kpis" :key="item.key" class="telemetry-pill">
            <span class="telemetry-dot" :style="{ background: item.color, boxShadow: `0 0 8px ${item.color}` }" />
            <span class="telemetry-label">{{ item.label }}</span>
            <span class="telemetry-value" :style="{ color: item.color }">{{ formatKpi(item.value) }}</span>
          </div>
        </div>

        <!-- Right Controls: Atomic Clock, Climate, Lang, Theme, Drawer Trigger -->
        <div class="island-controls">
          <div class="clock-capsule" :title="clockDate">
            <span class="clock-time">{{ clockTime }}</span>
          </div>

          <div class="climate-badge" title="半导体洁净厂房 A区">
            <span class="climate-icon">☀</span>
            <span class="climate-val">22.0°C</span>
          </div>

          <LangSwitch
            v-if="themeStore.header.multilingual.visible"
            :lang="appStore.locale"
            :lang-options="appStore.localeOptions"
            :show-tooltip="false"
            @change-lang="appStore.changeLocale"
          />

          <ThemeSchemaSwitch
            :theme-schema="themeStore.themeScheme"
            :is-dark="themeStore.darkMode"
            :show-tooltip="false"
            @switch="themeStore.toggleThemeScheme"
          />

          <button
            class="drawer-toggle-btn"
            :class="{ 'is-active': showTelemetryDrawer }"
            @click="showTelemetryDrawer = !showTelemetryDrawer"
          >
            <span class="drawer-btn-icon">🗺</span>
            <span>{{ showTelemetryDrawer ? '收起厂区态势' : '展开厂区态势' }}</span>
            <span class="drawer-btn-indicator">{{ showTelemetryDrawer ? '▲' : '▼' }}</span>
          </button>
        </div>
      </header>

      <!-- Layer 2: Master Semiconductor Command Center (Center Hero Stage) -->
      <main class="command-center-stage">
        <Transition name="command-zoom">
          <section v-if="isConsoleVisible" class="command-card">
            <!-- 4 High-Tech Semiconductor Precision Corner Reticles -->
            <div class="reticle reticle--tl" />
            <div class="reticle reticle--tr" />
            <div class="reticle reticle--bl" />
            <div class="reticle reticle--br" />

            <!-- Card Header -->
            <header class="command-card__head">
              <div class="command-card__meta">
                <span class="kicker-tag">FAB ACCESS GATEWAY // HUB-01</span>
                <div class="live-status-pill">
                  <span class="status-pulse-dot" />
                  <span>GATEWAY ACTIVE</span>
                </div>
              </div>
              <h2 class="command-card__title">半导体调度中枢登录</h2>
              <p class="command-card__desc">AMR FLEET DISPATCH & AUTONOMOUS WAFER HANDLING</p>
            </header>

            <!-- Card Body: Form Module -->
            <div class="command-card__body">
              <component :is="activeModule.component" />
            </div>

            <!-- Card Footer: Security & Standards Compliance Badges -->
            <footer class="command-card__foot">
              <div class="compliance-badges">
                <span class="compliance-item">
                  <i class="compliance-icon">🔒</i> 256-BIT TLS
                </span>
                <span class="compliance-sep">·</span>
                <span class="compliance-item">
                  SECS/GEM 300mm
                </span>
                <span class="compliance-sep">·</span>
                <span class="compliance-item">
                  SEMI E84/E88
                </span>
                <span class="compliance-sep">·</span>
                <span class="compliance-item">
                  ISO-1 CLEANROOM
                </span>
              </div>
            </footer>
          </section>
        </Transition>

        <!-- Floating Restore Button when console is minimized -->
        <Transition name="fade">
          <button
            v-if="!isConsoleVisible"
            class="restore-console-btn"
            @click="isConsoleVisible = true"
          >
            <span class="restore-icon">⌨</span>
            <span>恢复调度登录中枢</span>
            <span class="restore-status">STANDBY</span>
          </button>
        </Transition>
      </main>

      <!-- Layer 3: Collapsible Operational Drawers (Left: Realtime Tasks & Fleet Status) -->
      <aside :class="['telemetry-drawer', 'telemetry-drawer--left', { 'is-open': showTelemetryDrawer }]">
        <div class="drawer-header">
          <div class="drawer-title">
            <span class="drawer-icon">◎</span>
            <h3>实时任务队列</h3>
          </div>
          <div class="drawer-header-actions">
            <span class="drawer-sub">实时调度 · 毫秒级</span>
            <button class="drawer-close-btn" title="收起" @click="showTelemetryDrawer = false">✕</button>
          </div>
        </div>

        <div class="drawer-task-list">
          <div v-for="task in displayTasks" :key="task.id" class="drawer-task-row">
            <div class="drawer-task-top">
              <span class="drawer-task-id">{{ task.id }}</span>
              <span :class="['drawer-task-badge', `drawer-task-badge--${task.status}`]">
                <i class="badge-dot" />
                {{ task.status === 'running' ? task.progress : '已完成' }}
              </span>
            </div>
            <div class="drawer-task-bottom">
              <span class="drawer-task-type">{{ task.type }}</span>
              <span class="drawer-task-route">{{ task.from }} → {{ task.to }}</span>
            </div>
          </div>
        </div>

        <div class="drawer-header drawer-header--sub">
          <div class="drawer-title">
            <span class="drawer-icon">◎</span>
            <h3>AMR 运行分布</h3>
          </div>
        </div>

        <div class="drawer-status-donut">
          <div class="drawer-donut" :style="donutStyle">
            <div class="drawer-donut__hole">
              <strong>{{ formatKpi(statusSlices.total) }}</strong>
              <small>总车队</small>
            </div>
          </div>
          <ul class="drawer-status-list">
            <li v-for="item in statusSlices.items" :key="item.key">
              <i :style="{ background: item.color, boxShadow: `0 0 6px ${item.color}` }" />
              <span>{{ item.label }}</span>
              <b>{{ formatKpi(item.value) }}</b>
            </li>
          </ul>
        </div>

        <div class="drawer-header drawer-header--sub">
          <div class="drawer-title">
            <span class="drawer-icon">◎</span>
            <h3>AMR 24小时任务频次</h3>
          </div>
        </div>

        <div class="drawer-sparkline">
          <svg viewBox="0 0 240 56" preserveAspectRatio="none">
            <defs>
              <linearGradient id="drawerSg" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stop-color="#00e5ff" stop-opacity="0.45" />
                <stop offset="100%" stop-color="#00e5ff" stop-opacity="0.02" />
              </linearGradient>
            </defs>
            <path :d="sparklineAreaD" fill="url(#drawerSg)" />
            <path :d="sparklineD" fill="none" stroke="#00e5ff" stroke-width="2" />
            <circle
              v-for="pt in trendPoints"
              :key="pt.x"
              :cx="pt.x"
              :cy="pt.y"
              r="2.5"
              fill="#ffffff"
              stroke="#00e5ff"
              stroke-width="1.5"
            />
          </svg>
        </div>
      </aside>

      <!-- Layer 3: Collapsible Operational Drawers (Right: 3D Mini Twin Map, Zones, Alarms) -->
      <aside :class="['telemetry-drawer', 'telemetry-drawer--right', { 'is-open': showTelemetryDrawer }]">
        <div class="drawer-header">
          <div class="drawer-title">
            <span class="drawer-icon">◎</span>
            <h3>洁净厂房 3D 数字孪生</h3>
          </div>
          <div class="drawer-header-actions">
            <span class="drawer-sub">12-Inch Fab Cleanroom</span>
            <button class="drawer-close-btn" title="收起" @click="showTelemetryDrawer = false">✕</button>
          </div>
        </div>

        <!-- Interactive 3D Mini Twin Map -->
        <div class="drawer-map-box">
          <Mini3dFactoryMap :dark="themeStore.darkMode" />
        </div>

        <div class="drawer-header drawer-header--sub">
          <div class="drawer-title">
            <span class="drawer-icon">◎</span>
            <h3>工序机台与区域健康</h3>
          </div>
        </div>

        <div class="drawer-zone-list">
          <div v-for="zone in displayZones" :key="zone.name" class="drawer-zone-row">
            <div class="drawer-zone-info">
              <span class="drawer-zone-name">{{ zone.name }}</span>
              <span v-if="zone.tag" class="drawer-zone-tag">{{ zone.tag }}</span>
            </div>
            <span class="drawer-zone-metric">{{ zone.metric }}</span>
            <span class="drawer-zone-status">● 正常</span>
          </div>
        </div>

        <div class="drawer-header drawer-header--sub">
          <div class="drawer-title">
            <span class="drawer-icon">◎</span>
            <h3>事件与联锁告警</h3>
          </div>
        </div>

        <div class="drawer-alarm-list">
          <div v-for="(alarm, idx) in displayAlarms" :key="idx" class="drawer-alarm-row">
            <span class="alarm-pill" :class="`alarm-pill--${alarm.level}`">{{ alarm.level === 'warn' ? 'WARN' : 'INFO' }}</span>
            <div class="alarm-content">
              <div class="alarm-meta">
                <span class="alarm-dev">{{ alarm.vehicle }}</span>
                <span class="alarm-time">{{ alarm.time }}</span>
              </div>
              <p class="alarm-text">{{ alarm.msg }}</p>
            </div>
          </div>
        </div>
      </aside>

      <!-- Layer 4: Floating Status & Security Footer -->
      <footer class="fab-bottom-strip">
        <div class="bottom-strip__left">
          <span class="corp-brand">移动机器人调度 · FMS DUAL-STEER FMS</span>
        </div>
        <div class="bottom-strip__center">
          <span class="tech-spec">SEMI E84/E88 晶圆搬运规范 · 毫秒级抗死锁时空路由 · 256-BIT 国密通信</span>
        </div>
        <div class="bottom-strip__right">
          <span class="version-tag">系统版本 v2.4.0-PROD · 拓扑节点: 1257 ONLINE</span>
        </div>
      </footer>
    </NConfigProvider>
  </div>
</template>

<style scoped>
/* ── Dark Cyber-Physical Cleanroom Palette ────────────────────────────────── */
.login-console.is-dark {
  --login-bg: #050b14;
  --login-fg: #d5eaf8;
  --login-title: #ffffff;
  --login-muted: rgba(140, 190, 225, 0.7);
  --login-line: rgba(0, 229, 255, 0.12);
  --login-vignette: radial-gradient(120% 90% at 50% 50%, transparent 60%, rgba(2, 6, 14, 0.6) 100%),
                    linear-gradient(180deg, rgba(3, 8, 18, 0.4) 0%, transparent 15%, transparent 85%, rgba(3, 8, 18, 0.6) 100%);

  /* Top Capsule */
  --top-capsule-bg: linear-gradient(135deg, rgba(8, 20, 36, 0.75) 0%, rgba(4, 12, 22, 0.82) 100%);
  --top-capsule-border: rgba(0, 229, 255, 0.22);
  --top-capsule-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.15), 0 12px 32px rgba(0, 4, 12, 0.65);

  /* Center Command Card */
  --card-glass-bg: linear-gradient(145deg, rgba(8, 20, 38, 0.74) 0%, rgba(4, 12, 24, 0.86) 100%);
  --card-glass-border: rgba(0, 229, 255, 0.25);
  --card-glass-shadow: inset 0 1.5px 2px 0 rgba(255, 255, 255, 0.18), inset 0 0 25px 0 rgba(0, 180, 255, 0.08), 0 25px 60px -12px rgba(0, 4, 12, 0.85), 0 0 40px -8px rgba(0, 229, 255, 0.18);
  --card-corner-reticle: #00e5ff;
  --card-accent: #00e5ff;
  --card-field-label: rgba(200, 225, 250, 0.85);
  --card-icon-color: #00e5ff;
  --card-muted: rgba(140, 190, 225, 0.7);

  /* Card Inputs */
  --card-input-bg: rgba(6, 18, 36, 0.72);
  --card-input-border: rgba(0, 229, 255, 0.28);
  --card-input-focus: #00e5ff;

  /* Card Submit Button */
  --card-btn-bg: linear-gradient(135deg, #00e5ff 0%, #0088ff 100%);
  --card-btn-bg-hover: linear-gradient(135deg, #38e9ff 0%, #1a96ff 100%);
  --card-btn-border: rgba(0, 229, 255, 0.5);
  --card-btn-border-hover: #00e5ff;
  --card-btn-fg: #03101c;
  --card-btn-shadow: 0 0 24px rgba(0, 229, 255, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  --card-btn-shadow-hover: 0 0 36px rgba(0, 229, 255, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.6);

  /* Role Chips */
  --card-divider: rgba(0, 229, 255, 0.15);
  --card-chip-bg: rgba(8, 22, 42, 0.6);
  --card-chip-bg-hover: rgba(12, 32, 60, 0.85);
  --card-chip-border: rgba(0, 229, 255, 0.2);
  --card-chip-fg: #d5eaf8;
  --card-chip-shadow: rgba(0, 229, 255, 0.2);
  --card-badge-bg: rgba(0, 229, 255, 0.12);

  /* Side Drawers */
  --drawer-bg: linear-gradient(180deg, rgba(6, 18, 34, 0.88) 0%, rgba(4, 12, 24, 0.94) 100%);
  --drawer-border: rgba(0, 229, 255, 0.25);
  --drawer-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.12), 0 20px 50px rgba(0, 4, 12, 0.75);

  /* Bottom Strip */
  --bottom-strip-bg: linear-gradient(135deg, rgba(8, 20, 36, 0.72) 0%, rgba(4, 12, 22, 0.8) 100%);
  --bottom-strip-border: rgba(0, 229, 255, 0.18);
  --bottom-strip-shadow: 0 8px 24px rgba(0, 4, 12, 0.5);
}

/* ── Light Pure-Crystal Cleanroom Palette ─────────────────────────────────── */
.login-console.is-light {
  --login-bg: #eef3f9;
  --login-fg: #1e293b;
  --login-title: #0f172a;
  --login-muted: #64748b;
  --login-line: rgba(0, 85, 255, 0.12);
  --login-vignette: radial-gradient(120% 90% at 50% 50%, transparent 65%, rgba(210, 225, 245, 0.45) 100%),
                    linear-gradient(180deg, rgba(230, 240, 255, 0.35) 0%, transparent 15%, transparent 85%, rgba(220, 235, 250, 0.45) 100%);

  /* Top Capsule */
  --top-capsule-bg: linear-gradient(135deg, rgba(255, 255, 255, 0.82) 0%, rgba(242, 248, 255, 0.75) 100%);
  --top-capsule-border: rgba(255, 255, 255, 0.92);
  --top-capsule-shadow: inset 0 1px 2px rgba(255, 255, 255, 1), 0 12px 32px rgba(15, 35, 75, 0.1);

  /* Center Command Card */
  --card-glass-bg: linear-gradient(145deg, rgba(255, 255, 255, 0.78) 0%, rgba(242, 247, 255, 0.68) 100%);
  --card-glass-border: rgba(255, 255, 255, 0.95);
  --card-glass-shadow: inset 0 1.5px 2px 0 rgba(255, 255, 255, 1), inset 0 -1px 2px 0 rgba(0, 85, 255, 0.06), 0 20px 50px -10px rgba(12, 34, 72, 0.16), 0 0 30px 0 rgba(0, 85, 255, 0.08);
  --card-corner-reticle: #0055ff;
  --card-accent: #0055ff;
  --card-field-label: #334155;
  --card-icon-color: #0055ff;
  --card-muted: #64748b;

  /* Card Inputs */
  --card-input-bg: rgba(255, 255, 255, 0.88);
  --card-input-border: rgba(0, 85, 255, 0.25);
  --card-input-focus: #0055ff;

  /* Card Submit Button */
  --card-btn-bg: linear-gradient(135deg, #0055ff 0%, #0040cc 100%);
  --card-btn-bg-hover: linear-gradient(135deg, #1a6aff 0%, #004de6 100%);
  --card-btn-border: rgba(0, 85, 255, 0.4);
  --card-btn-border-hover: #0055ff;
  --card-btn-fg: #ffffff;
  --card-btn-shadow: 0 8px 24px rgba(0, 75, 220, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.4);
  --card-btn-shadow-hover: 0 12px 30px rgba(0, 75, 220, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.6);

  /* Role Chips */
  --card-divider: rgba(0, 85, 255, 0.12);
  --card-chip-bg: rgba(255, 255, 255, 0.75);
  --card-chip-bg-hover: #ffffff;
  --card-chip-border: rgba(0, 85, 255, 0.18);
  --card-chip-fg: #0f172a;
  --card-chip-shadow: rgba(0, 85, 255, 0.15);
  --card-badge-bg: rgba(0, 85, 255, 0.1);

  /* Side Drawers */
  --drawer-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(245, 250, 255, 0.95) 100%);
  --drawer-border: rgba(255, 255, 255, 0.9);
  --drawer-shadow: inset 0 1px 2px rgba(255, 255, 255, 1), 0 20px 50px rgba(15, 35, 75, 0.14);

  /* Bottom Strip */
  --bottom-strip-bg: linear-gradient(135deg, rgba(255, 255, 255, 0.8) 0%, rgba(242, 248, 255, 0.72) 100%);
  --bottom-strip-border: rgba(255, 255, 255, 0.9);
  --bottom-strip-shadow: 0 8px 24px rgba(15, 35, 75, 0.08);
}

/* ── Base Container ────────────────────────────────────────────────────────── */
.login-console {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  user-select: none;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--login-bg);
  color: var(--login-fg);
  font-family: 'IBM Plex Sans', 'Noto Sans SC', system-ui, sans-serif;
  transition: background 0.3s ease, color 0.3s ease;
}

.login-console__provider {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.console-vignette {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: var(--login-vignette);
}

/* ── Layer 1: Floating Top Island Capsule ──────────────────────────────────── */
.fab-top-island {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 48px);
  max-width: 1560px;
  height: 56px;
  border-radius: 18px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 20px;
  background: var(--top-capsule-bg);
  border: 1px solid var(--top-capsule-border);
  box-shadow: var(--top-capsule-shadow);
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  white-space: nowrap;
  transition: all 0.3s ease;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  white-space: nowrap;
}

.brand__logo-wrap {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.brand__logo-img {
  height: 20px;
  width: auto;
  max-width: 170px;
  object-fit: contain;
}

.brand__divider {
  width: 1px;
  height: 20px;
  background: var(--login-line);
  flex-shrink: 0;
}

.brand__text {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.brand__title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--login-title);
  line-height: 1.2;
  white-space: nowrap;
}

.brand__sub {
  margin: 0;
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--login-muted);
  font-family: 'IBM Plex Mono', monospace;
  white-space: nowrap;
}

.cleanroom-grade-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(62, 224, 200, 0.12);
  border: 1px solid rgba(62, 224, 200, 0.35);
  color: #3ee0c8;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 9.5px;
  font-weight: 700;
  margin-left: 8px;
  flex-shrink: 0;
  white-space: nowrap;
}

.is-light .cleanroom-grade-pill {
  background: rgba(0, 184, 148, 0.1);
  border-color: rgba(0, 184, 148, 0.35);
  color: #009975;
}

.grade-beacon {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #3ee0c8;
  box-shadow: 0 0 8px #3ee0c8;
  animation: beaconPulse 2s infinite;
}

.is-light .grade-beacon {
  background: #00b894;
  box-shadow: 0 0 8px #00b894;
}

@keyframes beaconPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.85); }
}

/* Center Telemetry Capsules */
.telemetry-capsules {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  white-space: nowrap;
}

@media (max-width: 1280px) {
  .telemetry-capsules {
    display: none;
  }
}

.telemetry-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 20px;
  background: rgba(0, 0, 0, 0.05);
  border: 1px solid var(--login-line);
  font-size: 11px;
  flex-shrink: 0;
  white-space: nowrap;
}

.is-dark .telemetry-pill {
  background: rgba(255, 255, 255, 0.03);
}

.telemetry-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.telemetry-label {
  color: var(--login-muted);
  white-space: nowrap;
}

.telemetry-value {
  font-family: 'IBM Plex Mono', monospace;
  font-weight: 700;
  font-size: 12px;
  white-space: nowrap;
}

/* Right Island Controls */
.island-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  white-space: nowrap;
}

.clock-capsule {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 11.5px;
  color: var(--login-title);
  padding: 4px 10px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.04);
  flex-shrink: 0;
  white-space: nowrap;
}

.is-dark .clock-capsule {
  background: rgba(255, 255, 255, 0.04);
}

.clock-time {
  font-weight: 700;
  color: var(--card-accent);
}

.climate-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--login-muted);
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.04);
  flex-shrink: 0;
  white-space: nowrap;
}

.is-dark .climate-badge {
  background: rgba(255, 255, 255, 0.04);
}

.climate-icon {
  color: #f59e0b;
}

.climate-val {
  font-weight: 600;
  color: var(--login-title);
}

.climate-sub {
  font-size: 10px;
}

.drawer-toggle-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid var(--card-btn-border);
  background: rgba(0, 0, 0, 0.04);
  color: var(--login-title);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.is-dark .drawer-toggle-btn {
  background: rgba(0, 229, 255, 0.06);
  border-color: rgba(0, 229, 255, 0.25);
  color: #e8f6ff;
}

.drawer-toggle-btn:hover,
.drawer-toggle-btn.is-active {
  background: var(--card-accent);
  color: var(--card-btn-fg);
  border-color: var(--card-accent);
  box-shadow: 0 0 14px var(--card-accent);
}

.drawer-btn-icon {
  font-size: 13px;
}

.drawer-btn-indicator {
  font-size: 9px;
  opacity: 0.8;
}

/* ── Layer 2: Master Semiconductor Command Center Stage ───────────────────── */
.command-center-stage {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.command-card {
  position: relative;
  width: 480px;
  max-width: calc(100vw - 36px);
  padding: 36px 40px 28px;
  border-radius: 26px;
  pointer-events: auto;
  background: var(--card-glass-bg);
  border: 1px solid var(--card-glass-border);
  box-shadow: var(--card-glass-shadow);
  backdrop-filter: blur(36px) saturate(190%) contrast(104%);
  -webkit-backdrop-filter: blur(36px) saturate(190%) contrast(104%);
  transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Apple-grade Specular Top Edge Glint */
.command-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 28px;
  right: 28px;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.45) 50%, transparent 100%);
  pointer-events: none;
}

/* Precision Semiconductor Alignment Reticles */
.reticle {
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: var(--card-corner-reticle);
  border-style: solid;
  pointer-events: none;
  opacity: 0.85;
}

.reticle--tl { top: -1px; left: -1px; border-width: 2.5px 0 0 2.5px; border-top-left-radius: 4px; }
.reticle--tr { top: -1px; right: -1px; border-width: 2.5px 2.5px 0 0; border-top-right-radius: 4px; }
.reticle--bl { bottom: -1px; left: -1px; border-width: 0 0 2.5px 2.5px; border-bottom-left-radius: 4px; }
.reticle--br { bottom: -1px; right: -1px; border-width: 0 2.5px 2.5px 0; border-bottom-right-radius: 4px; }

/* Command Card Header */
.command-card__head {
  margin-bottom: 22px;
}

.command-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.kicker-tag {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--card-accent);
}

.live-status-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 4px;
  background: rgba(62, 224, 200, 0.12);
  border: 1px solid rgba(62, 224, 200, 0.35);
  color: #3ee0c8;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.is-light .live-status-pill {
  background: rgba(0, 184, 148, 0.1);
  border-color: rgba(0, 184, 148, 0.3);
  color: #009975;
}

.status-pulse-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #3ee0c8;
  box-shadow: 0 0 6px #3ee0c8;
}

.is-light .status-pulse-dot {
  background: #00b894;
  box-shadow: 0 0 6px #00b894;
}

.command-card__title {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--login-title);
  line-height: 1.2;
}

.command-card__desc {
  margin: 0;
  font-size: 9.5px;
  font-family: 'IBM Plex Mono', monospace;
  letter-spacing: 0.06em;
  color: var(--card-muted);
}

/* Command Card Body */
.command-card__body {
  margin-bottom: 18px;
}

/* Command Card Footer */
.command-card__foot {
  padding-top: 14px;
  border-top: 1px solid var(--card-divider);
}

.compliance-badges {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 9.5px;
  color: var(--card-muted);
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.compliance-item {
  display: flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
}

.compliance-icon {
  font-style: normal;
  font-size: 11px;
}

.compliance-sep {
  opacity: 0.35;
}

/* Convergence Animation */
.is-converging .command-card {
  transform: scale(0.92);
  opacity: 0;
  filter: blur(10px);
  transition: all 0.6s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Command Zoom Transition */
.command-zoom-enter-active,
.command-zoom-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.command-zoom-enter-from,
.command-zoom-leave-to {
  opacity: 0;
  transform: scale(0.94);
}

/* ── Layer 3: Collapsible Operational Drawers ──────────────────────────────── */
.telemetry-drawer {
  position: absolute;
  top: 86px;
  bottom: 64px;
  z-index: 15;
  border-radius: 18px;
  background: var(--drawer-bg);
  border: 1px solid var(--drawer-border);
  box-shadow: var(--drawer-shadow);
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease;
  pointer-events: auto;
}

.telemetry-drawer--left {
  left: 24px;
  width: 390px;
  transform: translateX(-430px);
  opacity: 0;
  pointer-events: none;
}

.telemetry-drawer--left.is-open {
  transform: translateX(0);
  opacity: 1;
  pointer-events: auto;
}

.telemetry-drawer--right {
  right: 24px;
  width: 410px;
  transform: translateX(450px);
  opacity: 0;
  pointer-events: none;
}

.telemetry-drawer--right.is-open {
  transform: translateX(0);
  opacity: 1;
  pointer-events: auto;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--login-line);
}

.drawer-header--sub {
  margin-top: 16px;
}

.drawer-title {
  display: flex;
  align-items: center;
  gap: 6px;
}

.drawer-icon {
  color: var(--card-accent);
  font-size: 13px;
}

.drawer-title h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--login-title);
}

.drawer-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-close-btn {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid var(--login-line);
  background: rgba(0, 0, 0, 0.05);
  color: var(--login-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.drawer-close-btn:hover {
  background: var(--card-accent);
  color: var(--card-btn-fg);
  border-color: var(--card-accent);
}

.drawer-sub {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 9.5px;
  color: var(--login-muted);
}

/* Tasks */
.drawer-task-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.drawer-task-row {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.04);
  border: 1px solid var(--login-line);
  font-size: 11px;
}

.is-dark .drawer-task-row {
  background: rgba(255, 255, 255, 0.03);
}

.drawer-task-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.drawer-task-id {
  font-family: 'IBM Plex Mono', monospace;
  font-weight: 700;
  color: var(--card-accent);
}

.drawer-task-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 600;
}

.drawer-task-badge--running {
  color: #00e5ff;
}

.drawer-task-badge--done {
  color: #3ee0c8;
}

.drawer-task-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--login-muted);
  font-size: 10px;
}

/* Status Donut in Drawer */
.drawer-status-donut {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 6px 0;
}

.drawer-donut {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.drawer-donut__hole {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--login-bg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.drawer-donut__hole strong {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 16px;
  font-weight: 700;
  color: var(--login-title);
  line-height: 1;
}

.drawer-donut__hole small {
  font-size: 8px;
  color: var(--login-muted);
}

.drawer-status-list {
  flex: 1;
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 11px;
}

.drawer-status-list li {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--login-fg);
}

.drawer-status-list li i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.drawer-status-list li b {
  margin-left: auto;
  font-family: 'IBM Plex Mono', monospace;
  color: var(--login-title);
}

.drawer-sparkline svg {
  width: 100%;
  height: 48px;
}

/* Right Drawer: 3D Map Box */
.drawer-map-box {
  width: 100%;
  height: 160px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--login-line);
  position: relative;
}

/* Zones */
.drawer-zone-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.drawer-zone-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  font-size: 10.5px;
  border-bottom: 1px solid var(--login-line);
}

.drawer-zone-info {
  display: flex;
  align-items: center;
  gap: 5px;
}

.drawer-zone-name {
  font-weight: 600;
  color: var(--login-title);
}

.drawer-zone-tag {
  font-size: 8px;
  padding: 1px 3px;
  border-radius: 3px;
  background: rgba(0, 229, 255, 0.12);
  color: #00e5ff;
}

.drawer-zone-metric {
  color: var(--login-muted);
  font-size: 9.5px;
}

.drawer-zone-status {
  color: #3ee0c8;
  font-size: 9.5px;
  font-weight: 600;
}

/* Alarms */
.drawer-alarm-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.drawer-alarm-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 10px;
  padding: 4px 6px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.03);
}

.is-dark .drawer-alarm-row {
  background: rgba(255, 255, 255, 0.02);
}

.alarm-pill {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 8px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 3px;
  margin-top: 1px;
}

.alarm-pill--warn {
  background: rgba(240, 180, 41, 0.2);
  color: #f0b429;
}

.alarm-pill--info {
  background: rgba(0, 229, 255, 0.15);
  color: #00e5ff;
}

.alarm-content {
  flex: 1;
  min-width: 0;
}

.alarm-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1px;
}

.alarm-dev {
  font-weight: 600;
  color: var(--login-title);
}

.alarm-time {
  color: var(--login-muted);
  font-size: 8.5px;
}

.alarm-text {
  margin: 0;
  color: var(--login-muted);
  line-height: 1.2;
}

/* ── Layer 4: Floating Status & Security Footer ────────────────────────────── */
.fab-bottom-strip {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 48px);
  max-width: 1560px;
  height: 38px;
  border-radius: 12px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  background: var(--bottom-strip-bg);
  border: 1px solid var(--bottom-strip-border);
  box-shadow: var(--bottom-strip-shadow);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  font-size: 11px;
  color: var(--login-muted);
  transition: all 0.3s ease;
}

.corp-brand {
  font-weight: 600;
  color: var(--login-title);
  letter-spacing: 0.04em;
}

.tech-spec {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.05em;
  opacity: 0.9;
}

.version-tag {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 10px;
}
</style>
