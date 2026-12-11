<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { fmsApi } from '@/service/api/fms';

const form = ref({
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
  model: 'gemini-flash-lite-latest',
  embeddingModel: '',
  apiKey: '',
  schemeName: '',
  headerName: 'Authorization',
  queryName: '',
  openApiJson: ''
});

const mask = ref('');
const saving = ref(false);
const testing = ref(false);
const loadingModels = ref(false);
const availableModels = ref<Array<{ id: string; displayName: string; description: string; recommended: boolean }>>([]);
const testResult = ref<{ success: boolean; message: string; latencyMs: number; reply?: string } | null>(null);

const presets = [
  {
    name: 'Google Gemini (极速推理)',
    tag: '推荐 / 实时诊断',
    color: '#4285F4',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-lite-latest',
    headerName: 'Authorization',
    note: '轻量极速，低延迟免拥塞，推荐调度日志诊断'
  },
  {
    name: 'Google Gemini (深度分析)',
    tag: '官方标准主力',
    color: '#1A73E8',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-latest',
    headerName: 'Authorization',
    note: '全功能多模态与深度代码/SQL 分析'
  },
  {
    name: 'Google Gemini (中转反代)',
    tag: '国内免代理方案',
    color: '#0F9D58',
    baseUrl: 'https://api.openai-proxy.org/v1',
    model: 'gemini-flash-lite-latest',
    headerName: 'Authorization',
    note: '通过 OneAPI / NewAPI / 自建反向代理接入'
  },
  {
    name: 'DeepSeek 官方',
    tag: '国产极速直连',
    color: '#4E5BA6',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    headerName: 'Authorization',
    note: '国内免代理，强劲代码与 Text-SQL 能力'
  }
];

const defaultFallbackOptions = [
  { label: '⭐ [推荐/极速免拥塞] gemini-flash-lite-latest', value: 'gemini-flash-lite-latest' },
  { label: '⭐ [推荐/官方主力] gemini-flash-latest', value: 'gemini-flash-latest' },
  { label: '⭐ [新一代] gemini-3.8-flash', value: 'gemini-3.8-flash' },
  { label: '💎 [深度推理] gemini-pro-latest', value: 'gemini-pro-latest' },
  { label: '🚀 [国产直连] deepseek-chat', value: 'deepseek-chat' },
  { label: '🤖 [OpenAI] gpt-4o-mini', value: 'gpt-4o-mini' }
];

const modelSelectOptions = computed(() => {
  if (availableModels.value.length === 0) {
    return defaultFallbackOptions;
  }
  return availableModels.value.map(m => {
    const star = m.recommended ? '⭐ [推荐] ' : '';
    const extra = m.displayName && m.displayName !== m.id ? ` (${m.displayName})` : '';
    return {
      label: `${star}${m.id}${extra}`,
      value: m.id
    };
  });
});

async function fetchModels() {
  loadingModels.value = true;
  try {
    const res = await fmsApi.listLogModels(form.value);
    if (res.success && res.models && res.models.length > 0) {
      availableModels.value = res.models;
      window.$message?.success(`成功获取 ${res.models.length} 个可用模型！`);
      const hasCurrent = res.models.some(m => m.id === form.value.model);
      if (!hasCurrent || form.value.model.includes('2.5-flash')) {
        const topRec = res.models.find(m => m.recommended) || res.models[0];
        if (topRec) {
          form.value.model = topRec.id;
          window.$message?.info(`已为您自动切换到有效推荐模型: ${topRec.id}`);
        }
      }
    } else {
      window.$message?.warning(res.message || '未能拉取到模型列表');
    }
  } catch (err: any) {
    window.$message?.error(err.message || '获取模型列表失败');
  } finally {
    loadingModels.value = false;
  }
}

function applyPreset(p: typeof presets[0]) {
  form.value.baseUrl = p.baseUrl;
  form.value.model = p.model;
  form.value.headerName = p.headerName;
  testResult.value = null;
  window.$message?.info(`已载入「${p.name}」配置模板`);
  if (form.value.apiKey || mask.value) {
    fetchModels();
  }
}

