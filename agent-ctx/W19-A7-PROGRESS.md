# W19-A7 Progress — 多人联机修复 (#18)

ID: W19-A7 | 任务号: #18 | 独占: `src/game/mindustry/net/**`, `/home/z/my-project/mini-services/**`
开始: 15:57 | 用户反馈原样: 多人游戏总是"无法连接到服务器""连接超时""连接已关闭"

## Task list
- [x] 1. 读 W19-SHARED-BRIEF + W18-A5-PROGRESS（MP 领域 W18 工作）
- [x] 2. 验证 merge 回的 W18 MP 工作：net-client.ts（bridgeWsUrlCandidates/LOCAL_DEV 注释在位）+ proxy :3001 存活
- [x] 3. 对照原版错误文案（bundle disconnect.* / connectfail / host.invalid → 用户三连文案定位）
- [x] 4. 恢复丢失的 W18-A5 Fix#2：mini-services/proxy/.env LOCAL_DEV=1 + 重启 proxy
- [x] 5. 重启本地 Mindustry 测试服务器（agent-ctx/mserver/server-release.jar, :6567）
- [ ] 6. 浏览器锁协议抢锁 → 经 :81 网关路径（模拟公网部署）+ :3000 dev 路径各做一次完整 join
- [ ] 7. 修 in-world 冻结问题（W18-A5 R4 遗留：join 成功后渲染风暴/无响应）若仍在
- [ ] 8. bun run lint + 最终报告 W19-A7.md

## Findings log
- 15:58 基线验证：
  - `net-client.ts` (1144L) = W18 最终版 ✓：`DEFAULT_PROXY_URL='/?XTransformPort=3001'`（相对），
    `bridgeWsUrlCandidates()`（网关相对 URL 优先 + 同主机直连 ws://host:3001 兜底），
    joinNet arcnet 握手链、classifyNetError=Net.java L108-127 顺序。
  - proxy :3001 存活（bun --hot index.ts pid1282, /healthz=ok, /stats: 0 连接）。
  - 网关 :81 上 XTransformPort 变换可用：`curl :81/healthz?XTransformPort=3001` → "ok"，
    `:81/?XTransformPort=3001` → 426（proxy 的 WS upgrade required —— HTTP 层转发正常）。
  - **W18-A5 Fix#2 丢失**：`mini-services/proxy/.env`（LOCAL_DEV=1）被 .gitignore 吞掉，
    现运行代理进程 env 无 LOCAL_DEV → 私网/回环目标会被 proxy 安全层拒绝
    （"127.0.0.1 is a private/loopback address - blocked by default"）。需恢复。
  - 本地 Mindustry 测试服务器（java :6567）没在运行，jar 还在 `agent-ctx/mserver/server-release.jar`。
  - `/home/z/mindustry-ref` 不存在（本沙箱实例无 Java 参考树）→ Java 对照用 W18 progress 里的行号记录 + jar。
- 16:03 用户三连文案对照（port 自带 bundle 与原版同源）：
  - "无法连接到服务器" = `host.invalid`（服务器卡片不可 ping 状态）或 `error.unreachable`
    （connectfail 对话框正文首行）——两个来源都有此文本。
  - "连接超时" = `disconnect.timeout`（断连对话框标题）或 `error.timedout`（connectfail 正文）。
  - "连接已关闭" = `disconnect.closed`（断连对话框标题/正文）。
  - 浏览器 UDP 探测不可能（原版 UDP {-2,1} ping）→ 所有社区服务器卡片必然显示
    host.invalid"无法连接到服务器"（W17 起的 documented 行为）→ 用户三连之一固定来自卡片。

## Fixes landed
1. **恢复 W18-A5 Fix#2**（16:00）：`mini-services/proxy/.env` 新建 `LOCAL_DEV=1`
   （原文件被 .gitignore 吞掉，沙箱重建后丢失）。proxy 重启（旧 pid 1263/1282 kill，
   `cd mini-services/proxy && nohup bun run dev`，新日志 `agent-ctx/W19-A7-proxy.log`），
   启动行确认 `security: LOCAL_DEV=1 allowlistEntries=0 authToken=off`。
2. **本地 Mindustry 测试服务器**（16:01）：`agent-ctx/mserver/` 下
   `tail -f cmd.fifo | java -Xmx360m -Xms96m -Xss512k -XX:ActiveProcessorCount=1 -jar server-release.jar`
   （FIFO stdin；`echo "host" > cmd.fifo` 后 *:6567 LISTEN，地图 Debris Field）。
   注意：不能传 `nogui` 参数（会被当命令解析报错，无碍运行）。

## Findings log (续)
- 16:00 **桥接链路传输层验证通过**（bun WS 客户端脚本 /tmp/ws-bridge-test.mjs）：
  - `ws://localhost:81/?XTransformPort=3001`（网关路径，等价公网部署主候选）→ OPEN 4ms →
    connect 127.0.0.1:6567 → `{type:"connected"}` ✓
  - `ws://localhost:3001/?XTransformPort=3001`（本地 dev 兜底候选）→ ✓
  - 出网连通性：sandbox 可直连公网 Mindustry 服务器（TCP 155.212.172.123:6567 OK），
    社区列表 fetch OK（CORS 无碍）→ 真实服务器路径在本沙箱可用。
- 16:05 静态审查 net 三件套 + proxy 五件套全读完：arcnet relay（UDP 注册循环+双向前转）、
  session（背压/pending/串行队列）、control（JSON 控制协议）、allowlist（SSRF 防护）均为
  W17-A8/W18 最终版，无缺失。
- 16:05 in-world 冻结（W18-A5 R4 遗留）静态初查：frame 循环在 webapp.ts（rAF, MAX_FRAME_DELTA
  钳制）正常；需要 live repro 定位（主线程活、渲染死 → 疑渲染路径异常风暴或超重绘制）。
- 16:12 **[紧急共享树修复] boot TDZ（阻塞所有代理浏览器验证）**：
  页面经 :81 打开后 boot 死于 `ReferenceError: Cannot access 'playerBuilderProbe' before
  initialization`（setPlayerBuilderProbe ← inputhandler.ts L5587 模块作用域注册）。
  **环（BFS 实测，cycle-find4.mjs）**：`entities/unit.ts → world/world.ts → gen/generators.ts
  → content/blocks.ts → world/blocks/defense.ts → input/inputhandler.ts →(import) unit.ts`
  —— inputhandler 的模块体在 unit.ts 的 `let playerBuilderProbe`(L150) 尚未执行时运行 → TDZ。
  与 W18-R8 buildblock TDZ、W19-A0 两例同类（ground rule #4 禁止模块作用域注册）。
  **修复（照抄 W19-A0 buildblock L813 模式，紧急、非我所有权文件、最小 1+3 行）**：
  unit.ts L150 `let playerBuilderProbe = null` → 裸 `var`（无初始化器，不会 clobber 早注册）+
  3 个消费点 `!== null` → `!= null`（容忍 undefined）。inputhandler.ts（A5 独占）不动——
  移交建议见最终报告（注册应改惰性）。
