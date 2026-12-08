# 在 Windows 电脑上启动 Xynova销售组情报站

适用于设计方案 9.1 的那台电脑（Docker Desktop、Node 24 已装好）。命令都在 PowerShell 里执行。

## 1. 取代码

```powershell
cd E:\
git clone -c core.autocrlf=false https://github.com/axiom-wang/AIHOT.git xynova
cd xynova
```

`core.autocrlf=false` 让文件保持原来的换行，镜像里的文件和仓库一致。以后更新：`git pull`，再执行第 3 步的命令。

## 2. 生成 .env

`.env` 存着密钥，不进 Git，每台电脑各自生成：

```powershell
node scripts/init-env.ts --llm-key <模型 API Key>
```

它会打印一次管理员密码（也写在 `.env` 的 `ADMIN_PASSWORD`）。然后用记事本打开 `.env`，改这几项：

| 项 | 写什么 |
|---|---|
| `COLLECT_ENABLED`、`MODEL_CALLS_ENABLED` | 先改成 `false`，第 5 步再打开 |
| `SOCIALDATA_API_KEY` | 去掉行首的 `#`，填 X 接口的 key。只在本机之间拷贝，不要经过 Git、聊天工具 |
| `EGRESS_PROXY_URL` | 去掉 `#`，写 `http://host.docker.internal:<代理端口>`；代理软件要打开“允许局域网连接” |
| `DAJIALA_KEY` | 去掉 `#`，填极致了的 key（公众号信源用，按次计费）。同样不要经过 Git、聊天工具 |
| `LLM_BASE_URL`、`LLM_MODEL` | 默认 DeepSeek；用别家时改这两项 |

## 3. 启动

```powershell
docker compose up -d --build
docker compose ps
```

第一次要构建镜像，几分钟。`setup` 容器跑完数据库迁移、导入 53 个信源后退出，其余容器（`db`、`api`、`worker`、`web`）保持运行。

- 网站：http://localhost:3000
- 后台：http://localhost:3000/admin（管理员密码）
- 自检：`docker compose exec web node scripts/smoke.ts --base http://localhost:3000`，最后一行是 `all checks passed`

## 4. 接公众号（极致了）

1. 确认 `.env` 里填了 `DAJIALA_KEY`，极致了账户里有余额。
2. 查每个公众号的原始 ID（`gh_` 开头）：在该号任一篇文章的网页源码里搜 `user_name`，或在极致了控制台查。
3. 本站后台“信源”里新建，类型选 mp_account，配置填 `{ "ghid": "gh_…", "nickname": "公众号名称" }`，分级和挂靠公司按设计方案 6.5 的表。这类信源不能“预览抓取”，保存后看第一次采集的结果。

## 5. 打开采集和模型

确认代理和模型 key 都填好后，把 `.env` 里的 `COLLECT_ENABLED`、`MODEL_CALLS_ENABLED` 改成 `true`：

```powershell
docker compose up -d
```

半小时左右出现第一批精选，第二天 10:00 出第一期日报。看日志：`docker compose logs -f worker`。

## 注意

- 电脑睡眠或关机时不采集，日报会缺内容。关掉自动睡眠。
- 同事要在局域网里打开网站，把 `.env` 的 `SITE_URL` 改成 `http://<这台电脑的局域网 IP>:3000`，再 `docker compose up -d`。
- 门槛还是示例站的初始值，跑 1–2 周后按设计方案阶段 2 标注、校准。
