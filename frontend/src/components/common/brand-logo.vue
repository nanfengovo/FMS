<script setup lang="ts">
import { ref, watch } from 'vue';
import { useBrandingStore } from '@/store/modules/branding';

const branding = useBrandingStore();
const failed = ref(false);

watch(() => branding.logoUrl, () => { failed.value = false; });
</script>

<template>
  <span class="brand-logo">
    <img v-if="!failed" :src="branding.logoUrl" alt="FMS 平台标识" @error="failed = true" />
    <span v-else class="brand-fallback">FMS</span>
  </span>
</template>

<style scoped>
.brand-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.brand-logo img {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}

.brand-fallback {
  color: rgb(var(--primary-color));
  font-weight: 800;
}
</style>
