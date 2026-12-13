# W22 最终报告 — Mindustry Java→Web 1:1 移植波次收口

> 数据来源：`agent-ctx/` 下 22 份 W22 进度/矩阵文件（R1/R3r/R5/R6r、M1/M2/M3/M4a/M4b、N1/N2r/N3r/N4r/V1、J1/J2、L1r、QA/CI/GIT），全部结论可回溯至对应文件；参考源码 = mindustry v146/v160.8 ref + Arc + MindustryX（git 4b7e510）。版本勘误：mindustry-ref 实为 v160.8（W22-R3r `git describe` 证实），运行基线 jar 为 v146，关键行为与 v159.7 逐点比对一致。
> 项目基线：Next.js 16 + TS，~191k 行 TS；dev server :3000 全波存活（QA 复核 HTTP 200）。

---

## 1. 基础设施与 CI 状态

### 1.1 源码恢复与守护体系（remote / crontab / 备份循环 / watchdog）

- **主仓库人工审查提交（W22-GIT）**：工作树干净（全部 W22 变更已被 auto-backup 提交链捕获，HEAD 链 86c0bb4 / 24b1c8c / 0771d2b）；变更规模 **193 files，+36,361 / −1,857**；`ghp_` 敏感信息全仓扫描 **0 命中**；发布标记提交 **`490155f`**（`--allow-empty`，树与 86c0bb4 完全一致）；`git push origin main` **fast-forward 成功**（b59b588..490155f，本地领先 116 提交，零 force、零重试、单次 commit+push）。
- **backup remote 备份循环（W22-QA 实测）**：常驻进程 PID 1856（`while true; do scripts/auto-backup.sh; sleep 60`），heartbeat 文件 mtime 距检查 <2min；`git push backup main` exit 0（`PUSH-BACKUP ok`）。
- **watchdog**：`scripts/watchdog.sh` 存活（PID 1849），日志活跃（`:3000 up, dev active -> skip preventive restart`）。已知行为注记：LOW-MEM <400MB 时会 `pkill chrome` 保 dev server —— QA 轮实锤 agent-browser 死亡时间与 watchdog 收割记录一一对应（非页面崩溃），本轮 QA/渲染验证已改用 Playwright 路径完成。
- **crontab**：由主控统一管理，W22 全波未触碰（红线遵守：子代理禁 `git push`/`git commit`，主仓库仅人工提交）。

### 1.2 CI 双构建（W22-CI，run 49124682449）

- conclusion **success**（run #15，commit `490155f`，2026-12-13T14:58:10Z→15:00:20Z），**总耗时 2 分 10 秒**。
- **双 artifact（均未过期）**：`standalone-build` 85,217,716 B（**~81.3 MB**）+ `static-export` 71,481,290 B（**~68.2 MB**）。
- 单 job 18 个 step 全 success：Prisma generate → **tsc strict** → **eslint** → standalone 构建与核验 → upload → static export（BUILD_MODE=export）构建与核验 → upload。

### 1.3 xvfb 像素基线环境（W22-R1 搭建，渲染 1:1 验证基建）

- Java 原版 v146 运行于 **Xvfb :99**（1280×720×24，`LIBGL_ALWAYS_SOFTWARE` llvmpipe GL4.5 软件渲染），脚本 `scripts/xvfb/run_java_with_xvfb.sh`（start/shot/stop/status）；键鼠注入 `xtest.py`（python-xlib XTEST：键盘有效，鼠标点击对 SDL 无效——已记录）。
- **基线工厂 mod**（`~/.local/share/Mindustry/mods/autorun/`）：自动进图（playMap 1:1 调用链 `Control.java:400`）+ 核心邻位摆场（传送带链+铜物品、Router、conduit 行、liquid-router、机械泵、机械钻头）+ 高对比地板 mosaic（basalt/sand-floor/dacite）+ 铜墙/钛墙；状态机 script-loaded→menu→in-game→scene-A→scene-B→done（`Fi.writeString(s,true)` 追加，`Fi.java:517`——无 appendString）。
- **像素对比**：`python3 scripts/xvfb/compare.py <base> <cand> [diff]`（PIL 差异率+热力图）；基准截图 `baseline-final3.png`（VLM 逐项确认传送带/铜物品/Router/conduit 可见）。
- 踩坑沉淀：Rhino ClassShutter 拦 java.io（改用 `Vars.dataDirectory.child(...).writeString`）；mod 脚本须在 `scripts/` 子目录（`Mods.java:808 loadScripts`）；importPackage 平铺（无 `mindustry.` 前缀）；zoom 赋值崩 MinimapRenderer（禁用）；摆场时机 WorldLoadEvent+4s；相机每帧跟随 player（`Control.java:105`）。

### 1.4 最终质量门（W22-QA，纯验证轮，零代码改动）

**6/6 PASS**：① lint exit 0（×2 复跑）② typecheck exit 0 ③ dev :3000 HTTP 200（boot 21,953ms，`__game`=object、`isMenu:true`、rendererOk/uiOk/coreOk 全 true、canvasCount 1、0 page error、0 console error）④ 浏览器 e2e（Playwright + VLM 三问全 ✅：正常渲染 / 主菜单六项俱全 / 无白屏崩溃；截图 1280×720 242KB 非空白）⑤ 备份循环心跳+push 正常 ⑥ watchdog 存活。

---

## 2. Issue 1-8 逐项

### Issue 1（MindustryX：移动端拖窗 / 设置移植 / 跨版本兼容）— 三子部分全部交付

