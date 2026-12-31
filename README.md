# Codex 上下文超限提醒

提醒技能和本地发送拦截钩子。钩子在提交消息时读取该会话末次本地用量。超过上下文窗口的 **50%** 时返回拦截。此检查使用历史用量，不预估新消息的大小。没有用量记录的新对话正常发送。目的是防止没必要的token消耗。省token的一种吧。

## 安装

1. 将 `context-limit-warning/` 复制到 `~/.codex/skills/`。
2. 安装 Node.js 24 并让 `node` 可在终端运行。将 `hooks/context-send-guard.cjs` 复制到 `~/.codex/hooks/`。
3. 把 `hooks.example.json` 中的 `/absolute/path/to` 替换成实际的 Codex 配置目录绝对路径。Windows 路径可用正斜杠。将配置保存为 `~/.codex/hooks.json`。如果已有该文件，把示例中的钩子组追加到 `hooks.UserPromptSubmit` 数组，保留原有配置。使用自定义 `CODEX_HOME` 时，将上面各处的 `~/.codex` 换成该目录。
4. 在 Codex 桌面端的 **设置 → Hooks**，或在 CLI 用 `/hooks`，审查并信任「检查本地对话上下文」。

被拦截后，若确定要继续，在原消息前单独添加一行 `【确认发送一次】` 再发。也可以从同项目的新对话查阅旧日志。

如需全局按场景调用提醒技能，可在 `~/.codex/AGENTS.md` 加一条：

> 恢复旧对话，或长会话准备切换任务、批量读取文件、整理交接时，调用 `context-limit-warning`。

[Codex Hooks 文档](https://learn.chatgpt.com/docs/hooks)
