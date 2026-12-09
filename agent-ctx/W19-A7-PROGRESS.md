# W19-A7 PROGRESS — 多人联机修复（#18）

- ID: W19-A7（重试派发 16:28 接管 15:57 的前次会话，progress 已从 git 自动备份恢复）
- 任务号: #18 多人游戏总是"无法连接到服务器""连接超时""连接已关闭"
- 所有权: src/game/mindustry/net/**、/home/z/my-project/mini-services/**
- 用户反馈原样，严禁脑补问题表现。

## 前次会话（15:57-16:27）已完成（从 git 86cf0e4/2f26ae6 恢复）

1. ✅ 读 W19-SHARED-BRIEF + W18-A5-PROGRESS。基线验证：net-client.ts(1143L)=W18 最终版
   （DEFAULT_PROXY_URL='/?XTransformPort=3001' 相对 + bridgeWsUrlCandidates() 网关优先/同主机
   直连兜底 + arcnet 握手链 + classifyNetError=Net.java L108-127 顺序）。
2. ✅ **W18-A5 Fix#2 恢复**：mini-services/proxy/.env（LOCAL_DEV=1）曾被 .gitignore 吞掉 →
   重建 + 重启 proxy :3001（日志 agent-ctx/W19-A7-proxy.log，确认 `security: LOCAL_DEV=1`）。
3. ✅ 本地 Mindustry v159.7 测试服务器重启：agent-ctx/mserver/server-release.jar，
   `tail -f cmd.fifo | java -Xmx360m -jar server-release.jar`，*:6567（FIFO: cmd.fifo）。
4. ✅ 错误文案对照（任务指引第 4 条）：
   - "无法连接到服务器" = bundle `host.invalid`（卡片 ping 失败）或 `error.unreachable`（connectfail 正文）
   - "连接超时" = `disconnect.timeout`（断连标题）/ `error.timedout`（connectfail 正文）
   - "连接已关闭" = `disconnect.closed`（断连标题/正文）
   - 浏览器无法发原版 UDP {-2,1} ping → 社区服务器卡片全部显示 host.invalid（documented W17 行为）。
5. ✅ 传输层桥接验证（bun WS 脚本）：ws://localhost:81/?XTransformPort=3001（网关路径）OPEN→
   connect 127.0.0.1:6567 → connected ✓；直连 :3001 ✓；sandbox 可出网直连公网 Mindustry 服务器。
6. ✅ 静态审查 net 三件套 + proxy 五件套（arcnet relay/session/control/allowlist）= W17-A8/W18 最终版。
7. ✅ 紧急 boot TDZ 修复（非我所有权，共享树阻塞）：unit.ts L150 `let playerBuilderProbe=null` →
   裸 `var`（cycle: unit→world→generators→blocks→defense→inputhandler→unit，inputhandler 模块作用域
   setPlayerBuilderProbe 在 TDZ 窗口运行）。3 消费点 `!== null`→`!= null`。已 commit 774643d。
   inputhandler.ts 本体（A5 独占）未动 → 移交建议：注册改惰性。
8. 🔶 浏览器走到 Join Game 对话框（07-joindlg.png 16:23）后中断（主控判定超时重派）。

## 重试会话（16:28 起）计划

- [ ] A. 接管浏览器锁（owner=W19-A7 本人，刷新 epoch）
- [ ] B. 完整 join live 测试（:81 网关路径 + :3000 dev 路径）→ 观察三连报错是否复现
- [ ] C. 修 in-world 冻结（W18-A5 R4 遗留：join 成功后渲染无响应）若仍复现
- [ ] D. WS 成功/失败路径 UI 反馈验证（connectfail 对话框文案 1:1）
- [ ] E. 任务指引第 2 条评估：mini-services/proxy(:3001) 已是完整 WS→TCP 桥（含 vanilla v7
      必需的 arcnet UDP 注册 relay），等价并强于建议的 mp-bridge(:3010)——不重复造轮子，报告说明。
- [ ] F. bun run lint（我的文件）+ 最终报告 W19-A7.md

## 重试会话日志

- 16:28 接管。git status 干净（unit.ts 修复已在 774643d）。proxy :3001 存活（pid 24306）、
  mserver :6567 存活（pid 24377）、dev :3000 存活。三个 agent-browser 守护进程（26872=上次 W19-A7 session）。

## 第三次会话（16:58 起，主控续派：层 3 in-world 渲染死定位修复）

- 16:58 工具恢复（load 0.05，上轮沙箱故障已过）。本轮唯一目标：层 3 定位+修复。
- 排查方向（主控给的优先级）：① rAF 链断裂（webapp.ts 回调异常 kill 调度？）
  ② 渲染路径异常风暴 CPU 打满饿死 rAF ③ WebGL context lost ④ join 后 UI 状态机切换不完整。
- 修复边界：net/net-client.ts 独占可改；webapp.ts/graphics/** 只读→移交。