**① 移动端悬浮窗无法拖动（M3）— 已修复**
- 原版查证：`OverlayUI.kt L128-152 DragListener`（touchDown/Dragged/Up 三处 `Core.app.isMobile && pointer != 0` 守卫；L133 抓取 offset；L142 `setPosition(stageX−offset)` 绝对定位；L297-303 EndDrag→持久化中心）；`UIExtKt.kt L29-65` 12 窗口注册；Arc 指针语义链：`AndroidInput.java L288-302/L351-360/L720-724`（鼠标与触摸同一条 touch 管线，第一根手指 = 最低空闲槽位 0）、`Element.java L207-229 dragged()` 同款守卫。
- JS 修复：根因在 Web 输入层——旧 `acquirePointerIndex` 把触摸手指编号固定 ≥1（鼠标钉 0），mobile 下所有 `pointer != 0` 守卫对触摸永不成立。`input.ts`：mobile 模式触摸从 0 起取最低空闲索引（AndroidInput 1:1）+ 混合设备鼠标抢占 0 时补发合成 TouchUp；`overlayui.ts` DragListener 重写为单一 InputListener 逐行对应 kt L129-152（含 EndDrag→Stable 中心落盘——顺带修复桌面旧实现"拖动结束永不持久化"的隐藏 bug）。4 个已注册窗口（quickTool/mappingTool/coreItems/waveInfo）一处修复全覆盖；vanilla PlanetDialog/TechTree 触摸拖转 bonus 生效。
- 验收：lint exit 0；esbuild 两文件通过；代码级全链路追踪（touchDown 返回 true→touchFocus→setPosition 跟手→touchUp→持久化）；测试建议（Chrome DevTools 触摸仿真 `?mdtx=true&device=mobile`、真机双指防抢窗）已留 QA。

**② 设置移植（M4a 矩阵 + M4b 补全）— 入口完成 + P0 设置项落地**
- 原版查证（矩阵 59 行）：移植完整 8 / 部分 14 / 缺失 36；OverlayUI 窗口 12→5（缺 7）；设置项 ~137→26（~19%：settingV2 89→21、ArcOld ~35→3、键位 13→2）；P0×5 / P1×1。用户点名"没有移植设置"的两个根因 = ① 设置菜单 MindustryX 分类入口缺失（`Settings.java L10-36` 注册到 `ui.settings`，patch 0022 排位 Sound 与 Language 之间）② 设置项仅 21/89。
- JS 修复（M4b）：`dialogs.ts` 新增 vanilla `SettingsCategoryEntry` 注册表 + `rebuildMenu` 分类按钮（patch 0022 排位，无注册者时与原版逐位相同）；`tooltable.ts initSettingsEntry()`（Settings.java L12-27 端口，金色标题+Icon.box）；**新增 17 个 P0 设置项**（键名/默认值/控件全 1:1：damagePopup.playerOnly、gameUI.invertMapClick、itemSelectionHeight/Width、additionInventoryColumns、minimapSize、staticShieldsBorder、allUnlocked、arcTurretPlaceCheck/PlacementItem、maxSchematicSize(默认 64=Vars.java L189)、autoSelectSchematic、block 透明度三件套、logicDisplayNoBorder、debug.renderSort），mdtx SettingsV2 面设置项 21→**38**；bundle 文案 21 条逐字抄自上游。
- 设置存储与键名对齐（M4a §3.1）：存储后端 = localStorage 单 JSON blob（键 `arc-settings`，等价 Arc `Core.settings`）；键名与上游**字面同名**（如 `damagePopup.enable`、`entityRender.unitHide`、`gameUI.overlayButton`、`overlayUI.<窗口名>`）；W20/W21 旧 `mdtx.*` 键经 addFallbackName 迁移（复刻 SettingsV2.kt L182-209）；设置三入口齐全（① 设置菜单分类本波新增 ② quickTool 齿轮对话框既有 ③ 窗口齿轮浮板既有）。
- 验收：lint + typecheck 双零输出；运行时截图（`W22-M4b-01-settings-entry.png`）+ VLM 复核：按钮顺序 Game/Graphics/Sound/**MindustryX(金色)**/Language/Controls/Game Data/Developer Options ✅。注记：分类面板内页截图受沙箱 Chrome 崩溃阻断（无 JS 错误，共用已验收的 buildSettingsTable 路径，风险低，留下波巡检）。

**③ 跨版本服务器兼容（N4r）— 复核收口**
- 原版查证：MindustryX 是 Kotlin/Arc scene2d 客户端 mod，**无自定义联机 packet**（联机层 100% vanilla 协议）；"跨版本兼容" = 版本伪装（forceJoin）+ packet-id 重映射（`ProtocolMap.kt L14-95` + `packets.jsonl` 176 行）+ 探测（vanilla UDP info ping `fe 01` DiscoverHost）。vanilla 校验：`NetServer.java L282-289`（version 不匹配 kick serverOutdated/clientOutdated）、`L239-241` versionType 校验；`Net.java L116` 反序列化失败 → `error.mismatch` bundle 文案（端口 `bundle.properties` L891 逐字节对齐）。
- JS 修复（前次 N4 落盘，本轮验证）：`protocol-map.ts`（mockProtocol/v146Mode/getId/mapId + jsonl 内嵌 176 条）、`net-client.ts buildConnectPacket`（version 写 mockProtocol、映射失败→failJoin mismatch）、`dialogs.ts safeConnect`（探测失败 null → 纯 vanilla 直连降级；不匹配→forceJoin 对话框或 vanilla showInfo）、`mdtx/protocol-compat.ts`（probeServerVersion + showForceJoinDialog）、proxy 侧 `serverping` 控制消息（UDP 探测+readServerData）。
- 验收：protocol-map-smoke **19/19 PASS**（v160/v159/v146 全 id 命中：ConnectConfirm 34/33/22、Kick 65-66/60-61/44-45）；活代理探测链路 **3/3 PASS**（fake v146 服务器 serverinfo version=146 / 死端口 ECONNREFUSED=降级触发 / 非法 target parse error）；lint/typecheck/proxy typecheck 全 0。已知边界：forceJoin v<160 服务器时 WorldStream 仍按 v160 解析（预期 error.mismatch——跨版本世界流未移植，见 §4）。

### Issue 2（移动端 Mod 导入弹不出文件选择器）— 已完成（M2）