async function load() {
  const data = await fmsApi.getLogSettings();
  if (!data) return;
  form.value.baseUrl = data.baseUrl || form.value.baseUrl;
  form.value.model = (data.model && data.model !== 'gemini-2.5-flash') ? data.model : 'gemini-flash-lite-latest';
  form.value.embeddingModel = data.embeddingModel || '';
  form.value.schemeName = data.schemeName || '';
  form.value.headerName = data.headerName || 'Authorization';
  form.value.queryName = data.queryName || '';
  form.value.openApiJson = data.openApiJson || '';
  mask.value = data.apiKeyMask || '';

  if (data.hasKey) {
    fetchModels();
  }
}

async function save() {
  saving.value = true;
  try {
    const result = await fmsApi.saveLogSettings(form.value);
    window.$message?.[result.success ? 'success' : 'error'](result.message || '保存完成');
    form.value.apiKey = '';
    await load();
  } finally {
    saving.value = false;
  }
}

async function runTest() {
  testing.value = true;
  testResult.value = null;
  try {
    const res = await fmsApi.testLogSettings(form.value);
    testResult.value = res;
    if (res.success) {
      window.$message?.success(`连通测试成功！响应耗时: ${res.latencyMs}ms`);
    } else {
      window.$message?.error(res.message || '连通失败');
    }
  } catch (err: any) {
    testResult.value = {
      success: false,
      message: err.message || '测试网络异常',
      latencyMs: 0
    };
  } finally {
    testing.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="w-full max-w-5xl space-y-4 p-4">
    <!-- 快捷预设模版 -->
    <NCard title="⚡ 模型服务商一键配置预设" size="small" class="shadow-sm">
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="p in presets"
          :key="p.name"
          class="group relative flex cursor-pointer flex-col justify-between rounded-lg border border-slate-200 bg-white p-3.5 transition-all hover:border-primary hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          @click="applyPreset(p)"
        >
          <div>
            <div class="flex items-center justify-between">
              <span class="font-semibold text-slate-800 dark:text-slate-100">{{ p.name }}</span>
              <span
                class="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                :style="{ backgroundColor: p.color }"
              >
                {{ p.tag }}
              </span>
            </div>
            <div class="mt-2 text-xs font-mono text-slate-500 truncate" :title="p.model">
              {{ p.model }}
            </div>
            <div class="mt-1 text-xs text-slate-400">
              {{ p.note }}
            </div>
          </div>
          <div class="mt-3 text-right">
            <span class="text-xs font-medium text-primary group-hover:underline">点击应用模板 →</span>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 配置表单与测试 -->
    <NCard title="🤖 大模型接口与密钥配置" size="medium" class="shadow-sm">
      <template #header-extra>
        <span class="text-xs text-slate-500">
          当前已保存密钥: <code class="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800 font-mono">{{ mask || '未配置' }}</code>（若不修改密钥可留空）
        </span>
      </template>

      <div class="space-y-4">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <NFormItem label="兼容端点地址 (Base URL)" :show-feedback="false">
            <NInput v-model:value="form.baseUrl" placeholder="https://generativelanguage.googleapis.com/v1beta/openai" />
          </NFormItem>

          <NFormItem label="模型名称 (Model)" :show-feedback="false">
            <div class="flex w-full items-center gap-2">
              <NSelect
                v-model:value="form.model"
                :options="modelSelectOptions"
                filterable
                tag
                placeholder="选择模型或直接输入，支持搜索"
                class="flex-1"
              />
              <NButton
                secondary
                type="info"
                :loading="loadingModels"
                title="根据当前 API Key 与端点地址拉取云端可用模型列表"
                @click="fetchModels"
              >
                🔄 拉取可用模型
              </NButton>
            </div>
          </NFormItem>
        </div>

        <NFormItem label="API Key (密钥)" :show-feedback="false">
          <NInput
            v-model:value="form.apiKey"
            type="password"
            show-password-on="click"
            placeholder="填写 Google Gemini API Key (AIzaSy...) 或中转 Token，留空表示保留原密钥"
            @blur="fetchModels"
          />
        </NFormItem>

        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <NFormItem label="请求头名称 (Header)" :show-feedback="false">
            <NInput v-model:value="form.headerName" placeholder="默认 Authorization" />
          </NFormItem>

          <NFormItem label="URL 查询参数名 (Query)" :show-feedback="false">
            <NInput v-model:value="form.queryName" placeholder="留空 (若使用 ?key= 则填 key)" />
          </NFormItem>

          <NFormItem label="Security Scheme" :show-feedback="false">
            <NInput v-model:value="form.schemeName" placeholder="留空自动适配" />
          </NFormItem>
        </div>

        <!-- 连通性测试结果面板 -->
        <div
          v-if="testResult"
          class="rounded-lg border p-3 text-xs"
          :class="testResult.success ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300' : 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'"
        >
          <div class="flex items-center justify-between font-bold">
            <span>{{ testResult.success ? '✅ 测试连通成功' : '❌ 连通测试失败' }}</span>
            <span v-if="testResult.latencyMs">耗时: {{ testResult.latencyMs }}ms</span>
          </div>
          <div class="mt-1 font-mono text-[11px] whitespace-pre-wrap">{{ testResult.message }}</div>
          <div v-if="testResult.reply" class="mt-2 rounded bg-black/5 p-2 font-mono text-[11px] dark:bg-white/5">
            <strong>模型回复:</strong> {{ testResult.reply }}
          </div>
        </div>

        <div class="flex items-center justify-end gap-3 pt-2">
          <NButton
            secondary
            type="warning"
            :loading="testing"
            @click="runTest"
          >
            ⚡ 测试连接 / 连通性校验
          </NButton>
          <NButton
            type="primary"
            :loading="saving"
            @click="save"
          >
            💾 保存配置
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- Google Gemini 配置全流程指南 -->
    <NCard title="📖 Google Gemini 详细配置与使用指南" size="small" class="shadow-sm">
      <div class="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <div class="flex items-start gap-2">
          <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">1</span>
          <div>
            <strong>为什么会提示 404 (gemini-2.5-flash is no longer available)?</strong>
            Google 官方云端接口近期停用了旧版 <code>gemini-2.5-flash</code>。推荐改用：
            <span class="font-mono font-bold text-primary">gemini-flash-lite-latest</span>（极速低延迟、适合高并发调度）或
            <span class="font-mono font-bold text-primary">gemini-flash-latest</span>（全能标准版）或
            <span class="font-mono font-bold text-primary">gemini-3.8-flash</span>。点击上方「🔄 拉取可用模型」按钮即可根据您的 API Key 实时读取并填充！
          </div>
        </div>

        <div class="flex items-start gap-2">
          <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">2</span>
          <div>
            <strong>获取 API Key:</strong> 访问 Google 官方开发者控制台
            <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-primary underline">Google AI Studio (aistudio.google.com)</a>
            登录并点击 <code>"Create API key"</code>，复制生成的密钥（通常为 <code>AIzaSy...</code> 开头）。
          </div>
        </div>

        <div class="flex items-start gap-2">
          <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">3</span>
          <div>
            <strong>网络环境与中转选项:</strong>
            因 Google 官方地址在国内可能受网络策略限制，若测试提示连接超时：
            <ul class="list-disc pl-5 mt-1 space-y-0.5">
              <li><strong>方案 A（本地代理）:</strong> 确保后台运行所在机器开启系统代理（本系统后台已原生支持 7890/7897 端口自动检测）。</li>
              <li><strong>方案 B（反代中转）:</strong> 使用海外中转/代理网关（如 OneAPI / NewAPI / 自建 Cloudflare Worker 反向代理），将兼容地址填入代理的 <code>/v1</code> 即可免代理直连。</li>
            </ul>
          </div>
        </div>

        <div class="flex items-start gap-2">
          <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">4</span>
          <div>
            <strong>调度智能实战场景:</strong> 保存配置后，进入左侧导航
            <span class="font-semibold text-primary">「日志中心」→「AI 分析」</span>，系统将利用 Gemini 实现：
            <ul class="list-disc pl-5 mt-1 space-y-0.5">
              <li><strong>RAG 调度日志诊断:</strong> 结合最近 400 条日志与调度 Wiki，自动定位 AMR 丢包、对接阻断、充电异常根本原因。</li>
              <li><strong>Text-to-SQL 智能查询:</strong> 用自然语言（如 "统计过去1小时内各个搬运任务的失败率"）自动生成并执行合规查询。</li>
            </ul>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>
