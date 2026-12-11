<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NModal } from 'naive-ui';
import { resetLogo, uploadLogo } from '@/service/api/branding';
import { useBrandingStore } from '@/store/modules/branding';
import BrandLogo from '@/components/common/brand-logo.vue';

const branding = useBrandingStore();
const visible = ref(false);
const saving = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const selectedFile = ref<File | null>(null);
const previewUrl = ref('');
let selectionVersion = 0;

function clearSelection() {
  selectionVersion += 1;
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = '';
  selectedFile.value = null;
  if (fileInput.value) fileInput.value.value = '';
}

function selectFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  clearSelection();
  if (file.size > 10 * 1024 * 1024) {
    window.$message?.error('Logo 文件不能超过 10 MB');
    input.value = '';
    return;
  }

  const version = ++selectionVersion;
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    if (version !== selectionVersion) {
      URL.revokeObjectURL(url);
      return;
    }
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = url;
    selectedFile.value = file;
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    if (version === selectionVersion) window.$message?.error('无法读取该图片，请选择浏览器支持的图片');
    input.value = '';
  };
  image.src = url;
}

async function save() {
  if (!selectedFile.value) return;
  saving.value = true;
  try {
    await uploadLogo(selectedFile.value);
    branding.refreshLogo();
    visible.value = false;
    window.$message?.success('Logo 已更新');
  } catch (error) {
    window.$message?.error(error instanceof Error ? error.message : 'Logo 更新失败');
  } finally {
    saving.value = false;
  }
}

async function restoreDefault() {
  saving.value = true;
  try {
    await resetLogo();
    branding.refreshLogo();
    visible.value = false;
    window.$message?.success('已恢复默认 Logo');
  } catch (error) {
    window.$message?.error(error instanceof Error ? error.message : '恢复默认 Logo 失败');
  } finally {
    saving.value = false;
  }
}

watch(visible, value => { if (!value) clearSelection(); });
onBeforeUnmount(clearSelection);
</script>

<template>
  <NButton quaternary size="small" aria-label="更换 Logo" @click="visible = true">
    <template #icon><span class="i-carbon-image" /></template>
    <span class="hidden sm:inline">更换 Logo</span>
  </NButton>
  <NModal
    v-model:show="visible"
    preset="card"
    title="平台 Logo"
    class="branding-dialog"
    :mask-closable="!saving"
    :closable="!saving"
    :close-on-esc="!saving"
  >
    <div class="branding-preview">
      <img v-if="previewUrl" :src="previewUrl" alt="待上传的 Logo 预览" />
      <BrandLogo v-else class="branding-current" />
    </div>
    <p class="branding-help">支持 PNG、JPG、WebP、GIF、SVG、ICO、AVIF、BMP，最大 10 MB。</p>
    <input ref="fileInput" class="sr-only" type="file" accept="image/*,.svg,.ico,.avif,.bmp" @change="selectFile" />
    <div class="branding-actions">
      <NButton :disabled="saving" @click="fileInput?.click()">选择图片</NButton>
      <NButton :disabled="saving" @click="restoreDefault">恢复默认</NButton>
      <NButton type="primary" :disabled="!selectedFile" :loading="saving" @click="save">保存 Logo</NButton>
    </div>
  </NModal>
</template>

<style scoped>
.branding-dialog {
  width: min(440px, 92vw);
}

.branding-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 150px;
  padding: 18px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 12px;
}

.branding-preview img,
.branding-current {
  max-width: 100%;
  max-height: 120px;
  object-fit: contain;
}

.branding-current {
  width: 100%;
  height: 120px;
}

.branding-help {
  margin: 12px 0 16px;
  color: #64748b;
  font-size: 12px;
}

.branding-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