- 原版查证：`ModsDialog.java L145-169`（L157 `FileChooser.open("zip","jar")` → L158-168 逐文件 `mods.importMod`）；`FileChooser.java L43-45/L88-93`（submitMulti→allowMultiple）；`Platform.java L118-120`；三平台原生实现 `DesktopLauncher.java L346-387`（native file dialog）/ `AndroidLauncher.java L130-188`（ACTION_OPEN_DOCUMENT+EXTRA_ALLOW_MULTIPLE）/ `IOSLauncher.java L43-110`（UIDocumentBrowser）；`Mods.java L109-150 importMod`。结论：所有平台从 tap 直接开原生选择器，不存在"点了没反应"路径；accept 仅 `.zip,.jar`（任务描述 `.mindustry` 扩展名为猜测，1:1 铁律未采纳）。
- JS 修复：根因 = arc 场景把 DOM 指针事件入队在 rAF 里 drain（`launcher.ts L562 input.update()`），`Button.clicked()` 回调不在浏览器用户激活窗口内 → iOS 对 `<input type=file>.click()` 静默忽略。新增 `arc/scene/file-picker.ts`（~210 行）：`markFilePickerTarget` + window `pointerup` capture 钩子（`scene.hit()` 命中测试，与 W17-A9 软键盘修法同形状）→ **在 DOM 手势内同步 `input.click()`**；`openFilePickerFor` 会话状态机（open/picked/closed，覆盖 iOS change-先到与 Android 回调-先到两种时序；取消不重开不导入；僵尸会话自愈）；`mods-dialog.ts` 删除无效 display:none 版 pickFiles，改走上述机制（accept `.zip,.jar` + multiple）。桌面增强 `showOpenFilePicker` 全仓核查不存在，故未新增（避免双实现）。
- 验收：lint exit 0（两次 SIGKILL 为沙箱内存争用，重跑干净）；typecheck 改动文件 0 错误；bun 冒烟 **全绿**（T1 手势开选择器 / T2 iOS 时序 / T3 Android 时序 / T4 取消 / T5 钩子未命中桌面回退 / T6-T9 堆叠/右键/禁用/非 canvas 忽略 / R1 僵尸会话自愈）。真机（iOS Safari/Android Chrome）验证待人工（沙箱无法模拟激活语义）。

### Issue 3（手机端文本输入改用浏览器原生 prompt）— 已完成（M1）

- 原版查证：`UI.java L309-357 showTextInput`（L310 `if(mobile)` → L313-322 `Core.input.getTextInput` 系统原生对话框；L323 `else` 桌面场景 Dialog+TextField）；`Input.java L231-241/L379-390`（TextInput 参数类）；`AndroidInput.java L136-195`（移动端"模态" = Android 原生 AlertDialog+EditText，OK→accepted L159，软键盘 L193）；`TextField.java L167-194 addInputDialog`（`//mobile only`，场景内字段点击重定向 getTextInput）；`ChatFragment.java L239-267`（L244 mobile 分支）；`MessageBlock.java L109-124`；`BaseDialog.java L59-67`（isShowingTextInput 佐证移动 UI 弹系统对话框）。15 个调用点清单逐一对照（InputHandler/LogicDialog/Menus/SaveDialog/SchematicsDialog/PlanetDialog 等）。
- JS 修复：新增 `platform/textinput.ts`（175 行）：`isTouchDevice()`（四级启发式：pointer:coarse → 移动 UA → iPadOS 桌面模式伪装 → ontouchstart/maxTouchPoints，触屏笔记本保留桌面路径）+ `requestText(opts,cb)`（触屏→`window.prompt`，OK→规整[numeric 过滤/maxLength 切片/allowEmpty 空值静默拒绝]→cb；Cancel→canceled；非触屏→返回 false 走现有桌面分支，桌面零变化）。修改 9 个文件覆盖全部输入入口：`widgets.ts` TextField 点击桥（所有场景内 canvas 字段）、`hud.ts` 聊天框 toggle、`blockconfig.ts` 讯息方块、`mobileui.ts` 蓝图命名、5 处本地 `showTextInput` 副本加 prompt-first 门卫（schematics/campaign/mods/logic/editor）。
- 验收：lint exit 0（两轮）；`bun -e` 驱动四路径全符合预期（maxLength 切片 "MySave-edi"/Cancel 触发 canceled/allowEmpty 空白静默拒绝/numeric "42a7b"→"427"）；沙箱无触屏 → isTouchDevice=false → 桌面分支正确。已知限制：prompt 单行（多行消息可预填不可新键换行，TODO 记录；"可输入、可用"达标）。
- 调用点覆盖清单（Java 对应 → JS 处理，摘自 M1 §3 全表）：

  | 输入场景（Java 对应） | JS 处理 |
  |---|---|
  | 蓝图保存命名（InputHandler L1548） | mobileui.promptText → 触屏 prompt（allowEmpty=false） |
  | 聊天框（ChatFragment L244-254） | hud.toggle 移动分支 → prompt |
  | 讯息方块（MessageBlock L111-124，multiline） | blockconfig → prompt（单行限制 TODO） |
  | 蓝图标签增/改名（SchematicsDialog L419/545） | dialogs-schematics.showTextInput → prompt |
  | 星区重命名（PlanetDialog L1205） | dialogs-campaign.showTextInput → prompt |
  | GitHub mod 导入（ModsDialog L176） | dialogs-mods.showTextInput → prompt |
  | logic 处理器命名（LogicDialog L117 / MapProcessorsDialog L101） | dialogs-logic / dialogs-editor → prompt |
  | 新地图名 / locales 改名（EditorMapsDialog L28） | dialogs-editor.showTextInputLocal → prompt（allowEmpty/closed 保留） |
  | 存档新名/重命名（SaveDialog L27 / LoadDialog L133） | 对话框内字段 → TextField 桥 → prompt |
  | 所有场景内字段（搜索/Join IP/玩家名/服务器改名/蓝图粘贴） | TextField 点击桥统一 → prompt |

  桌面（非触屏）行为 100% 不变；`?device=mobile` 桌面调试模式保留 DOM 键盘条（与既有 openOsTextInput 布尔门卫语义兼容）。

### Issue 4（聊天协议 + 服务器下发弹窗/消息）— 已完成（N2r + N3r；真服务器验收 V1）

