// ===== AI 划词助手 - Options Script =====

const PROVIDER_PRESETS = {
  openai: { base: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'], defaultModel: 'gpt-4o-mini', getKeyUrl: 'https://platform.openai.com/api-keys' },
  claude: { base: 'https://api.anthropic.com/v1', models: ['claude-sonnet-4-6', 'claude-opus-4-8', 'claude-haiku-4-5'], defaultModel: 'claude-haiku-4-5', getKeyUrl: 'https://console.anthropic.com/settings/keys' },
  deepseek: { base: 'https://api.deepseek.com/v1', models: ['deepseek-chat', 'deepseek-coder'], defaultModel: 'deepseek-chat', getKeyUrl: 'https://platform.deepseek.com/api_keys' },
  moonshot: { base: 'https://api.moonshot.cn/v1', models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'], defaultModel: 'moonshot-v1-8k', getKeyUrl: 'https://platform.moonshot.cn/console/api-keys' },
  qwen: { base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: ['qwen-plus', 'qwen-max', 'qwen-turbo'], defaultModel: 'qwen-plus', getKeyUrl: 'https://dashscope.console.aliyun.com/apiKey' },
  custom: { base: '', models: [], defaultModel: '', getKeyUrl: '' }
};

const DEFAULT_PROMPTS = {
  translate: '请将以下文本翻译成中文，只输出翻译结果：',
  translateToEnglish: 'Please translate the following text to English, output only the translation result:',
  polish: '请润色以下文本，使其表达更流畅、更专业，保持原意不变，只输出润色后的结果：',
  summarize: '请用简洁的语言总结以下内容，提炼核心要点，使用要点列表形式输出：',
  explain: '请用通俗易懂的语言解释以下概念/内容，如果涉及专业术语请特别说明：'
};

let currentSettings = {};

// ===== 初始化 =====
async function init() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
    if (response?.settings) {
      currentSettings = response.settings;
      applyAllSettings(currentSettings);
    }
  } catch (e) {
    console.error('加载设置失败:', e);
    showToast('加载设置失败', 'error');
  }

  bindEvents();
}

function applyAllSettings(settings) {
  // API
  document.getElementById('opt-provider').value = settings.provider || 'openai';
  document.getElementById('opt-api-key').value = settings.apiKey || '';
  document.getElementById('opt-api-base').value = settings.apiBase || '';
  updateModelSelect(settings.provider);
  document.getElementById('opt-model').value = settings.model || '';

  // Features
  document.getElementById('opt-enable-translate').checked = settings.enableTranslate !== false;
  document.getElementById('opt-enable-polish').checked = settings.enablePolish !== false;
  document.getElementById('opt-enable-summarize').checked = settings.enableSummarize !== false;
  document.getElementById('opt-enable-explain').checked = settings.enableExplain !== false;

  // Prompts
  document.getElementById('opt-prompt-translate').value = settings.prompts?.translate || DEFAULT_PROMPTS.translate;
  document.getElementById('opt-prompt-polish').value = settings.prompts?.polish || DEFAULT_PROMPTS.polish;
  document.getElementById('opt-prompt-summarize').value = settings.prompts?.summarize || DEFAULT_PROMPTS.summarize;
  document.getElementById('opt-prompt-explain').value = settings.prompts?.explain || DEFAULT_PROMPTS.explain;

  // Appearance
  document.querySelector(`input[name="theme"][value="${settings.theme || 'auto'}"]`).checked = true;
  document.querySelector(`input[name="icon-position"][value="${settings.iconPosition || 'right'}"]`).checked = true;
  document.getElementById('opt-font-size').value = settings.resultFontSize || '14px';
  document.getElementById('opt-max-history').value = settings.maxHistory || 20;

  // Update get key link
  updateGetKeyLink(settings.provider);
}

