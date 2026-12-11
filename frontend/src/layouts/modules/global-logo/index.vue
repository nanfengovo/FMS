<script setup lang="ts">
import BrandLogo from '@/components/common/brand-logo.vue';

defineOptions({
  name: 'GlobalLogo'
});

interface Props {
  showTitle?: boolean;
}

withDefaults(defineProps<Props>(), {
  showTitle: true
});
</script>

<template>
  <RouterLink to="/" class="h-full w-full flex-center nowrap-hidden px-10px" aria-label="FMS 调度平台首页">
    <BrandLogo class="brand-image" :class="showTitle ? 'brand-image--expanded' : 'brand-image--collapsed'" />
    <span v-if="showTitle" class="brand-title">调度平台</span>
  </RouterLink>
</template>

<style scoped>
.brand-image {
  height: 34px;
  flex-shrink: 0;
}

.brand-image--expanded {
  width: 72px;
}

.brand-image--collapsed {
  width: 34px;
}

.brand-title {
  margin-left: 8px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
</style>