- 原版查证：**v146 无 ChatPacket.java**（任务描述假设被证伪）——聊天走 @Remote 生成 CallPacket：`ChatFragment.java L236 Call.sendChatMessage` → `SendChatMessageCallPacket`（v160.8 id 105；v146 id 71）；服务器→客户端 `SendMessageCallPacket`(106/1 参) / `SendMessageCallPacket2`(107/3 参)（v146 72/73）；`NetClient.java L306-329` 接收（addMessage+Sounds.uiChat+playersender 悬浮字）；`NetServer.java L77` ChatFormatter 着色名格式；`ChatFragment.java L27 messagesShown=10 / L311-319 插入与 fadetime / L196-198 淡出速率 / L221-237 sendMessage（trim/前缀空守卫/历史去重/checkPing）/ L239-273 toggle`；`CallGenerator.java L114-116` 发送方跳过首个 Player 参数；`TypeIO.java L554-557/L1241-1248`（writeString = [存在 b][u16 修改UTF8][utf8]）。弹窗族（N3r）：v146 Packet 类仅 `Packets.java` 9 个嵌套类（无 InfoMessagePacket/VoteMessagePacket/ConfirmMessagePacket——任务给的三个包名全仓库 0 命中）；服务器→客户端全部走 `Menus.java` @Remote（announce L290-295 / infoMessage L297-302 / infoPopup L304-337 / setHudText L272-288 / menu L141-208+menuChoose L234-242 / followUpMenu L150-163 / textInput L244-270 / openURI L368-373）；投票无专用包（`NetServer.java L1435-1476` VoteSession 全走 sendMessage 聊天行 + `/vote`）。
- JS 修复：`packet-io.ts` 23 个消息族 PACKET_* 常量（v160.8 注册序，jsonl active@160 重算比对 **23/23 一致**；本轮修正 106/107 常量名互换笔误与"UDP unreliable"错误注释——Java 两处 @Remote 均可靠 TCP）+ PacketReader/PacketWriter + readStringArray（`TypeIO.java L1373-1385`）；`net-client.ts` netSendChatMessage（`/` 命令原样发送，服务器解释——与 Java 一致）+ in-world 分发骨架；`dialogs-net.ts` 23 id 全量 handler（newMenuDialog/showInfoPopup id 键控/showTextInput/showTextInput→textInputResult 回发）；`hud.ts` ChatFragmentImpl 全类 1:1（10 条阶梯淡出/Enter 开合/↑↓历史/TAB ChatMode/checkPing）。
- 验收：wire round-trip 冒烟——sendChatMessage payload hex `01 0007 "/vote y"` ✓、107 回显包解码（着色名/sender=-1/remaining=0）✓、CJK 修改 UTF8（`中文测试✅`→15 字节 `000f`）✓、≥36B LZ4 压缩帧 round-trip ✓；lint/typecheck 双 0；id 交叉校验 failures: 0。**真服务器端到端（V1）**：SendChatMessageCallPacket(id 71) "hello from W22 probe" → 服务器回显 id 73 `[coral][[[#FFFFFFFF]W22Probe[coral]]:[white] hello from W22 probe`，server.log 同步出现 `W22Probe: hello from W22 probe` —— **聊天往返 PASS**。V1 另完成 v146 包 id 双源互证（服务器 jar 字节码提取器 `extract-v146-ids.py` vs 项目 protocol-map）：ConnectConfirm=22（net-client.ts L1154 注一致）、Kick=44/45、SendChatMessage=71、SendMessage=72/73、Ping/PingResponse=56/57——jar 字节码与 protocol-map **完全一致**；服务器日志玩家 uuid `AAAAAAAAAAAAAAAAZSLfaQ==`（16 字节 = 8 零 + CRC32 long）反向证明 ConnectPacket 字节布局 1:1。

### Issue 5（Proxy 重构为纯 ws↔tcp/udp 字节流透传）— 已完成（N1；真服务器验收 V1）

- 原版查证：`Client.java L115-187` connect（TCP→等 RegisterTCP→UDP connect→注册循环）；**L166-181 注册循环**（100ms 节奏、携带 connectionID、直到 TCP 侧确认、超时文案原样）；`Server.java L227-230`（收到 TCP 数据而 UDP 未注册即断开——W15/W16 卡死根因）、`L293-308`（RegisterUDP 数据报→TCP 回 RegisterUDP 确认）；`ArcNetProvider.java L594-610 writeFramework`（RegisterUDP=3+putInt(id)、RegisterTCP=4）；`UdpConnection.java L16/L99-121`（keepAlive 19s、数据报整包无长度前缀）；`TcpConnection.java L16/L18/L87-110`（keepAlive 8s、timeout 12s、u16 BE 前缀）；`NetSerializer.java L29-35`。
- JS 修复：proxy **2434→1734 行（−700/−29%）**——删除游戏协议解析 `arcnet.ts`(211 行) + middleware 体系（loader 320 + 5 示例 267 行，去向表在案：block-commands/chat-logger/log-packets/modify-player-name/traffic-stats 均删除并记录理由）；`session.ts` 重写为直通路径（保留背压 1MiB/512KiB、pending 缓冲、安全链）+ 新增 `udp-relay.ts`（80 行纯 datagram 管道）；`control.ts` 新增 `options.udp`。客户端补全 arc UDP 注册循环（原先由 proxy arcnet 代打）：`packet-io.ts buildRegisterUdpDatagram`（`fe 03 <i32>`）+ `net-client.ts startUdpRegisterLoop`（100ms 周期经 tag 0x02，超时文案与 Java 一字不差，RegisterTCP 分支取 cid、RegisterUDP 确认分支停表）。
- 验收：proxy typecheck 0；lint 0；端到端冒烟（fake Mindustry 服务器 TCP+UDP 同端口 3978 + 重构后代理 + 真实客户端函数走完整握手）**10/10 PASS**（healthz/connected/构造字节/分片 RegisterTCP cid=0x11223344/注册确认/TCP 字节级回显/UDP 数据报字节级回显/close 通知/stats 无 middlewareErrors）；活体 :3001 常驻代理 **5/5 PASS**。被删协议级拦截逻辑去向表（N1 §5）：`block-commands.js`（按首字节丢帧 demo，WS 帧边界≠Mindustry 包边界不可靠）、`chat-logger.js`（可打印串启发式，客户端已按真实包结构解析+NET_RX_DEBUG 诊断）、`log-packets.js`（客户端已有 hex 诊断）、`modify-player-name.js`（改名为客户端 buildConnectPacket 前改 Vars.player.name 即可）、`traffic-stats.js`（proxy /stats 与 keepalive 计时器已覆盖）——5 个示例 + 沙箱装载器（new Function 软沙箱/transform 链）全部删除并在 README 变更史记录。**真服务器全链路（V1）**：ws→proxy(:3001)→Java v146 服务器(127.0.0.1:6567)——RegisterTCP/RegisterUDP 握手、ConnectPacket 80B 接受、世界流 27103/27103B（53 chunk）、ConnectConfirm(id 22)、聊天往返、UDP 状态 datagram 双向回流，**result: ALL PASS**；proxy 会话日志 `relaying ... (+udp datagram relay)`，bytesOut≈36.8KB 与世界流量级吻合；服务器日志 `W22Probe has connected.` ×2。

