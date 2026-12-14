# 本机 Claude Code 转接（local-agent）

把模型调用从云端 API 换成这台电脑上已登录的 Claude Code。它是一个本地的 OpenAI 兼容接口（只有 `POST /v1/chat/completions`）：每收到一次请求，就运行一次 `claude -p`。运行时不带工具、MCP、设置和 CLAUDE.md，只根据收到的提示词作答。worker 照常经过回执和预算熔断，代码不用改。

## 用法

1. 确认 `claude` 已登录，并且在命令行里能直接运行。
2. 在 `.env` 里填：
   ```
   LOCAL_AGENT_API_KEY=<一串随机字符>
   LOCAL_AGENT_EFFORT=medium
   LLM_BASE_URL=http://127.0.0.1:8787/v1
   LLM_API_KEY=<同上那串字符>
   LLM_MODEL=claude-sonnet-5-5
   LLM_EXTRA_JSON={}
   ```
3. 先启动转接服务：`npm run local-agent`，它运行期间 worker 才能调用模型。然后再启动 worker。

Windows 上可以设成登录后自动在后台启动（不需要管理员权限），进程退出时计划任务会自动拉起，输出写到 `.data/local-agent.log`：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\modules\local-agent\scripts\install-autostart.ps1
```

之后改了 `.env` 里的 `LOCAL_AGENT_*`，要用 `Stop-ScheduledTask -TaskName 'AIHOT local-agent'` 和 `Start-ScheduledTask -TaskName 'AIHOT local-agent'` 重启它，新设置才会生效。不想自动启动了，就运行 `Unregister-ScheduledTask -TaskName 'AIHOT local-agent' -Confirm:$false`。这时不要再手动运行 `npm run local-agent`，否则两个进程会抢同一个端口。

worker 跑在 Docker 里时，设 `LOCAL_AGENT_HOST=0.0.0.0`，把 `LLM_BASE_URL` 改成 `http://host.docker.internal:8787/v1`。这样同一局域网里的机器也能访问这个端口，所以 `LOCAL_AGENT_API_KEY` 一定要用随机字符。

## 限制

- 只接收文本，保持 `LLM_VISION` 关闭。`temperature` 和 `max_tokens` 不起作用，由 CLI 自己决定。
- 每次调用都要启动一个进程，一般需要 5 到 30 秒，比直接调 API 慢。`LOCAL_AGENT_CONCURRENCY` 控制同时运行几个进程，超出的排队。排队时间也算进 worker 的超时（120 秒；有备用模型的步骤是 30 秒）。
- 向量（`EMBEDDING_*`）不经过这里，归组用的向量仍然要配置其他服务。
- 用量和 Claude Code 自己报的费用（`usage.cost_usd`）会记进回执。后台估算的费用按“模型与评测”页里 `llm` 服务的价格计算。
- 用订阅账号让后台批量自动调用之前，请先确认符合你账号的使用条款和用量限制。
