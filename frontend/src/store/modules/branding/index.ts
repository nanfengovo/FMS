import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export const useBrandingStore = defineStore('branding', () => {
  const revision = ref(0);
  const logoUrl = computed(() => `/api/fms/branding/logo?v=${revision.value}`);

  function refreshLogo() {
    revision.value = Math.max(Date.now(), revision.value + 1);
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) favicon.href = logoUrl.value;
  }

  return { logoUrl, refreshLogo };
});