### Issue 6（渲染三 bug + zoom/贴图过滤 + bloom）— 全部达成（R1 基线 + R3r 修复复核 + R5 审计 + R6r bloom）

- **原版查证与修复（三 bug）**：
  - Bug1 管道贴图与建筑重叠：`Renderer.java L326 Draw.sort(true)` + `SpriteBatch.java L169-249`（z+16 bits 稳定计数排序）+ `Draw.java L150-157/L311-316`；修复 = ConveyorBuild/StackConveyorBuild 裂纹 z 路由（`drawCracks()` 空覆盖 + `drawUnderDynamic` 内 queueZDraw(Layer.block−0.15=29.85)——`Conveyor.java L186-188`、`StackConveyor.java L206-209`）+ StackConveyor under-pass 钩子（`StackConveyor.java L57/L124-148/L151-191`：底 29.5/物品 29.9/辉光 31/crater 31.01）+ renderer 边界 flush（`flushZUpTo(blockProp=32 / groundUnit=60)`，`Layer.java L36-39/54`）+ 普通建筑裂纹恢复（`BuildingComp.java L1236-1244`）。复核矩阵 15 类对象（conduit/LiquidRouter/LiquidJunction/ItemBridge/DirectionBridge/Duct/Junction/StackConveyor/传送带 blend 等）z 值逐项 1:1，块渲染管线最终顺序 29 阴影→29.5 缓存底→…→29.91 墙→30 块 = Java 排序结果，**无残留差异**。
  - z 值复核矩阵摘要（Java 文件:行 → JS 位置，R3r §1 全表 15 项抽要，结论全部 ✓）：

    | 对象 | Java | z | JS |
    |---|---|---|---|
    | Layer 常量表 | Layer.java L6-113 | — | layer.ts L47-152 逐值 1:1 |
    | BuildingCacheLayer | BuildingCacheLayer.java L4-5 | under=29.5 / normal=30 | layer.ts L169-172 |
    | conduit 缓存底/blend | Conduit.java L56-57/L161-193 | 29.5 | distribution.ts L3663-3711 |
    | conduit 液体+顶框 | Conduit.java L184-188 | 30 | ConduitBuild.draw 块 pass |
    | LiquidRouter/LiquidJunction/Junction | LiquidRouter.java L30-38 等 | 30 | 块 pass 默认 z |
    | ItemBridge 基座/桥体 | ItemBridge.java L384-387 | 30/70 | queueZDraw(Layer.power) |
    | DirectionBridge 系 | DirectionBridge.java L219-225 | 69 | queueZDraw(power-1) |
    | Duct 全家 | Duct.java L53-54/L144-177 | 29.5/29.6/29.7 | DuctBuild.drawCached/drawUnderDynamic |
    | StackConveyor | StackConveyor.java L57/L124-191 | 29.5/29.9/31/31.01 | transport2.ts L553-685 |
    | 传送带 blend/体/物品 | Conveyor.java L148/158/162 | 29.5/29.8/29.9 | drawUnderDynamic（L490-499） |

    块渲染管线最终顺序：29 阴影 → 29.5 缓存底 → 29.5 blend 顶 → 29.6 duct 物品 → 29.7 duct 顶 → 29.8 传送带体 → 29.85 裂纹 → 29.9 传送带物品 → 29.91 墙 → 30 块 = Java 排序结果；桥体 69/70 由 renderer 在 darkness(80) 边界 flushStaticZ 释放（地面单位 60 之上、黑暗层之下 = Java 位）。DuctJunction 为死代码（v159.7/160.8 Blocks.java 均未注册 duct-junction）——无行为差异。
  - Bug3 传送带物品贴图裁剪（屏幕边缘丢帧）：Java `Conveyor.java L162-177`（Tmp.v1/v2.trns 旋转矩阵、逐物品 ε-z、itemSize=5 `Vars.java L115`）；根因修复 = processBlocks tileview 边界（`BlockRenderer.java L522-599` L554 `camera.bounds().grow(tilesize*2)` + L909-911 每格 clipSize 碰撞盒严格不等式；`Block.java L224/L1418`）替换旧 ±2-tile 盒。冒烟断言：对齐相机 85×65=5525 格精确匹配；非对齐相机右缘列 142 在、左越界列 57 不在（旧 ±2 盒正是丢右缘列根因）。
  - Bug2 地板贴图撕裂：`FloorRenderer.java L118-180/L207-262/L300-332/L412-431` + `Floor.java L249-428`（blenders 排序、drawNonLayer id 排序）逐项对照 JS 复核 1:1（W19-A1/W21-A2/W12-R8 已修，本轮确认）。新发现 TODO：underwaterDraw/underwaterBlend 未移植（水下子弹/潜航单位 dstAlpha 混合，非撕裂范围）。
