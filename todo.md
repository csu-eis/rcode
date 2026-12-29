# RCode TODO：通过 Provider 接入本机常驻运行时

## 实现进度

- [x] **Codex**：`config.daemonSocketPath` 显式选择本机 Unix socket。会话、状态与模型探针、技能、实时用量和文本生成接入 WebSocket；原有 stdio 仍为默认。真实 daemon 验证了初始化、临时线程工作目录、取消订阅和断开不杀进程；本地 WebSocket 探针验证了断线会结束挂起的 RPC。
- [x] **Copilot**：`config.daemonPort` 显式选择本机 SDK TCP；令牌只从服务器配置的文件读取。会话、状态、工作区发现和文本生成走同一实例连接配置。隔离运行时验证了错误令牌拒绝、两个客户端并存、手动审批模式会话创建和分离，以及断开不杀进程；没有发送模型请求。
- [x] **Codex 真实对话（Provider 层）**：通过 RCode 的 `withCodexAppServerClient` 原生连接 Codex `0.180.0`，使用模型目录中的 `gpt-5.6-luna`。两个不同工作目录的线程并行完成，分别收到预期的流式文字；断开并重新连接后恢复持久线程，模型正确复述上一轮标记；另一轮经 `turn/interrupt` 进入 `interrupted`。
- [x] **Codex 真实工具与辅助能力（Provider 层）**：只读沙箱中收到一次写入审批请求，回填拒绝后 turn 结束、目标文件未生成；真实模型通过工具分别读到临时 Git worktree 的未提交内容和 `HEAD` 的已提交内容；通过 RCode 的文本生成服务获得过 schema 校验的非空标题。探针结束后 daemon 仍在运行。
- [x] **CC Switch → Copilot 真实对话（Provider 层）**：通过现有 **Add provider → GitHub Copilot** 实例配置，在隔离的 headless Runtime 的 `providers.json` 添加 Responses 路由。`CopilotDriver` 刷新后列出 `cc-switch/copilot`，原生 adapter 发起真实 turn 并收到预期文字。CC Switch 新增日志确认 `ccs-github-3/copilot-fusion-auto` 命中 Copilot 上游、HTTP 200、流式输出和非零输出 token。未切换 CC Switch 默认路由，也未复制 GitHub OAuth 凭据。[配置说明](docs/user/providers-copilot.md#use-a-copilot-account-through-cc-switch) 区分 HTTP 路由与 Copilot SDK TCP 端口。
- [x] **Copilot 恢复与停止（Provider 层）**：关闭第一条连接后重新打开同一个原生线程，真实模型准确复述上一轮标记；另一线程的停止请求使 turn 进入 `interrupted`。
- [ ] **Copilot 真实审批**：在隔离 Runtime 的监督模式下，两次写入探针均未收到可回填的审批事件；独立探针在 turn 开始后超时。未把模拟 SDK 的审批合约测试计入真实路由验收。
- [x] **macOS ARM64 本机构建与启动**：默认 npm 代理缺少锁定的 Effect、Cursor SDK 和 Vite+ 版本。仅为安装指定 `PNPM_CONFIG_REGISTRY=https://mirrors.huaweicloud.com/repository/npm/`，冻结安装通过，未改版本或锁文件。使用 Node `26.15.1` 构建 Web、Server 和 ARM64 CLI `0.1.18`，通过 `scripts/smoke-cli-archive.ts`。安装 `rcode` 后用 `~/.rcode` 在 `127.0.0.1:3774` 启动，再把旧命令移出 PATH 并保留备份；原 T3 服务和 `~/.t3/userdata` 未迁移、未停止。
- [x] **本机服务端验收**：从安装包加载 HTML 和 JS，经一次性配对建立浏览器会话，再用 WebSocket ticket 完成 `server.probe` 和 `server.getConfig`。用已安装的 `rcode` 启动真实 Codex 对话，另开一次 CLI 连接在同一线程得到正确的上下文回复。
- [x] **本机更新**：重建 macOS ARM64 CLI `0.1.18`，通过安装包冒烟测试后切换 `rcode` 的本机运行时，保留旧版本和原数据。未设置语言的客户端默认使用简体中文，保留已选语言；本机 CLI 安装包更新了 Web，不替换独立的 Electron 或移动端应用。五个定向套件共 35 项通过（含临时语言回归探针），语言改动的定向格式、lint 和类型检查通过。
- [x] **安装版真实对话**：经认证 WebSocket 将现有 Copilot 实例连到独立的 loopback Runtime，CC Switch 保留登录和默认供应商。实例用路由实际绑定的 GitHub 登录名显示。安装版 `rcode` 发起实际 Copilot 对话，换一个 CLI 连接后正确复述上一轮标记且原生会话 ID 不变；CC Switch 记录了 `ccs-github-3/copilot-fusion-auto` 的 HTTP 200 流式输出。更新后的 Codex 原生连接也完成了一轮真实对话。
- [x] **Copilot 模型选择**：安装版分别选用 Auto、GPT-6.2 Astra、GPT-6.2 Sol、GPT-6.3 Astra 发送真实回合，收到预期回复且 CC Switch 日志确认每条流式请求命中账号 3 的对应路由。过滤上游拒绝或未验证的目录项；刷新后，认证的客户端模型目录只返回这四项。
- [x] **旧会话真实续聊**：在临时项目中分别由外部 Codex 和 Copilot 客户端创建会话，首轮写入随机标记。源码与 macOS ARM64 安装包均通过认证 WebSocket 列出、导入、重复选择同一线程和跨项目拒绝检查；原客户端释放后，RCode 发出不含标记的追问，两个模型均准确复述，原生 ID、实例与工作目录不变。安装包还验证了两种客户端占用时均拒绝发送，原生回合数未增加。Codex 探针只将测试会话的卸载延迟设为 1 秒；日常使用可能要等更久。
- [x] **本机部署**：重编译并切换至 `t3-0.1.18-darwin-arm64-rcode-native-sessions`，保留旧运行时，升级前在线备份 `statev2.sqlite` 和设置，升级后核对项目、线程、回合、登录会话数量以及网页资源。未替换独立桌面或移动端应用。
- [ ] **跨设备端到端**：本机配对与真实 Codex 两轮已通过，但没有在另一台设备或 T3 Browser panel 里完成对话验收。仍需在配对后的客户端覆盖流式输出、停止、审批、断线、双线程归属，以及附件、端口预览和 checkpoint。
- [x] **真实连接**：用不存在的 CLI 路径验证 Codex Provider 双临时线程、取消订阅和重连；经 `CopilotDriver.create → orchestrationAdapter.openSession` 连接隔离的 headless Runtime 并登记线程，关闭作用域后另一客户端仍能 ping。两条路径均未启动子进程。两者均不从 RCode 默认账号目录读取外部运行时的历史用量。
- [ ] **仓库测试**：依赖恢复后，`vp test run` 的 CodexAdapter、CodexProvider、Codex 客户端和 Copilot adapter 共 4 个套件、285 项通过。此前隔离环境 6 个套件、108 项通过，Copilot 和 Codex 传输定向类型检查通过。未跑完整工作区检查。

## 目标与边界

远程 Web、桌面和移动端仍连接**运行项目的 RCode 环境**。由该环境的 RCode Server 在 Provider 层直接连接同一台机器上的 Codex daemon 或 Copilot Runtime；已选择守护进程模式时，RCode 不启动、重启或终止对应运行时。远程控制继续走现有 RCode 配对、鉴权、HTTP/WebSocket 和事件流，不向远端客户端暴露原生 socket、TCP 端口或令牌。

```text
远程客户端 ── 现有配对 / HTTP / WebSocket ──> 项目所在机器的 RCode Server
                                                 ├─ Codex Provider   ── WebSocket / 本机控制 socket
                                                 └─ Copilot Provider ── SDK / 本机 Runtime TCP
```

这里的「本机」以 **RCode Server** 为准，不是浏览器或手机所在的机器。若运行时在另一台机器，首期在那台机器运行或连接一个 RCode 环境，不增加跨主机原生协议转发和路径映射。用户可新建 RCode 会话，也可显式选择并续聊 daemon 里已有的会话。仅配置连接不应自动导入历史或接管其他客户端正在运行的回合。

## 1. 固定 Provider 接入与配置边界

- [ ] 按 provider instance 选择 `spawn`（现有默认）或 `daemon`（显式启用），不做自动发现后切换或静默回退。连接失败时报告可操作错误；改回 `spawn` 必须由管理员显式操作，不能把 daemon 的活跃会话自动送到另一个运行时。
- [ ] 各 Provider 保留自己的连接参数：Codex 的本机控制 socket；Copilot 的 loopback 端口及服务器端令牌引用。首期只接受本机端点。令牌不进入共享设置快照、客户端协议、日志或回放；远端普通会话和 MCP 调用不能改接入目标。按实例隔离账号与运行环境；共享同一端点不等于账号隔离。
- [ ] 不增加一套通用 daemon 管理器，不改编排命令或客户端会话协议。继续使用 [`ProviderAdapter`](packages/provider-core/src/server/ProviderAdapter.ts) 和 [`ProviderSessionManager`](apps/server/src/orchestration-v2/ProviderSessionManager.ts)；在 Provider 内区分「借用连接」与「拥有子进程」。首期使用服务器侧实例配置；若启用 UI 配置，走现有 Provider Settings 和管理权限，同步 Web/桌面、两个移动端及翻译。

## 2. Codex：先做原生直连

- [x] 在 [`effect-codex-app-server`](packages/effect-codex-app-server/src/client.ts) 增加 WebSocket 帧传输，复用 JSON-RPC 请求、通知、服务端请求、错误和日志处理，保留现有子进程 JSONL 路径。在 [`CodexAdapter`](apps/server/src/orchestration-v2/Adapters/CodexAdapter.ts) 的客户端工厂按配置选择传输，保留同一实例多线程共享连接与事件分流。
- [x] 在本机 Codex `0.180.0` 上验证 Unix socket 原生 WebSocket，完成 `initialize` / `initialized`，未用官方代理。
- [ ] 梳理 [`CodexProvider`](apps/server/src/provider/CodexProvider.ts) 的状态、模型、认证和文本生成入口，不让 daemon 模式走会启动自有 App Server 的路径。使用连接上可验证的版本及账号信息；`CODEX_HOME`、启动参数和环境由外部进程决定，不假装 RCode 的 `homePath` 或 `launchArgs` 能改写它。
- [ ] daemon 模式关闭范围只释放连接，不走 `AgentScope` 子进程回收、PID 监视或自动更新。验证每线程 `cwd`、worktree、sandbox/approval、MCP 注入与 `T3CODE_THREAD_ID`/端口发现是否还能正确归属；不能兑现的能力明确降级，不能把代理 PID 当运行时 PID。

## 3. Copilot：接入已部署的 SDK Runtime

- [x] 已验证 Copilot CLI `1.0.130-15` 的 `--headless --no-auto-update --port` 配合 `COPILOT_CONNECTION_TOKEN`，只监听 loopback，支持 SDK `2.0.16` 的两个并发客户端。仍不假定普通交互式 CLI 会开放端点。
- [ ] 在 [`sdk.ts`](packages/provider-copilot/src/server/sdk.ts) 增加 TCP 借用分支，不解析本地 CLI 路径、不走 `forSpawnedStdio`、不登记或回收进程；验证 `stop`、主动断线及 RCode 重启是否只影响本客户端。让 [`driver.ts`](packages/provider-copilot/src/server/driver.ts) 的会话、状态、模型、认证、文本生成和用量路径使用同一实例配置；检查各条路径，不让它们兜底启动 CLI 或静默改用别的账号。
- [ ] 保留现有会话/线程作用域，先验证同一 Runtime 多会话的事件和审批隔离，再决定是否合并 SDK 连接。逐项核对 [`adapter.ts`](packages/provider-copilot/src/server/adapter.ts) 中原先随子进程注入的 cwd、工作区环境、线程标记和 MCP 凭据：可用会话级参数就按会话传；仅能进程级配置的项目不能假装按线程隔离。

## 4. 远程控制与交付门槛

- [ ] **核心流程**：用真正的 daemon 在远程客户端验证模型选择、新建/恢复线程、流式输出、停止、权限审批与提问回填；同时跑两个线程，确保通知、审批和路径不串。使用现有事件流、RPC 授权和 Provider 能力声明，不代理原始协议给客户端。
- [ ] **运行时上下文**：验证工作区和 worktree、文件/图像附件、git 与 checkpoint 所见的是同一环境；确认 T3 MCP、计划模式、子代理、后台任务和端口预览等当前已声明能力仍可兑现。非核心能力缺失时按实例降级；工作区、审批或权限隔离无法保证时阻止开启 daemon 模式，而不是放宽权限。
- [ ] **生命周期**：分别验证远程客户端断线、RCode Server 重启、daemon 退出及重连。确认关闭 RCode 不杀 daemon；按实例、端点身份与既有会话映射恢复订阅。不能确认正在执行的 turn 状态时明确报错或提示重新同步，绝不自动重发 prompt 或替用户回答审批。验证显式切回 `spawn` 的迁移或新建行为。
- [ ] **回归与验收**：保留 `spawn` 的现有行为；用 Provider adapter contract、真实协议回放和定向测试覆盖传输、断线和生命周期。使用隔离的账号/运行时与项目数据，实测本地、远程直连和 T3 Connect 的现有路由；验收 Web、Electron、React Native 和 Nitro，确认客户端无需连接 daemon，且 daemon 路径没有新增 Provider 子进程。

实施顺序：先做 Codex 原生连接和核心远程验收，同时确认 Copilot 官方 endpoint；再接 Copilot TCP。两者各自通过交付门槛后才对外启用，`spawn` 继续作为兼容默认。

## 5. 枚举并续聊 daemon 已有会话

- [x] 在项目和 Provider 实例范围内按需列出会话：Codex 用 `thread/list`，Copilot 用 SDK `listSessions()`。只列所选实例及项目或关联 worktree 的会话；列出不等于加载、绑定或发送消息。复用现有原生会话管理入口，保持 Web、桌面及两套移动端一致。
- [x] 用户显式选择时，复用 `ThreadLaunchService` 的 `importedNativeThread` 和 `AgentSessionImporter` 的原生历史读取；以实例和原生 ID 查找已有 RCode 线程并去重。续聊校验实例、配置的 daemon 端点和原工作目录，不以新建会话兜底。账号由运行时管理，不应将同一个端点重绑到其他账号。
- [ ] 用非 RCode 客户端预先创建测试会话，验证远程端能找到、读取、连续对话和重连；重复选择不生成新线程。运行中的外部回合不自动接管或重发，无法证明安全控制权时不允许并发写入。

## 6. CC Switch 三账号隔离

- [x] 确认 CC Switch 4.0.64 的三个官方 Copilot 卡片分别绑定不同账号，可通过“打开终端”按账号启动交互式 CLI。只有走 HTTP 聚合方案才需要为各账号配置独立的聚合供应商；官方卡片启动的 CLI 不会自动成为可供 RCode 连接的 headless SDK Runtime。
- [ ] 每个账号对应一个独立的 GitHub Copilot 实例，用账号名显示，分别配置 Runtime 本机端口、令牌和 `COPILOT_HOME`。会话绑定到原实例与 Runtime，不能把同一个实例 ID 改绑到另一账号。每个 Runtime 只发布属于该账号的模型路由，不复制 CC Switch OAuth 凭据，也不以切换默认账号或故障转移来模拟三个实例。
- [ ] 实机 CC Switch 有三个已登录账号，但当前聚合目录只发布账号 3 的 Copilot 路由；账号 2 的历史路由不能作为当前可用证明。保持默认供应商不变，待另外两账号以独立供应商加入 CC Switch 的聚合名单、发布可用路由后，逐个验证实例名、模型选择、流式请求归属和会话隔离。目录里出现不代表账号支持该模型的 Responses 路径；例如账号 3 的 `gemini-4-carbon` 实测被 CC Switch 拒绝。
