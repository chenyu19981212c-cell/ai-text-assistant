// ===== 默认设置 =====
const DEFAULT_SETTINGS = {
  // API 配置
  provider: 'openai',        // openai | claude | deepseek | moonshot | qwen | custom
  apiKey: '',
  apiBase: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',

  // 功能开关
  enableTranslate: true,
  enablePolish: true,
  enableSummarize: true,
  enableExplain: true,

  // 提示词配置
  prompts: {
    translate: '请将以下文本翻译成中文，只输出翻译结果：',
    translateToEnglish: 'Please translate the following text to English, output only the translation result:',
    polish: '请润色以下文本，使其表达更流畅、更专业，保持原意不变，只输出润色后的结果：',
    summarize: '请用简洁的语言总结以下内容，提炼核心要点，使用要点列表形式输出：',
    explain: '请用通俗易懂的语言解释以下概念/内容，如果涉及专业术语请特别说明：'
  },

  // UI 配置
  autoDetect: true,
  showIcon: true,
  iconPosition: 'right',    // right | below
  resultFontSize: '14px',
  maxHistory: 20,
  theme: 'auto'             // auto | light | dark
};

const PROVIDER_PRESETS = {
  openai: {
    name: 'OpenAI',
    base: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    defaultModel: 'gpt-4o-mini'
  },
  claude: {
    name: 'Claude (Anthropic)',
    base: 'https://api.anthropic.com/v1',
    models: ['claude-sonnet-4-6', 'claude-opus-4-8', 'claude-haiku-4-5'],
    defaultModel: 'claude-haiku-4-5'
  },
  deepseek: {
    name: 'DeepSeek',
    base: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-coder'],
    defaultModel: 'deepseek-chat'
  },
  moonshot: {
    name: 'Moonshot (月之暗面)',
    base: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    defaultModel: 'moonshot-v1-8k'
  },
  qwen: {
    name: '通义千问 (阿里)',
    base: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-max', 'qwen-turbo'],
    defaultModel: 'qwen-plus'
  },
  custom: {
    name: '自定义',
    base: '',
    models: [],
    defaultModel: ''
  }
};

// ===== 存储操作 =====
async function getSettings() {
  const result = await chrome.storage.sync.get({ settings: DEFAULT_SETTINGS });
  return { ...DEFAULT_SETTINGS, ...result.settings };
}

async function saveSettings(partial) {
  const current = await getSettings();
  const merged = { ...current, ...partial };
  // 深度合并 prompts
  if (partial.prompts) {
    merged.prompts = { ...current.prompts, ...partial.prompts };
  }
  await chrome.storage.sync.set({ settings: merged });
  return merged;
}

async function getHistory() {
  const result = await chrome.storage.local.get({ history: [] });
  return result.history;
}

async function addHistory(entry) {
  const settings = await getSettings();
  const history = await getHistory();
  history.unshift({
    ...entry,
    id: Date.now(),
    timestamp: new Date().toISOString()
  });
  // 保留最近 N 条
  const trimmed = history.slice(0, settings.maxHistory);
  await chrome.storage.local.set({ history: trimmed });
  return trimmed;
}

async function clearHistory() {
  await chrome.storage.local.set({ history: [] });
}

function getProviderPreset(provider) {
  return PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.custom;
}