// ===== 事件绑定 =====
function bindEvents() {
  // 侧边栏导航
  document.querySelectorAll('.sidebar-nav-item').forEach(item => {
    item.addEventListener('click', () => switchSection(item.dataset.section));
  });

  // 提供商切换
  document.getElementById('opt-provider').addEventListener('change', (e) => {
    updateModelSelect(e.target.value);
    updateApiBase(e.target.value);
    updateGetKeyLink(e.target.value);
  });

  // 显示/隐藏 key
  document.getElementById('opt-toggle-key').addEventListener('click', () => {
    const input = document.getElementById('opt-api-key');
    const btn = document.getElementById('opt-toggle-key');
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    btn.textContent = isPassword ? '🙈' : '👁️';
  });

  // API
  document.getElementById('opt-save-api').addEventListener('click', saveAPISettings);
  document.getElementById('opt-test-connection').addEventListener('click', testConnection);
  document.getElementById('opt-save-features').addEventListener('click', saveFeatureSettings);
  document.getElementById('opt-save-prompts').addEventListener('click', savePromptSettings);
  document.getElementById('opt-reset-prompts').addEventListener('click', resetPrompts);
  document.getElementById('opt-save-appearance').addEventListener('click', saveAppearanceSettings);
  document.getElementById('opt-refresh-history').addEventListener('click', loadHistory);
  document.getElementById('opt-clear-history').addEventListener('click', clearAllHistory);
  document.getElementById('opt-open-shortcuts').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });
}

// ===== 导航切换 =====
function switchSection(sectionId) {
  document.querySelectorAll('.sidebar-nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.section === sectionId);
  });
  document.querySelectorAll('.options-section').forEach(section => {
    section.classList.toggle('active', section.id === `section-${sectionId}`);
  });

  if (sectionId === 'history') loadHistory();
}

// ===== 模型选择更新 =====
function updateModelSelect(provider) {
  const preset = PROVIDER_PRESETS[provider];
  const select = document.getElementById('opt-model');
  select.innerHTML = '';

  if (preset?.models?.length > 0) {
    preset.models.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      select.appendChild(opt);
    });
    select.value = currentSettings.model || preset.defaultModel;
  }

  if (provider === 'custom') {
    document.getElementById('opt-api-base').placeholder = 'https://your-api.com/v1';
  }
}

function updateApiBase(provider) {
  const preset = PROVIDER_PRESETS[provider];
  if (preset?.base && provider !== 'custom') {
    document.getElementById('opt-api-base').value = preset.base;
  }
}

function updateGetKeyLink(provider) {
  const preset = PROVIDER_PRESETS[provider];
  const link = document.getElementById('opt-get-key');
  if (preset?.getKeyUrl) {
    link.href = preset.getKeyUrl;
    link.style.display = 'inline-block';
  } else {
    link.style.display = 'none';
  }
}

// ===== 保存操作 =====
async function saveAPISettings() {
  const settings = {
    provider: document.getElementById('opt-provider').value,
    apiKey: document.getElementById('opt-api-key').value.trim(),
    apiBase: document.getElementById('opt-api-base').value.trim(),
    model: document.getElementById('opt-model').value
  };

  if (!settings.apiBase && settings.provider !== 'custom') {
    settings.apiBase = PROVIDER_PRESETS[settings.provider]?.base || '';
  }

  await saveAndUpdate(settings);
  showToast('✅ API 配置已保存', 'success');
}

async function saveFeatureSettings() {
  const settings = {
    enableTranslate: document.getElementById('opt-enable-translate').checked,
    enablePolish: document.getElementById('opt-enable-polish').checked,
    enableSummarize: document.getElementById('opt-enable-summarize').checked,
    enableExplain: document.getElementById('opt-enable-explain').checked
  };
  await saveAndUpdate(settings);
  showToast('✅ 功能设置已保存', 'success');
}

async function savePromptSettings() {
  const settings = {
    prompts: {
      translate: document.getElementById('opt-prompt-translate').value.trim(),
      polish: document.getElementById('opt-prompt-polish').value.trim(),
      summarize: document.getElementById('opt-prompt-summarize').value.trim(),
      explain: document.getElementById('opt-prompt-explain').value.trim()
    }
  };
  await saveAndUpdate(settings);
  showToast('✅ 提示词已保存', 'success');
}

