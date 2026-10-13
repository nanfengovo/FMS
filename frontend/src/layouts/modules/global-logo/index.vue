<script setup lang="ts">
defineOptions({
  name: 'GlobalLogo'
});

interface Props {
  /** 展开时显示完整字标，收起时只留标识 */
  showTitle?: boolean;
}

withDefaults(defineProps<Props>(), {
  showTitle: true
});
</script>

<template>
  <RouterLink to="/" class="h-full w-full flex-center nowrap-hidden px-10px">
    <img
      src="/logo.svg"
      alt="调度 FMS"
      class="brand-logo"
      :class="showTitle ? 'brand-logo--full' : 'brand-logo--mark'"
    />
  </RouterLink>
</template>

<style scoped>
.brand-logo {
  display: block;
  object-fit: contain;
}

.brand-logo--full {
  width: 100%;
  height: 20px;
}

.brand-logo--mark {
  width: 28px;
  height: 28px;
  object-fit: cover;
  object-position: 84% center;
}

:global(.dark) .brand-logo {
  filter: brightness(2.15) saturate(1.15);
}
</style>