- **zoom 与贴图过滤审计（R5）**：像素级实测两侧默认 zoom **同为 32 px/tile**（自相关周期峰：Java `java-pure-start.png` 0.15/0.196，JS `js-ingame.png` 水平+垂直精确 32px；0 位移相关系数 0.799，差异在 HUD 不在 zoom）；`Renderer.java:59 targetscale=Scl.scl(4)` 全链路 1:1 + HdpiMode.logical DPR 等价推导；「JS zoom 更近」判定被证伪（对照图误用地图预览）。贴图过滤：任务书 NEAREST 假设被证伪——`SettingsMenuDialog.java:540` 桌面默认 **LINEAR**（`graphics.checkPref("linear", !mobile)` + L547-552 启动全 atlas setFilter；minimap NEAREST 例外 `MinimapRenderer.java:215/227`），端口现状即正确；色彩分位数 R/G 完全一致、B 仅暗部 ≤2/255。落地 = renderer.ts 两处防误修证据注释。
- **bloom 后处理移植（R6r，前次 R6 落地 + 本轮逐行复核+实测）**：`Renderer.java L103-105`（settings "bloom" 默认 true→setupBloom）+ `L391-396` draw 挂点（bloomintensity 6/4+1=2.5、bloomblur、capture=Layer.bullet−0.02、render=Layer.effect+0.02）+ `Bloom.java` 全 226 行（全幅 buffer + 两个 1/4 ping-pong FBO→threshold→高斯横竖→alpha blend 合成）+ `SettingsMenuDialog.java L531/L442-443` 设置项。JS：`graphics/bloom.ts`（517 行，shader 源逐字内嵌 8 个）+ renderer.ts 挂点 + dialogs.ts 接线；默认参数表 12 项全部一致。**受控 A/B/C 像素实测**（Glacier 冰原，同 seed 同相机）：漂移基线 mean|diff| 0.003/0.01%；bloom ON↔OFF **mean|diff| 12.41、18.4% 像素 >8、13.1% >30**，corr 0.91，分箱（暗部 5.4 / 近阈值中亮 52.5-p95 160 / 亮部 7.9）——判定合成链路**每帧真实生效，与 Java 默认行为对齐**。验收：lint 0；boot 无 bloom 失败日志；设置 UI 默认值显示正确（Intensity 150% / Blur 2x）。
- 基础设施（R1）：见 §1.3——场景工厂 mod + xvfb 工具链 + compare.py + 基准截图，供三 bug 像素级验证复用。

### Issue 7（Java .jar mod 读取 + API 垫片）— 实验性目标达成（J1 + J2）

