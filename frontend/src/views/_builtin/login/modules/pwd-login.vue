<script setup lang="ts">
import { computed, inject, onMounted, reactive, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';
import { localStg } from '@/utils/storage';
import { $t } from '@/locales';

defineOptions({
  name: 'PwdLogin'
});

const authStore = useAuthStore();
const { formRef, validate } = useNaiveForm();
const triggerLoginConvergence = inject<(() => void) | null>('triggerLoginConvergence', null);
const cancelLoginConvergence = inject<(() => void) | null>('cancelLoginConvergence', null);

interface FormModel {
  userName: string;
  password: string;
}

const model: FormModel = reactive({
  userName: 'admin',
  password: 'admin123'
});

const rememberMe = ref(false);
const loginError = ref('');

const rules = computed<Record<keyof FormModel, App.Global.FormRule[]>>(() => {
  const { formRules } = useFormRules();

  return {
    userName: formRules.userName,
    password: formRules.pwd
  };
});

onMounted(() => {
  const remembered = localStg.get('loginUserName');
  if (remembered) {
    model.userName = remembered;
    model.password = '';
    rememberMe.value = true;
  }
});

function persistRememberMe() {
  if (rememberMe.value) {
    localStg.set('loginUserName', model.userName.trim());
  } else {
    localStg.remove('loginUserName');
  }
}

async function handleSubmit() {
  loginError.value = '';
  await validate();
  triggerLoginConvergence?.();
  persistRememberMe();
  await authStore.login(model.userName, model.password);
  if (!authStore.isLogin) {
    cancelLoginConvergence?.();
    loginError.value = $t('page.login.console.loginFailed');
  }
}

type AccountKey = 'admin' | 'operator' | 'safety' | 'viewer';

interface Account {
  key: AccountKey;
  labelKey: App.I18n.I18nKey;
  badge: string;
  roleDesc: string;
  userName: string;
  password: string;
}

const accounts: Account[] = [
  { key: 'admin', labelKey: 'page.login.pwdLogin.admin', badge: '超管', roleDesc: '全权限', userName: 'admin', password: 'admin123' },
  { key: 'operator', labelKey: 'page.login.pwdLogin.operator', badge: '调度', roleDesc: '产线协同', userName: 'operator', password: 'operator123' },
  { key: 'safety', labelKey: 'page.login.pwdLogin.safety', badge: '安全', roleDesc: '联锁防护', userName: 'safety', password: 'safety123' },
  { key: 'viewer', labelKey: 'page.login.pwdLogin.viewer', badge: '访客', roleDesc: '孪生大屏', userName: 'viewer', password: 'viewer123' }
];

async function handleAccountLogin(account: Account) {
  loginError.value = '';
  model.userName = account.userName;
  model.password = account.password;
  triggerLoginConvergence?.();
  persistRememberMe();
  await authStore.login(account.userName, account.password);
  if (!authStore.isLogin) {
    cancelLoginConvergence?.();
    loginError.value = $t('page.login.console.demoFailed');
  }
}
</script>

<template>
  <NForm ref="formRef" :model="model" :rules="rules" size="large" :show-label="false" @keyup.enter="handleSubmit">
    <NAlert v-if="loginError" type="error" :bordered="false" class="mb-14px fab-alert" :title="loginError" />

    <div class="form-item-wrap">
      <label class="form-field-label">
        <span class="label-code">01 // ID</span>
        <span>账号工号</span>
      </label>
      <NFormItem path="userName">
        <NInput
          v-model:value="model.userName"
          :placeholder="$t('page.login.common.userNamePlaceholder')"
          class="fab-input"
        >
          <template #prefix>
            <div class="input-icon">
              <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor">
                <path fill-rule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clip-rule="evenodd" />
              </svg>
            </div>
          </template>
        </NInput>
      </NFormItem>
    </div>

    <div class="form-item-wrap">
      <label class="form-field-label">
        <span class="label-code">02 // KEY</span>
        <span>访问密匙</span>
      </label>
      <NFormItem path="password">
        <NInput
          v-model:value="model.password"
          type="password"
          show-password-on="click"
          :placeholder="$t('page.login.common.passwordPlaceholder')"
          class="fab-input"
        >
          <template #prefix>
            <div class="input-icon">
              <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor">
                <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd" />
              </svg>
            </div>
          </template>
        </NInput>
      </NFormItem>
    </div>

    <div class="form-options">
      <NCheckbox v-model:checked="rememberMe" class="fab-checkbox">
        {{ $t('page.login.pwdLogin.rememberMe') }}
      </NCheckbox>
      <span class="hint-muted">{{ $t('page.login.console.forgotUnused') }}</span>
    </div>

    <div class="submit-wrap">
      <button
        type="button"
        class="fab-submit-btn"
        :disabled="authStore.loginLoading"
        @click="handleSubmit"
      >
        <span class="btn-glow" />
        <span class="btn-text">
          <span v-if="authStore.loginLoading" class="btn-spinner" />
          {{ authStore.loginLoading ? '正在接入调度中枢...' : '接入调度中枢 · 确认' }}
        </span>
        <span class="btn-arrow">→</span>
      </button>
    </div>

    <!-- Quick Role Switcher (演示账号 / 快捷接入) -->
    <div class="demo-section">
      <div class="demo-divider">
        <span class="divider-line" />
        <span class="divider-text">DEMO ACCOUNTS // 快捷授权身份</span>
        <span class="divider-line" />
      </div>

      <div class="role-grid">
        <button
          v-for="item in accounts"
          :key="item.key"
          type="button"
          class="role-card"
          :class="`role-card--${item.key}`"
          @click="handleAccountLogin(item)"
        >
          <div class="role-card__top">
            <span class="role-badge">{{ item.badge }}</span>
            <span class="role-desc">{{ item.roleDesc }}</span>
          </div>
          <div class="role-card__name">{{ $t(item.labelKey) }}</div>
        </button>
      </div>
    </div>
  </NForm>
</template>

<style scoped>
.form-item-wrap {
  margin-bottom: 8px;
}

.form-field-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  margin-bottom: 6px;
  color: var(--card-field-label);
}

