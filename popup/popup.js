// ===== AI 划词助手 - Popup Script =====

// 提供商预设
const PROVIDER_PRESETS = {
  openai: { base: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'], defaultModel: 'gpt-4o-mini', getKeyUrl: 'https://platform.openai.com/api-keys' },
  claude: { base: 'https://api.anthropic.com/v1', models: ['claude-sonnet-4-6', 'claude-opus-4-8', 'claude-haiku-4-5'], defaultModel: 'claude-haiku-4-5', getKeyUrl: 'https://console.anthropic.com/settings/keys' },
  deepseek: { base: 'https://api.deepseek.com/v1', models: ['deepseek-chat', 'deepseek-coder'], defaultModel: 'deepseek-chat', getKeyUrl: 'https://platform.deepseek.com/api_keys' },
  moonshot: { base: 'https://api.moonshot.cn/v1', models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'], defaultModel: 'moonshot-v1-8k', getKeyUrl: 'https://platform.moonshot.cn/console/api-keys' },
  qwen: { base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: ['qwen-plus', 'qwen-max', 'qwen-turbo'], defaultModel: 'qwen-plus', getKeyUrl: 'https://dashscope.console.aliyun.com/apiKey' },
  custom: { base: '', models: [], defaultModel: '', getKeyUrl: '' }
};

// DOM 元素
const providerSelect = document.getElementById('provider');
const modelSelect = document.getElementById('model');
const apiKeyInput = document.getElementById('api-key');
const apiBaseInput = document.getElementById('api-base');
const toggleKeyBtn = document.getElementById('toggle-key');
const getKeyLink = document.getElementById('get-key-link');
const saveBtn = document.getElementById('save-settings');
const statusEl = document.getElementById('status-message');
const enableTranslate = document.getElementById('enable-translate');
const enablePolish = document.getElementById('enable-polish');
const enableSummarize = document.getElementById('enable-summarize');
const enableExplain = document.getElementById('enable-explain');
const openSettings = document.getElementById('open-settings');

// ===== 初始化 =====
async function init() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
    if (response?.settings) {
      applySettings(response.settings);
    }
  } catch (e) {
    console.error('加载设置失败:', e);
  }
}

function applySettings(settings) {
  providerSelect.value = settings.provider || 'openai';
  apiKeyInput.value = settings.apiKey || '';
  apiBaseInput.value = settings.apiBase || '';
  enableTranslate.checked = settings.enableTranslate !== false;
  enablePolish.checked = settings.enablePolish !== false;
  enableSummarize.checked = settings.enableSummarize !== false;
  enableExplain.checked = settings.enableExplain !== false;

  updateModelOptions(settings.provider);
  modelSelect.value = settings.model || PROVIDER_PRESETS[settings.provider]?.defaultModel || '';
}

// ===== 提供商切换 =====
providerSelect.addEventListener('change', () => {
  const provider = providerSelect.value;
  updateModelOptions(provider);
  updateApiBase(provider);
  updateGetKeyUrl(provider);
});

function updateModelOptions(provider) {
  const preset = PROVIDER_PRESETS[provider];
  modelSelect.innerHTML = '';

  if (preset && preset.models.length > 0) {
    preset.models.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      modelSelect.appendChild(opt);
    });
    modelSelect.value = preset.defaultModel;
  }

  if (provider === 'custom') {
    apiBaseInput.placeholder = 'https://your-api.com/v1';
    apiBaseInput.value = '';
  }
}

function updateApiBase(provider) {
  const preset = PROVIDER_PRESETS[provider];
  if (preset && preset.base && provider !== 'custom') {
    apiBaseInput.value = preset.base;
    apiBaseInput.placeholder = preset.base;
  }
}

function updateGetKeyUrl(provider) {
  const preset = PROVIDER_PRESETS[provider];
  if (preset?.getKeyUrl) {
    getKeyLink.href = preset.getKeyUrl;
    getKeyLink.style.display = 'inline-block';
  } else {
    getKeyLink.style.display = 'none';
  }
}

// ===== 显示/隐藏 API Key =====
toggleKeyBtn.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyBtn.textContent = isPassword ? '🙈' : '👁️';
});

// ===== 保存设置 =====
saveBtn.addEventListener('click', async () => {
  const settings = {
    provider: providerSelect.value,
    apiKey: apiKeyInput.value.trim(),
    apiBase: apiBaseInput.value.trim() || PROVIDER_PRESETS[providerSelect.value]?.base || '',
    model: modelSelect.value,
    enableTranslate: enableTranslate.checked,
    enablePolish: enablePolish.checked,
    enableSummarize: enableSummarize.checked,
    enableExplain: enableExplain.checked
  };

  // 如果没有填 apiBase，使用预设
  if (!settings.apiBase && providerSelect.value !== 'custom') {
    settings.apiBase = PROVIDER_PRESETS[providerSelect.value]?.base || '';
  }

  try {
    await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings });
    showStatus('✅ 设置已保存', 'success');
  } catch (e) {
    showStatus('❌ 保存失败：' + e.message, 'error');
  }
});

// ===== 打开完整设置 =====
openSettings.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// ===== 状态提示 =====
function showStatus(msg, type) {
  statusEl.textContent = msg;
  statusEl.className = 'popup-status ' + type;
  setTimeout(() => {
    statusEl.textContent = '';
    statusEl.className = 'popup-status';
  }, 2500);
}

// ===== 快捷键保存 =====
// Ctrl/Cmd + Enter 保存
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    saveBtn.click();
  }
});

// 启动
init();
