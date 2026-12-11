<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { fmsApi } from '@/service/api/fms';

const mode = ref('rag');
const question = ref('');
const loading = ref(false);
const answer = ref('');
const sql = ref('');
const rows = ref<any[]>([]);
const passages = ref<any[]>([]);
const wiki = ref<any[]>([]);
const wikiTitle = ref('');
const wikiBody = ref('');
const saving = ref(false);

const modeOptions = [
  { label: '🔍 RAG 智能综合诊断 (最近400条日志 + 工业规程)', value: 'rag' },
  { label: '📊 Text-to-SQL 实时指标统计 (自然语言转安全查询)', value: 'textsql' },
  { label: '📚 工业排障与工艺手册 (规程检索)', value: 'wiki' }
];

const quickPrompts = [
  { label: '🚨 最近有哪些入站或搬运任务失败？', mode: 'rag', query: '最近有哪些任务入站失败或异常报警？请分析根本原因并给出处置建议。' },
  { label: '⚡ 查询车辆当前状态与电池电量', mode: 'textsql', query: '查询当前各个车辆的运行状态、电量与故障信息' },
  { label: '🔄 统计最近调度的任务分布与状态', mode: 'textsql', query: '统计最近各个任务的类型、状态和执行耗时' },
  { label: '🚪 PassBox 互锁与提升机对接规范', mode: 'wiki', query: 'PassBox 双门互锁和提升机联动对接的流转机制与规程是什么？' }
];

function applyPrompt(item: typeof quickPrompts[0]) {
  mode.value = item.mode;
  question.value = item.query;
  ask();
}

async function loadWiki() {
  wiki.value = await fmsApi.getLogWiki();
  const first = wiki.value[0];
  if (first) {
    wikiTitle.value = first.title;
    wikiBody.value = first.body;
  }
}

async function ask() {
  if (!question.value.trim()) return;
  loading.value = true;
  answer.value = '';
  sql.value = '';
  rows.value = [];
  passages.value = [];
  try {
    const result = await fmsApi.analyzeLogs(question.value, mode.value);
    answer.value = result?.answer || '';
    sql.value = result?.sql || '';
    rows.value = result?.rows || [];
    passages.value = result?.passages || [];
  } catch (err: any) {
    answer.value = `分析请求异常: ${err.message || '网络错误'}`;
  } finally {
    loading.value = false;
  }
}

async function saveWiki() {
  saving.value = true;
  try {
    const id = wiki.value[0]?.id || 'log-guide';
    const result = await fmsApi.saveLogWiki(id, wikiTitle.value, wikiBody.value);
    window.$message?.[result.success ? 'success' : 'error'](result.message || '保存完成');
    await loadWiki();
  } finally {
    saving.value = false;
  }
}

onMounted(loadWiki);
</script>

