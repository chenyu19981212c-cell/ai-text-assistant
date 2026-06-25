<p align="center">
  <img src="icons/icon128.png" width="128" alt="AI Text Assistant">
</p>

<h1 align="center">🤖 AI 划词助手</h1>

<p align="center">
  一款优雅的 Chrome 浏览器划词 AI 工具，支持 OpenAI / Claude / DeepSeek / 通义千问 / Moonshot 等多种大模型。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Chrome%20MV3-Extension-blue?logo=googlechrome" alt="Chrome MV3">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License">
  <img src="https://img.shields.io/badge/JavaScript-vanilla-yellow" alt="Vanilla JS">
  <img src="https://img.shields.io/badge/dependencies-zero-brightgreen" alt="Zero Dependencies">
</p>

---

## ✨ 功能

| 功能 | 快捷键 | 说明 |
|------|--------|------|
| 🔤 翻译 | `Alt+T` | 划选文本，一键翻译成中文 |
| ✨ 润色 | `Alt+G` | 优化表达，让文字更流畅专业 |
| 📝 总结 | `Alt+S` | 提炼核心要点，生成要点列表 |
| 💡 解释 | `Alt+E` | 通俗解读概念和术语 |

- 🖱️ **划词自动弹出工具栏**
- 🖱️ **右键菜单快捷操作**
- 🌙 **自动适配暗色模式**
- 📜 **本地历史记录**
- 🎨 **完整设置页，提示词可自定义**
- 🔌 **支持 6 种 AI 平台接入**

---

## 🎬 演示

> 选中网页文字 → 弹出工具栏 → 点击功能按钮 → AI 返回结果

---

## 🚀 快速开始

### 1. 安装插件

```
1. 打开 Chrome → 地址栏输入 chrome://extensions/
2. 右上角打开「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本项目文件夹
```

### 2. 获取 API Key

推荐使用 **DeepSeek**（国内可直接注册，价格最低）：

| 提供商 | 获取 Key | 价格 |
|--------|---------|------|
| 🔥 DeepSeek | [platform.deepseek.com](https://platform.deepseek.com/api_keys) | ¥0.001/次 |
| OpenAI | [platform.openai.com](https://platform.openai.com/api-keys) | $0.002/次 |
| 通义千问 | [dashscope.console.aliyun.com](https://dashscope.console.aliyun.com/apiKey) | 有免费额度 |
| Moonshot | [platform.moonshot.cn](https://platform.moonshot.cn/console/api-keys) | 有免费额度 |
| Claude | [console.anthropic.com](https://console.anthropic.com/settings/keys) | $0.003/次 |

### 3. 配置插件

点击浏览器工具栏插件图标 → 选择 API 提供商 → 填入 Key → 保存。搞定！

---

## 🛠️ 技术栈

- **Chrome Extension Manifest V3** — 最新标准
- **纯原生 JavaScript** — 零依赖，无框架
- **支持所有 OpenAI 兼容 API** — GPT/DeepSeek/通义千问/Moonshot
- **Claude API 原生支持** — 非 OpenAI 兼容，独立适配

---

## 📁 项目结构

```
ai-text-assistant/
├── manifest.json                   # Chrome 扩展配置
├── _locales/zh_CN/                 # 国际化（中文）
├── background/
│   └── service-worker.js           # 后台服务，API 调用 + 右键菜单 + 快捷键
├── content/
│   ├── content.js                  # 划词检测 + 浮动 UI
│   └── content.css                 # UI 样式（含暗色模式）
├── popup/
│   ├── popup.html                  # 弹窗快速设置
│   ├── popup.js
│   └── popup.css
├── options/
│   ├── options.html                # 完整设置页
│   ├── options.js
│   └── options.css
├── utils/
│   ├── api.js                      # API 封装（OpenAI + Claude）
│   └── storage.js                  # 存储 + 配置预设
└── icons/                          # 插件图标
```

---

## 🤝 贡献

欢迎提 Issue 和 PR！

- 🐛 发现 Bug → [提交 Issue](../../issues)
- 💡 功能建议 → [提交 Issue](../../issues)
- 🔧 贡献代码 → Fork → PR

---

## 📄 协议

[MIT License](LICENSE) — 可自由使用、修改、商用。

---

## ⭐ Star History

如果这个项目对你有用，请给个 Star ⭐

[![Star History Chart](https://api.star-history.com/svg?repos=yourname/ai-text-assistant&type=Date)](https://star-history.com/#yourname/ai-text-assistant&Date)
