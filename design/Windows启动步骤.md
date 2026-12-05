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
| `WERSS_SECRET_KEY` | 去掉 `#`，填一串随机字符 |
| `WERSS_FEISHU_WEBHOOK` | 选填：你本人的飞书机器人地址，WeRSS 授权过期时提醒你 |
| `LLM_BASE_URL`、`LLM_MODEL` | 默认 DeepSeek；用别家时改这两项 |

`PRIVATE_FEED_HOSTS=werss` 已经在模板里，不用改。

## 3. 启动

```powershell
docker compose up -d --build
docker compose ps
```

第一次要构建镜像，几分钟。`setup` 容器跑完数据库迁移、导入 53 个信源后退出，其余容器（`db`、`api`、`worker`、`web`、`werss`）保持运行。

- 网站：http://localhost:3000
- 后台：http://localhost:3000/admin（管理员密码）
- 自检：`docker compose exec web node scripts/smoke.ts --base http://localhost:3000`，最后一行是 `all checks passed`

## 4. 接公众号（WeRSS）

1. 打开 http://127.0.0.1:8001 ，用默认密码 `admin@123` 登录后立刻改密码。
2. 用微信小号扫码授权。
3. 按设计方案 6.5 的第一批名单添加公众号，第一批 12 个左右。
4. 复制每个号的 RSS 地址，把其中的 `localhost:8001` 或 `127.0.0.1:8001` 换成 `werss:8001`。
5. 本站后台“信源”里新建，类型选 rss，分级和挂靠公司按 6.5 的表。保存前点“预览”，核对每条都有发布时间。

WeRSS 的数据存在 Docker 卷 `werss` 里，更新代码、重建镜像都不会丢。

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