function resetPrompts() {
  document.getElementById('opt-prompt-translate').value = DEFAULT_PROMPTS.translate;
  document.getElementById('opt-prompt-polish').value = DEFAULT_PROMPTS.polish;
  document.getElementById('opt-prompt-summarize').value = DEFAULT_PROMPTS.summarize;
  document.getElementById('opt-prompt-explain').value = DEFAULT_PROMPTS.explain;
  showToast('🔄 已恢复默认提示词，点击保存生效', 'success');
}

async function saveAppearanceSettings() {
  const settings = {
    theme: document.querySelector('input[name="theme"]:checked')?.value || 'auto',
    iconPosition: document.querySelector('input[name="icon-position"]:checked')?.value || 'right',
    resultFontSize: document.getElementById('opt-font-size').value,
    maxHistory: parseInt(document.getElementById('opt-max-history').value) || 20
  };
  await saveAndUpdate(settings);
  showToast('✅ 外观设置已保存', 'success');
}

async function saveAndUpdate(partial) {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'SAVE_SETTINGS',
      settings: partial
    });
    if (response?.settings) {
      currentSettings = response.settings;
    }
  } catch (e) {
    showToast('❌ 保存失败：' + e.message, 'error');
    throw e;
  }
}

// ===== 测试连接 =====
async function testConnection() {
  const resultEl = document.getElementById('opt-test-result');
  resultEl.className = 'test-result';
  resultEl.textContent = '⏳ 正在测试连接...';
  resultEl.style.display = 'block';

  const apiKey = document.getElementById('opt-api-key').value.trim();
  if (!apiKey) {
    resultEl.className = 'test-result error';
    resultEl.textContent = '❌ 请先填写 API Key';
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'AI_REQUEST',
      action: 'translate',
      text: 'Hello, this is a test.'
    });

    if (response.error) {
      resultEl.className = 'test-result error';
      resultEl.textContent = '❌ 连接失败：' + response.error;
    } else {
      resultEl.className = 'test-result success';
      resultEl.textContent = '✅ 连接成功！测试翻译结果：' + response.result;
    }
  } catch (e) {
    resultEl.className = 'test-result error';
    resultEl.textContent = '❌ 请求失败：' + (e.message || '未知错误');
  }
}

// ===== 历史记录 =====
async function loadHistory() {
  const list = document.getElementById('history-list');
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_HISTORY' });
    const history = response?.history || [];

    if (history.length === 0) {
      list.innerHTML = '<p class="empty-state">暂无使用记录</p>';
      return;
    }

    const actionLabels = {
      translate: '翻译',
      polish: '润色',
      summarize: '总结',
      explain: '解释'
    };

    const actionIcons = {
      translate: '🔤',
      polish: '✨',
      summarize: '📝',
      explain: '💡'
    };

    list.innerHTML = history.map(h => `
      <div class="history-entry">
        <span class="history-entry-icon">${actionIcons[h.action] || '🤖'}</span>
        <div class="history-entry-content">
          <div class="history-entry-action">${actionLabels[h.action] || h.action}</div>
          <div class="history-entry-text" title="${escapeHtml(h.resultText || '')}">${escapeHtml(h.resultText || '')}</div>
          <div class="history-entry-time">${formatTime(h.timestamp)} · ${h.model || ''}</div>
        </div>
      </div>
    `).join('');
  } catch (e) {
    list.innerHTML = '<p class="empty-state">加载失败</p>';
  }
}

async function clearAllHistory() {
  if (!confirm('确定要清空所有使用记录吗？此操作不可撤销。')) return;
  try {
    await chrome.runtime.sendMessage({ type: 'CLEAR_HISTORY' });
    document.getElementById('history-list').innerHTML = '<p class="empty-state">暂无使用记录</p>';
    showToast('✅ 历史记录已清空', 'success');
  } catch (e) {
    showToast('❌ 清空失败', 'error');
  }
}

// ===== 工具函数 =====
function showToast(msg, type) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  setTimeout(() => {
    toast.className = 'toast';
  }, 2000);
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;

  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  const hour = d.getHours().toString().padStart(2, '0');
  const min = d.getMinutes().toString().padStart(2, '0');
  return `${month}-${day} ${hour}:${min}`;
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ===== 启动 =====
document.addEventListener('DOMContentLoaded', init);
