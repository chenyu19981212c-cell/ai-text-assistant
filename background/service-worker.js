// ===== AI 划词助手 - Background Service Worker =====
// 所有代码内联，避免 importScripts 路径问题

// ===== 默认设置 =====
const DEFAULT_SETTINGS = {
  provider: 'deepseek',
  apiKey: '',
  apiBase: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
  enableTranslate: true,
  enablePolish: true,
  enableSummarize: true,
  enableExplain: true,
  prompts: {
    translate: '请将以下文本翻译成中文，只输出翻译结果：',
    translateToEnglish: 'Please translate the following text to English, output only the translation result:',
    polish: '请润色以下文本，使其表达更流畅、更专业，保持原意不变，只输出润色后的结果：',
    summarize: '请用简洁的语言总结以下内容，提炼核心要点，使用要点列表形式输出：',
    explain: '请用通俗易懂的语言解释以下概念/内容，如果涉及专业术语请特别说明：'
  },
  autoDetect: true,
  showIcon: true,
  iconPosition: 'right',
  resultFontSize: '14px',
  maxHistory: 20,
  theme: 'auto'
};

// ===== 存储操作 =====
async function getSettings() {
  const result = await chrome.storage.sync.get({ settings: DEFAULT_SETTINGS });
  return { ...DEFAULT_SETTINGS, ...result.settings };
}

async function saveSettings(partial) {
  const current = await getSettings();
  const merged = { ...current, ...partial };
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
  const trimmed = history.slice(0, settings.maxHistory);
  await chrome.storage.local.set({ history: trimmed });
  return trimmed;
}

async function clearHistory() {
  await chrome.storage.local.set({ history: [] });
}

// ===== API 调用层 =====
async function callOpenAIAPI(settings, messages) {
  const apiBase = settings.apiBase.replace(/\/$/, '');
  const response = await fetch(`${apiBase}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${settings.apiKey}`
    },
    body: JSON.stringify({
      model: settings.model,
      messages: messages,
      temperature: 0.3,
      max_tokens: 4096
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `请求失败 (${response.status})`);
  }

  const data = await response.json();
  return data.choices[0].message.content.trim();
}

async function callClaudeAPI(settings, messages) {
  let systemPrompt = '';
  const chatMessages = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      systemPrompt += msg.content + '\n';
    } else {
      chatMessages.push(msg);
    }
  }

  const body = {
    model: settings.model,
    max_tokens: 4096,
    messages: chatMessages.map(m => ({
      role: m.role,
      content: m.content
    }))
  };

  if (systemPrompt.trim()) {
    body.system = systemPrompt.trim();
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': settings.apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `请求失败 (${response.status})`);
  }

  const data = await response.json();
  return data.content[0].text.trim();
}

async function callAI(settings, action, text) {
  const promptMap = {
    translate: settings.prompts.translate,
    polish: settings.prompts.polish,
    summarize: settings.prompts.summarize,
    explain: settings.prompts.explain
  };

  const systemPrompt = promptMap[action] || promptMap.explain;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: text }
  ];

  if (settings.provider === 'claude') {
    return await callClaudeAPI(settings, messages);
  } else {
    return await callOpenAIAPI(settings, messages);
  }
}

// ===== AI 请求处理 =====
async function handleAIRequest(action, text) {
  const settings = await getSettings();

  if (!settings.apiKey) {
    throw new Error('请先在设置中配置 API Key');
  }

  if (!text || !text.trim()) {
    throw new Error('文本内容为空');
  }

  const enabledMap = {
    translate: settings.enableTranslate,
    polish: settings.enablePolish,
    summarize: settings.enableSummarize,
    explain: settings.enableExplain
  };

  if (enabledMap[action] === false) {
    throw new Error('该功能已在设置中关闭');
  }

  const result = await callAI(settings, action, text);

  await addHistory({
    action,
    originalText: text.substring(0, 200),
    resultText: result.substring(0, 500),
    provider: settings.provider,
    model: settings.model
  });

  return { result };
}

// ===== 消息处理 =====
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'AI_REQUEST') {
    handleAIRequest(message.action, message.text).then(sendResponse).catch(e => {
      sendResponse({ error: e.message || '未知错误' });
    });
    return true;
  }

  if (message.type === 'GET_SETTINGS') {
    getSettings().then(settings => sendResponse({ settings }));
    return true;
  }

  if (message.type === 'SAVE_SETTINGS') {
    saveSettings(message.settings).then(settings => sendResponse({ settings }));
    return true;
  }

  if (message.type === 'GET_HISTORY') {
    getHistory().then(history => sendResponse({ history }));
    return true;
  }

  if (message.type === 'CLEAR_HISTORY') {
    clearHistory().then(() => sendResponse({ success: true }));
    return true;
  }
});

// ===== 安装时初始化右键菜单 =====
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'translate',
      title: '🔤 翻译选中文本',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'polish',
      title: '✨ 润色选中文本',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'summarize',
      title: '📝 总结选中文本',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'explain',
      title: '💡 解释选中文本',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'separator',
      type: 'separator',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'settings',
      title: '⚙️ 打开设置',
      contexts: ['selection']
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'settings') {
    chrome.runtime.openOptionsPage();
    return;
  }

  const actions = ['translate', 'polish', 'summarize', 'explain'];
  if (actions.includes(info.menuItemId)) {
    const action = info.menuItemId;
    const text = info.selectionText;

    chrome.tabs.sendMessage(tab.id, {
      type: 'SHOW_RESULT_PANEL',
      action,
      text
    }).catch(() => {});
  }
});

// ===== 快捷键处理 =====
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  chrome.tabs.sendMessage(tab.id, {
    type: 'TRIGGER_ACTION',
    action: command
  }).catch(() => {});
});