<template>
  <div class="w-full max-w-6xl space-y-4 p-4">
    <!-- AI 工业调度诊断助手主卡片 -->
    <NCard title="🤖 AI 工业调度与排障助手 (Google Gemini Powered)" size="medium" class="shadow-sm">
      <template #header-extra>
        <div class="flex items-center gap-2">
          <span class="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-950 dark:text-green-300">
            <span class="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse"></span>
            Gemini 在线就绪
          </span>
          <router-link to="/logs/openapi" class="text-xs text-primary hover:underline">
            ⚙️ 接口模型配置
          </router-link>
        </div>
      </template>

      <div class="space-y-4">
        <!-- 快捷提问胶囊 -->
        <div>
          <div class="mb-1.5 text-xs font-semibold text-slate-500">⚡ 常用工业排障与统计指令:</div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="qp in quickPrompts"
              :key="qp.label"
              class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 transition hover:border-primary hover:bg-primary/5 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              @click="applyPrompt(qp)"
            >
              {{ qp.label }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div class="md:col-span-1">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">分析模式</label>
            <NSelect v-model:value="mode" :options="modeOptions" />
          </div>
          <div class="md:col-span-2">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">自然语言诊断提问 / 统计查询</label>
            <div class="flex gap-2">
              <NInput
                v-model:value="question"
                type="textarea"
                placeholder="例如：分析过去半小时内是否有车辆丢失心跳或路径死锁？"
                :rows="2"
                class="flex-1"
                @keydown.enter.prevent="ask"
              />
              <NButton
                type="primary"
                :loading="loading"
                :disabled="!question.trim()"
                class="h-auto px-6 font-semibold"
                @click="ask"
              >
                🚀 立即分析
              </NButton>
            </div>
          </div>
        </div>

        <!-- 分析结果展示区 -->
        <div v-if="loading" class="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 p-8 dark:border-slate-700">
          <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
          <div class="mt-3 text-xs text-slate-500">Google Gemini 正在综合检索日志流与规程资料进行智能诊断...</div>
        </div>

        <div v-else-if="answer || sql || rows.length || passages.length" class="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <!-- AI 核心回答 -->
          <div v-if="answer" class="rounded-lg border border-blue-100 bg-blue-50/40 p-3.5 text-xs text-slate-800 shadow-sm dark:border-blue-900/40 dark:bg-blue-950/20 dark:text-slate-200">
            <div class="mb-1.5 flex items-center justify-between font-bold text-blue-700 dark:text-blue-400">
              <span class="flex items-center gap-1.5">
                <span>🤖</span> AI 智能诊断结论
              </span>
              <span class="text-[10px] font-normal text-slate-400">由 Gemini 多模态推理生成</span>
            </div>
            <pre class="font-sans whitespace-pre-wrap leading-relaxed">{{ answer }}</pre>
          </div>

          <!-- 生成的 SQL 语句 (针对 Text-SQL) -->
          <div v-if="sql" class="rounded border border-slate-200 bg-slate-100 p-2.5 dark:border-slate-700 dark:bg-slate-800">
            <div class="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">生成的安全只读 SQL:</div>
            <code class="font-mono text-xs text-blue-600 dark:text-blue-400">{{ sql }}</code>
          </div>

          <!-- SQL 查询结果表格 -->
          <div v-if="rows.length" class="space-y-1">
            <div class="text-[11px] font-bold text-slate-600 dark:text-slate-300">查询数据明细 (共 {{ rows.length }} 条):</div>
            <div class="overflow-x-auto rounded border border-slate-200 dark:border-slate-700">
              <NDataTable
                :columns="Object.keys(rows[0]).map(key => ({ title: key, key }))"
                :data="rows"
                size="small"
                :max-height="240"
              />
            </div>
          </div>

          <!-- RAG 依据来源与检索片段 -->
          <div v-if="passages.length" class="space-y-2 pt-1">
            <div class="text-[11px] font-bold text-slate-600 dark:text-slate-300">📋 关联日志证据与规程依据 (共 {{ passages.length }} 条相关片段):</div>
            <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
              <div
                v-for="item in passages"
                :key="item.source + item.text"
                class="rounded border border-slate-200 bg-white p-2.5 text-[11px] shadow-2xs dark:border-slate-700 dark:bg-slate-800"
              >
                <div class="mb-1 flex items-center justify-between font-bold text-slate-700 dark:text-slate-300">
                  <span class="truncate">{{ item.source }}</span>
                  <span class="rounded bg-slate-100 px-1 py-0.5 text-[10px] text-slate-500 dark:bg-slate-700">相关度 {{ item.score }}</span>
                </div>
                <div class="font-mono text-slate-600 whitespace-pre-wrap dark:text-slate-400 line-clamp-4 hover:line-clamp-none">
                  {{ item.text }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 工业知识库 (Wiki) 管理卡片 -->
    <NCard title="📚 工业排障经验与工艺知识库 (Wiki Knowledge)" size="medium" class="shadow-sm">
      <div class="space-y-3">
        <NInput v-model:value="wikiTitle" placeholder="规程标题（例如：半导体设备互锁与 RCS 握手规范）" />
        <NInput
          v-model:value="wikiBody"
          type="textarea"
          :rows="8"
          placeholder="编写工业排障经验、标准错误代码解析与作业标准规程，供 AI 在 RAG 模式下召回参考..."
        />
        <div class="flex items-center justify-between">
          <span class="text-xs text-slate-400">
            知识库内容会自动向量化与关键词索引，提问时优先匹配高相关性条目。
          </span>
          <NButton type="primary" :loading="saving" @click="saveWiki">
            💾 保存知识库条目
          </NButton>
        </div>
      </div>
    </NCard>
  </div>
</template>
