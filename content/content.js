// ===== AI 划词助手 - Content Script =====
// 核心功能：检测文本选择，显示浮动工具栏，处理 AI 请求

(function () {
  'use strict';

  // ===== 状态管理 =====
  const STATE = {
    IDLE: 'idle',
    BUTTON_VISIBLE: 'button_visible',
    ACTION_MENU: 'action_menu',
    LOADING: 'loading',
    RESULT: 'result',
    ERROR: 'error'
  };

  let currentState = STATE.IDLE;
  let selectedText = '';
  let selectionRect = null;
  let floatingContainer = null;
  let resultPanel = null;

  // ===== 浮动工具栏 HTML =====
  function createFloatingUI() {
    if (floatingContainer) return;

    floatingContainer = document.createElement('div');
    floatingContainer.id = 'aat-floating-container';
    floatingContainer.className = 'aat-container';
    floatingContainer.innerHTML = `
      <div class="aat-toolbar" id="aat-toolbar">
        <button class="aat-btn aat-btn-translate" data-action="translate" title="翻译 (Alt+T)">
          <span class="aat-btn-icon">🔤</span>
          <span class="aat-btn-label">翻译</span>
        </button>
        <button class="aat-btn aat-btn-polish" data-action="polish" title="润色 (Alt+G)">
          <span class="aat-btn-icon">✨</span>
          <span class="aat-btn-label">润色</span>
        </button>
        <button class="aat-btn aat-btn-summarize" data-action="summarize" title="总结 (Alt+S)">
          <span class="aat-btn-icon">📝</span>
          <span class="aat-btn-label">总结</span>
        </button>
        <button class="aat-btn aat-btn-explain" data-action="explain" title="解释 (Alt+E)">
          <span class="aat-btn-icon">💡</span>
          <span class="aat-btn-label">解释</span>
        </button>
      </div>
      <div class="aat-result-panel" id="aat-result-panel" style="display:none;">
        <div class="aat-result-header">
          <span class="aat-result-title" id="aat-result-title"></span>
          <div class="aat-result-actions">
            <button class="aat-btn aat-btn-sm" id="aat-btn-copy" title="复制结果">📋</button>
            <button class="aat-btn aat-btn-sm" id="aat-btn-retry" title="重新生成">🔄</button>
            <button class="aat-btn aat-btn-sm" id="aat-btn-close" title="关闭">✕</button>
          </div>
        </div>
        <div class="aat-result-body" id="aat-result-body"></div>
        <div class="aat-loading" id="aat-loading" style="display:none;">
          <span class="aat-loading-spinner"></span>
          <span id="aat-loading-text">AI 处理中...</span>
        </div>
        <div class="aat-result-original" id="aat-result-original" style="display:none;">
          <div class="aat-original-label">原文：</div>
          <div class="aat-original-text"></div>
        </div>
      </div>
      <div class="aat-error-panel" id="aat-error-panel" style="display:none;">
        <div class="aat-error-icon">⚠️</div>
        <div class="aat-error-message" id="aat-error-message"></div>
        <button class="aat-btn aat-btn-sm aat-error-dismiss">关闭</button>
      </div>
    `;

    document.body.appendChild(floatingContainer);

    // 绑定事件
    bindToolbarEvents();
  }

  // ===== 事件绑定 =====
  function bindToolbarEvents() {
    // 工具栏按钮点击
    floatingContainer.querySelectorAll('.aat-btn[data-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.action;
        showLoading(action);
        requestAI(action, selectedText);
      });
    });

    // 复制按钮
    document.getElementById('aat-btn-copy').addEventListener('click', async (e) => {
      e.stopPropagation();
      const resultText = document.getElementById('aat-result-body').textContent;
      try {
        await navigator.clipboard.writeText(resultText);
        const btn = document.getElementById('aat-btn-copy');
        btn.textContent = '✅';
        setTimeout(() => { btn.textContent = '📋'; }, 1500);
      } catch {
        // fallback
        const ta = document.createElement('textarea');
        ta.value = resultText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        const btn = document.getElementById('aat-btn-copy');
        btn.textContent = '✅';
        setTimeout(() => { btn.textContent = '📋'; }, 1500);
      }
    });

    // 重新生成按钮
    document.getElementById('aat-btn-retry').addEventListener('click', (e) => {
      e.stopPropagation();
      const action = document.getElementById('aat-result-title').dataset.action;
      showLoading(action);
      requestAI(action, selectedText);
    });

    // 关闭按钮
    document.getElementById('aat-btn-close').addEventListener('click', (e) => {
      e.stopPropagation();
      hideAll();
    });

    // 错误面板关闭
    floatingContainer.querySelector('.aat-error-dismiss').addEventListener('click', (e) => {
      e.stopPropagation();
      hideAll();
    });
  }

  // ===== UI 显示/隐藏 =====
  function showButton(x, y) {
    const toolbar = document.getElementById('aat-toolbar');
    const resultPanel = document.getElementById('aat-result-panel');
    const errorPanel = document.getElementById('aat-error-panel');

    toolbar.style.display = 'flex';
    resultPanel.style.display = 'none';
    errorPanel.style.display = 'none';

    // 计算位置，确保不超出视口
    const toolbarWidth = 320;
    const toolbarHeight = 44;

    let left = x;
    let top = y + 10;

    if (left + toolbarWidth > window.innerWidth - 10) {
      left = window.innerWidth - toolbarWidth - 10;
    }
    if (left < 10) left = 10;
    if (top + toolbarHeight > window.innerHeight - 10) {
      top = y - toolbarHeight - 10;
    }
    if (top < 10) top = 10;

    floatingContainer.style.left = left + 'px';
    floatingContainer.style.top = top + 'px';
    floatingContainer.style.display = 'block';

    currentState = STATE.BUTTON_VISIBLE;
  }

  function showLoading(action) {
    const toolbar = document.getElementById('aat-toolbar');
    const resultPanel = document.getElementById('aat-result-panel');
    const errorPanel = document.getElementById('aat-error-panel');
    const loadingEl = document.getElementById('aat-loading');
    const loadingText = document.getElementById('aat-loading-text');
    const resultBody = document.getElementById('aat-result-body');

    toolbar.style.display = 'none';
    resultPanel.style.display = 'block';
    errorPanel.style.display = 'none';

    const titles = {
      translate: '🔤 翻译结果',
      polish: '✨ 润色结果',
      summarize: '📝 总结结果',
      explain: '💡 解释结果'
    };

    const loadingMsgs = {
      translate: '正在翻译...',
      polish: '正在润色...',
      summarize: '正在总结...',
      explain: '正在解释...'
    };

    document.getElementById('aat-result-title').textContent = titles[action] || 'AI 结果';
    document.getElementById('aat-result-title').dataset.action = action;
    loadingText.textContent = loadingMsgs[action] || 'AI 处理中...';

    // 显示 loading，清空正文和原文
    loadingEl.style.display = 'flex';
    resultBody.innerHTML = '';
    document.getElementById('aat-result-original').style.display = 'none';

    currentState = STATE.LOADING;
  }

  function showResult(action, text, originalText) {
    const resultPanel = document.getElementById('aat-result-panel');
    const resultBody = document.getElementById('aat-result-body');
    const loadingEl = document.getElementById('aat-loading');
    const originalEl = document.getElementById('aat-result-original');

    loadingEl.style.display = 'none';

    // 渲染结果（支持 Markdown 简单格式）
    resultBody.innerHTML = renderMarkdown(text);

    // 显示原文（截断）
    const originalTextEl = originalEl.querySelector('.aat-original-text');
    originalTextEl.textContent = originalText.length > 300
      ? originalText.substring(0, 300) + '...'
      : originalText;
    originalEl.style.display = 'block';

    resultPanel.style.display = 'block';
    document.getElementById('aat-error-panel').style.display = 'none';

    currentState = STATE.RESULT;
  }

  function showError(message) {
    const toolbar = document.getElementById('aat-toolbar');
    const resultPanel = document.getElementById('aat-result-panel');
    const errorPanel = document.getElementById('aat-error-panel');

    toolbar.style.display = 'none';
    resultPanel.style.display = 'none';
    errorPanel.style.display = 'block';
    document.getElementById('aat-error-message').textContent = message;

    currentState = STATE.ERROR;
  }

  function hideAll() {
    if (floatingContainer) {
      floatingContainer.style.display = 'none';
    }
    currentState = STATE.IDLE;
    selectedText = '';
    selectionRect = null;
  }

  // ===== 简单的 Markdown 渲染 =====
  function renderMarkdown(text) {
    // 转义 HTML
    let html = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // 代码块 ```
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g,
      '<pre class="aat-code-block"><code>$2</code></pre>');

    // 行内代码 `code`
    html = html.replace(/`([^`]+)`/g, '<code class="aat-inline-code">$1</code>');

    // 粗体 **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // 斜体 *text*
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // 无序列表
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');

    // 有序列表
    html = html.replace(/^\d+\.\s(.+)$/gm, '<li>$1</li>');

    // 标题
    html = html.replace(/^### (.+)$/gm, '<h4 class="aat-h4">$1</h4>');
    html = html.replace(/^## (.+)$/gm, '<h3 class="aat-h3">$1</h3>');
    html = html.replace(/^# (.+)$/gm, '<h2 class="aat-h2">$1</h2>');

    // 换行
    html = html.replace(/\n\n/g, '</p><p>');
    html = html.replace(/\n/g, '<br>');

    // 包裹段落
    html = '<p>' + html + '</p>';
    html = html.replace(/<p>\s*<\/p>/g, '');

    return html;
  }

  // ===== AI 请求 =====
  async function requestAI(action, text) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'AI_REQUEST',
        action,
        text
      });

      if (response.error) {
        showError(response.error);
      } else {
        showResult(action, response.result, text);
      }
    } catch (err) {
      showError('请求失败：' + (err.message || '网络错误，请检查 API Key 和网络连接'));
    }
  }

  // ===== 文本选择检测 =====
  function handleTextSelection(e) {
    // 延迟执行，确保 selection 已更新
    requestAnimationFrame(() => {
      const selection = window.getSelection();
      const text = selection?.toString().trim();

      // 点击在浮动容器内，忽略
      if (floatingContainer && floatingContainer.contains(e.target)) {
        return;
      }

      // 点击在容器外，隐藏
      if (currentState !== STATE.IDLE && !text) {
        // 延迟隐藏，让按钮点击事件能触发
        if (!floatingContainer?.contains(document.activeElement)) {
          setTimeout(() => {
            const newSelection = window.getSelection()?.toString().trim();
            if (!newSelection && currentState !== STATE.LOADING) {
              hideAll();
            }
          }, 200);
        }
        return;
      }

      if (!text || text.length < 2) {
        hideAll();
        return;
      }

      // 只处理有效文本选择
      selectedText = text;
      const range = selection.getRangeAt(0);
      selectionRect = range.getBoundingClientRect();

      createFloatingUI();

      const x = selectionRect.left + (selectionRect.width / 2) - 160;
      const y = selectionRect.bottom + window.scrollY;

      showButton(x, y);
    });
  }

  // ===== 消息监听（来自 background） =====
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'SHOW_RESULT_PANEL') {
      createFloatingUI();
      selectedText = message.text;
      // 把面板显示在视口中央
      floatingContainer.style.left = (window.innerWidth - 420) / 2 + 'px';
      floatingContainer.style.top = (window.innerHeight - 300) / 2 + 'px';
      floatingContainer.style.display = 'block';
      showLoading(message.action);
      requestAI(message.action, message.text);
    }

    if (message.type === 'TRIGGER_ACTION') {
      const selection = window.getSelection();
      const text = selection?.toString().trim();
      if (text && text.length >= 2) {
        selectedText = text;
        selectionRect = selection.getRangeAt(0).getBoundingClientRect();
        createFloatingUI();
        const x = selectionRect.left + (selectionRect.width / 2) - 160;
        const y = selectionRect.bottom + window.scrollY;
        floatingContainer.style.left = x + 'px';
        floatingContainer.style.top = y + 'px';
        floatingContainer.style.display = 'block';
        showLoading(message.action);
        requestAI(message.action, text);
      }
    }
  });

  // ===== 全局事件 =====
  document.addEventListener('mouseup', handleTextSelection);
  document.addEventListener('keyup', (e) => {
    // Shift 键松开也触发检测（纯键盘选择文本）
    if (e.key === 'Shift') {
      handleTextSelection(e);
    }
  });

  // 点击空白处关闭
  document.addEventListener('mousedown', (e) => {
    if (floatingContainer &&
        !floatingContainer.contains(e.target) &&
        currentState !== STATE.LOADING) {
      // 不是选中文本的点击
      if (!window.getSelection()?.toString().trim()) {
        hideAll();
      }
    }
  });

  // ESC 关闭
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentState !== STATE.IDLE && currentState !== STATE.LOADING) {
      hideAll();
    }
  });

  // 滚动时隐藏按钮（但保留结果面板）
  window.addEventListener('scroll', () => {
    if (currentState === STATE.BUTTON_VISIBLE || currentState === STATE.ACTION_MENU) {
      hideAll();
    }
  }, { passive: true });

  // 窗口大小改变时重新定位
  window.addEventListener('resize', () => {
    if (currentState === STATE.RESULT || currentState === STATE.ERROR) {
      // 保持在视口内
      const left = parseFloat(floatingContainer.style.left);
      const top = parseFloat(floatingContainer.style.top);
      if (left + 420 > window.innerWidth) {
        floatingContainer.style.left = Math.max(10, window.innerWidth - 430) + 'px';
      }
      if (top < 0) floatingContainer.style.top = '10px';
    }
  });

  console.log('🤖 AI 划词助手已就绪');
})();