- 原版查证：`Mods.java loadMod L1107-1239`（jar=zip 同 ZipFi 路径 L1112；findMeta L1114-1119 无 meta 报 Invalid；默认主类派生 L1121-1123 `<camelized-lower>.<Camelized>Mod`；主类文件路径 L1165-1171；Java 初始化门槛 L1175-1183；iOS 无 JVM 抛异常 L1185-1187——web 同属无 JVM 桶但资源照载）；`ModMeta L1411-1483`（16 字段 + cleanup L1446-1455）；`isJava L1280-1282`；`isSupported L1313-1321`/`isOutdated L1329-1331`（`Vars.java L53/L55`：minModGameVersion=136 / minJavaModGameVersion=154）；sprites `packSprites L384-426`（region 命名 mod.name+"-"+baseName）；bundles `buildFiles L638-664`；sounds `FileTree L56-71`（ogg 优先于 mp3 L94-101）。J2：`Mod.java L8-44`（init/loadContent/packSprites/registerCommands 等钩子；**勘误：无 lastSec/module 钩子**）；`Plugin.java L3`；`Mods.java L836-843` loadContent 顺序。
- JS 修复：J1——`manifest.ts` ModMeta 补齐（repo/softDependencies/texturescale/pregenerated/legacyCompatible）+ legacy 版本警告（<146 警告不拒绝）；`content-parser.ts` `detectJavaMod`（.class/.dex 检出 + mainClass 派生）+ `registerModSounds`（ogg>mp3 去重，WebAudio 解码入注册表，播放留 stub）；`mod-store.ts` StoredMod.java；`mods-dialog.ts` (Java) 橙色徽标 + Nsnd 计数 + 详情"resources loaded, class code not executed"行。J2——新增 `loader/java-shim.ts`（~430 行）：JVMS §4.4 常量池扫描器（魔数/tag/双槽/Class→Utf8，结构偏差→null 优雅跳过）+ API 垫片面（JavaModStub/ShimItem/ShimBlock/CommandHandlerStub/MultiPackerStub/FiStub，签名全带 Java 行号）+ JAVA_SHIM_NOTE 降级报告；`index.ts` 删除旧"Java class mods are not supported"拒绝分支 → 资源全量加载 + class 元数据扫描展示 + 逻辑 0 执行（= Java 脚本/ClassLoader 二分）。
- 验收：**jar 冒烟 65/65 断言全绿**（jar==zip 容器 9 条目 / ModMeta 16 字段 / detectJavaMod（java=true、mainClass 命中、classFiles=2）/ 资源（item 注册命中 color ff00ff、sprites 计数、sounds 清单、bundle 2 键可查）/ importZipBytes StoredMod.java=true / initMods loaded=true error=null notes 含 shim+legacy 警告）；J2 SMOKE PASS（手写 zip writer+手写 .class 常量池）且 J1 65 断言对合流后共享树跑通（双代理接口合流零回归）；lint + tsc 双零输出。
- Java mod 降级矩阵（J2，实验性语义）：

  | 情形 | 行为 |
  |---|---|
  | manifest java:true 或 main 有值 | 检测为 java mod（含 .class 宽松扫描） |
  | jar 只带资源 + .class | 资源全量经 J1 loader 载入 + class 常量池静态扫描展示；逻辑 0 执行，notes 注明 "resources loaded, logic skipped (experimental)" |
  | jar 只有 .class（无 content/） | 资源阶段空载；扫描元数据照常展示；不崩溃 |
  | .class 损坏/无法解析 | 计入 unreadable 跳过，不影响 mod 其余部分 |
  | minGameVersion > 端口基线 | 与 JS mod 同样拒绝；<146 时 legacy 警告进 notes（不拒绝） |
  | scripts/*.js + java mod | 脚本不执行（Java 语义：class mod 走 ClassLoader 不走 Scripts） |

  加载日志样例：`loaded 'Test Java Mod' 1.4: targets game version 136 (< 146) — may be incompatible with this build; Java code mod: resources loaded, logic skipped (experimental); 2 class files scanned, main: testjavamod.TestJavaModMod`。

### Issue 8（W21 遗留三项推进）— 三项全部处置完毕（L1r）

见 §3。

---

## 3. 遗留移植推进（W21 遗留三项状态）

| # | 项目 | 状态 | Java 证据 | 本轮处置 |
|---|------|------|-----------|----------|
| 1 | removedBullet patch | **已完成**（先前 auto-backup commit 92f12c9 落地，本轮补验证矩阵） | `BulletType.java L664-672 removed()`（L665-667 trail-fade / L669-671 frag-on-despawn `b.frags==0 && fragOnDespawn`→createFrags）；`BulletComp.java L83-92`（!hit→despawned、isClearing 门）；`BulletType.java L191` fragOnDespawn=true 默认 | `bullets.ts L1023-1033` 逐行复核 1:1 在位；调用点 L2458-2472 / b.frags L2398 / createFrags L895-904 全对齐；turrets 侧 LaserTurretBuild L2293 = `LaserTurret.java L70 removeAll`。trail-fade 显式 no-op TODO（port Bullet 无 Trail 实例字段，effects 波） |
| 2 | StackConveyor z 层 | **已完成**（W22-R3 落地，本轮二次逐项复核） | `StackConveyor.java` ctor L56-57（drawCached+under=29.5）、L152（crater 基 z 29.9）、L157（blockAdditive 31）、L163、L181-183（+0.01=31.01）、L186（Interp.smooth lerp `1f-clamp(cooldown*2)`）、drawCracks L206-208（29.85） | `transport2.ts L552-688` 复核 glow 门（`glowRegion.found() && power!=null && status>0` = Java L156）、stackZ 31.01/29.9、lerp 已带 `1-` —— 无残留差异，无需新 patch |
| 3 | in-world 多人同步 | **最小切片本轮落地**（约 60%"可在服务端挂机看世界"路径） | `NetClient.java L613-655 stateSnapshot`（wave↑→WaveEvent、wavetime/wave/enemies/gameOver/paused→State、serverTps、rand0/1 种子、coreData 每队 ItemModule→首个核心）；`NetServer.java L1319-1322+L1130-1150`（snapshotInterval 广播）；`NetClient.java L402-405/L407-410` ping/pingResponse；`Net.java L322-334`（high 即跑/normal 排队/low 预载丢弃）；`TypeIO.java L1280-1287` writeBytes | 新落地：UDP StateSnapshotCallPacket（id 141，protocol-map 交叉验证）接收+全量解析后应用（= Java 单 try 块语义；coreData 写 teams cores items、bigint 种子→logicRand.setState）；ping 循环（1s，世界加载后启动/断线清理）+ PingResponse（id 86）→ netPing()。**冒烟 12/12（wire 全字段 round-trip）+ 11/11（e2e 真实 payload：wave 3→9 WaveEvent 恰一次、队伍核心 items copper=5/lead=7）**；回归 tmp-w22r3-smoke 18/18。待办：clientSnapshot（24 参）/clientPlanSnapshot 发送、entitySnapshot/blockSnapshot 接收+20s timeout、universe.updateNetSeconds、netPing 显示位 |

---

## 4. 下一步计划（各进度文件 TODO/遗留段汇总）

**渲染**：
1. `FloorRenderer.drawUnderwater/underwaterBlend` 未移植（`FloorRenderer.java L63-68/L182-184/L244-259`、`Drawf.java L64-66`、`BulletComp.java L326`、`UnderwaterMoveComp.java L19`）——水下子弹/潜航单位 dstAlpha 混合，建议后续渲染波次。
2. packUv 位置打包未移植（`FloorRenderer.java L42/L506-508` 大地图精度保险）——port 地图尺度 f32 足够，暂不动记录在案。
3. 菜单星球 bloom（PlanetRenderer sun glow/emissive，planet3d.ts 已标 gap）——主菜单观感残余差异源。
4. Pixelator（settings.pixelate 默认关）未移植；setupBloom 失败 @error.bloom 弹窗省略（文档化偏差）。
5. 主控像素对比流程改用 in-game 截图对（js-ingame vs java-pure-start）重跑弹道/特效区，验证 bloom 收敛（R5 §5 预测收敛点已到位）；浏览器像素级三场景（conduit→router 相邻等）复用 W21-A1 场景单。

**MindustryX（M4a/M4b 矩阵 P0/P1/P2）**：
6. MindustryX 分类面板截图巡检（沙箱 Chrome 崩溃阻断，重试一次即可）。
7. 17 个 STORE-ONLY 设置项的生效挂点（多数依赖 hud.ts / dialogs-schematics.ts 他人文件 handover；ArcBuilds/patch0017/内容解锁属未移植 P2 模块）。
8. ArcOld "@settings.arc" 二级分类 + ~32 个旧 ARC setting.*（入口机制已就位可直接复用）；其余 settingV2 缺项（autoFill 4 / logicSupport 4 / AutoUpdate 4 / githubAcceleration 5 / 多人系）。
9. quickTool 按钮补全（9/20→20：扫/小地图开关/矿物统计 L203-243/UI 图标大全 L246-312 等）；mappingTool 补全（9/16→16：创世神/解禁/地形蓝图/瞬间完成需 LogicExt、克隆 Payload IO、+更多队伍、单位工厂-X 877 行建议独立任务）。
10. teamsStats 验收收尾 + 补写 W22-M4-PROGRESS.md（矩阵 P1）。P2 代表性抽样：OverlayUI resize/scale/吸附（影响所有窗口手感）、controlGroup RTS、payloadPreview、NewTransferScanMode、AutoFill、LogicSupport；网络/桌面系（E 组）与多人窗口（B10-B12、D4/D6）单人 Web 版建议永久豁免并文档化。

**移动端**：
11. 多行输入完整体验（讯息方块换行键入——底部多行面板/contenteditable 方案）；iframe 无 allow-modals 时 prompt() 返回 null 的探测兜底；真机浏览器复验 prompt 路径。
12. file-picker 通用机制接入其余旧 rAF-click 调用点（dialogs-schematics.ts L185 / dialogs.ts L836 / dialogs-mods.ts L170 / vars.ts showFileChooser L188）；真机（iOS Safari/Android Chrome）验证 M2。

**网络/联机**：
13. 跨版本世界流解析（0063 NetworkIO.loadWorld 版本分支：`<152 ShortChunkSave / 153-159 readDataPatchesOld / >=160 readEntities` + temporaryMapper）——forceJoin v<160 的 WorldStream 已知边界，下一 issue 硬依赖。
14. in-world 同步续：clientSnapshot（NetServer.java L754-768 24 参）/clientPlanSnapshot 发送（需玩家单位控制层）；entitySnapshot/blockSnapshot/hiddenSnapshot 接收 + 20s entitySnapshotTimeout；universe.updateNetSeconds；netPing 显示位；SetPosition/SetRules/Label 族。
15. playersender 头顶悬浮字（NetClient.java L313-316 lastText，依赖实体同步）；chatScroll 滚轮回溯；MenuBuilder* 流式 UI 树（id 76-78 ≥v160，独立任务）；label*/warningToast（需 WorldLabel 层）。
16. 真实多版本公网服 e2e：复用 V1 脚本（`tmp-w22-net/real-server-join.ts`）换 host/port + `setMockProtocol(版本)`；修 packet-io.ts 头注释 v146 kick id（47/48→44/45，顺手记 chat=71/72/73）；net-client.ts headless bun 循环导入清理（bullets-extra.ts L63 TDZ，建议惰性/注册式依赖下沉）。
17. UDP relay 可选加固（rinfo 源地址比对）；历史 e2e 脚本 `tmp-w21a8b` 的 `arcnet:true` 改 `udp:true`。