.label-code {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 10px;
  font-weight: 700;
  color: var(--card-accent);
  opacity: 0.9;
}

.input-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--card-icon-color);
  opacity: 0.75;
  transition: all 0.2s ease;
}

.form-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 10px 0 18px;
  font-size: 12px;
}

.hint-muted {
  font-size: 12px;
  color: var(--card-muted);
  cursor: pointer;
  transition: color 0.2s ease;
}

.hint-muted:hover {
  color: var(--card-accent);
}

/* ── Primary Submit Button ─────────────────────────────────────────────────── */
.submit-wrap {
  margin-bottom: 20px;
}

.fab-submit-btn {
  position: relative;
  width: 100%;
  height: 48px;
  border-radius: 12px;
  border: 1px solid var(--card-btn-border);
  background: var(--card-btn-bg);
  color: var(--card-btn-fg);
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  cursor: pointer;
  overflow: hidden;
  box-shadow: var(--card-btn-shadow);
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.fab-submit-btn:hover:not(:disabled) {
  transform: translateY(-1.5px);
  box-shadow: var(--card-btn-shadow-hover);
  background: var(--card-btn-bg-hover);
  border-color: var(--card-btn-border-hover);
}

.fab-submit-btn:active:not(:disabled) {
  transform: translateY(0.5px);
}

.fab-submit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn-arrow {
  font-family: system-ui, sans-serif;
  font-size: 16px;
  transition: transform 0.2s ease;
}

.fab-submit-btn:hover .btn-arrow {
  transform: translateX(4px);
}

.btn-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-right: 6px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ── Demo Accounts Section ─────────────────────────────────────────────────── */
.demo-section {
  margin-top: 14px;
}

.demo-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: var(--card-divider);
}

.divider-text {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--card-muted);
}

.role-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.role-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--card-chip-border);
  background: var(--card-chip-bg);
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
}

.role-card:hover {
  background: var(--card-chip-bg-hover);
  border-color: var(--card-accent);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px var(--card-chip-shadow);
}

.role-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 3px;
}

.role-badge {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 9px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 3px;
  background: var(--card-badge-bg);
  color: var(--card-accent);
}

.role-desc {
  font-size: 9px;
  color: var(--card-muted);
}

.role-card__name {
  font-size: 12px;
  font-weight: 600;
  color: var(--card-chip-fg);
}
</style>
