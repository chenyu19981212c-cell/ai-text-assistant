// ===== API 调用层 =====

/**
 * 调用 OpenAI 兼容 API（OpenAI / DeepSeek / Moonshot / 通义千问 / 自定义）
 */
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

/**
 * 调用 Claude (Anthropic) API
 */
async function callClaudeAPI(settings, messages) {
  // 转换消息格式：system 消息单独提取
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

/**
 * 统一 API 入口
 * @param {object} settings
 * @param {string} action - translate | polish | summarize | explain
 * @param {string} text - 用户选中的文本
 * @returns {Promise<string>}
 */
async function callAI(settings, action, text) {
  const promptMap = {
    translate: settings.prompts.translate,
    polish: settings.prompts.polish,
    summarize: settings.prompts.summarize,
    explain: settings.prompts.explain
  };

  const systemPrompt = promptMap[action] || promptMap.explain;
  const userMessage = text;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage }
  ];

  if (settings.provider === 'claude') {
    return await callClaudeAPI(settings, messages);
  } else {
    // 所有 OpenAI 兼容的 API
    return await callOpenAIAPI(settings, messages);
  }
}