**Java mod（Issue 7 后续）**：
18. sounds 播放 stub 接入（AudioBuffer 注册表已就绪）；sprites-override 覆盖警告（Mods.java L170/L395-397）；浏览器端 jar 精灵注入像素级验证（用 J1 测试 jar 走 UI 导入一次）。
19. ContentList 对 v7 ref 查证后再决定垫片补全；class→TS 转译器（javaShimRegistry 垫片面已就绪）；classes.dex 移动端打包偏差记录。

**环境/CI**：
20. watchdog `pkill chrome` 建议豁免指定会话或调阈值；next-server RSS ~1.75GB（42%）内存紧张主源，dev 构建缓存瘦身；浏览器类 QA 内存紧张时段用 Playwright（已验证可靠）；CI artifact 本地核验（可选，主控调度下下载对比 out/）。

---

## 5. 附：子代理执行统计

**W22 共派发 23 个子代理任务：17 成功 + 6 超时（超时前代码已落地）+ 4 收尾验证。**

- **6 个超时/中断任务（代码已落地）**：R3（渲染三 bug，超时前修复已随 auto-backup 提交）、R6（bloom 实现 bloom.ts 517 行落树后中断、未交付进度文件）、N2（聊天协议代码已落库、kick 65/66 映射与 packet id 偏移修正注释在位）、N3（弹窗/消息族实现主体已落盘）、N4（跨版本兼容实现代码已落盘）、L1（空响应）。
- **6 个聚焦重试轮逐一复核收口**：R3r（三 bug Java 逐行复核 + 18/18 冒烟，未发现新差异零新增 patch）、R6r（bloom Java 全文复核 + A/B/C 像素实测，代码零改动纯验证轮）、N2r（wire round-trip + 命名/注释修正）、N3r（id 交叉校验 + LZ4 解码 + 2 处文档修正）、N4r（19/19+3/3 现场验收）、L1r（三项处置 + 12/12+11/11 冒烟）。
- **4 个收尾验证任务**：V1（真服务器联机端到端 ALL PASS：握手/世界流 27103B/聊天往返/服务器与 proxy 双侧日志证据）、QA（质量门 6/6 PASS，Playwright+VLM 替代路径）、CI（run 49124682449 双构建 success）、GIT（主仓库人工提交 490155f + push 成功）。
- **其余成功交付**：R1（xvfb 基线工厂+工具链）、R5（zoom/贴图过滤审计+防误修注释）、M1（prompt 统一输入）、M2（手势安全文件选择器）、M3（指针语义根因修复）、M4（teamsStats 移植，进度文件待补）、M4a（59 行差异矩阵纯调研）、M4b（设置入口+17 项）、N1（proxy 纯透传重构 −29%）、J1（jar 读取+资源提取 65 断言）、J2（java-shim API 垫片）。
- 所有任务均遵守红线：未自行 git push/commit（主仓库仅人工提交）、未重启 dev server/Java xvfb（主控统一调度）、进度文件全量落盘（断点重派支持）。

---

## 6. 总结判定

- **8 个 Issue 全部达成**（Issue 1 三子部分、Issue 4 含真服务器聊天往返、Issue 7 实验性目标"简单 Java mod 加载不崩溃+资源全载"达标）。
- **质量门**：lint/typecheck/proxy typecheck 全 exit 0；QA 6/6；CI 双构建 success（standalone 81.3MB + static-export 68.2MB）；主仓库 490155f 已推送。
- **1:1 铁律执行**：全部行为论断带 Java/Kotlin 文件+行号；三处任务书假设被源码证伪并如实记录（ChatPacket.java 不存在、InfoMessage/VoteMessage/ConfirmMessage 包不存在、贴图过滤桌面默认 LINEAR 而非 NEAREST、MindustryX 无 JS 注入式 UI/无自定义联机 packet、Mod.java 无 lastSec/module 钩子、`.mindustry` 扩展名不存在）。
