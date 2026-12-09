# W19-H1 PROGRESS — A5 最终收尾（#6建造 #8滚轮）+ emoji 验证 + A5 总报告

- ID: W19-H1（W19 波次最后收尾代理）
- 任务号: #6(建造部分) #8 + G1 emoji 修复 live 验证 + 写 W19-A5.md 总报告
- 所有权: src/game/mindustry/input/inputhandler.ts（mtime 20:43:39 = c8b9334 后无编辑，安全）
- 开始时间: 2026-12-09 23:01 UTC
- 交接链: A5 → S1 → F1 → G1 → H1（本代理）

## 环境备忘
- 系统健康内存 3GB（任务描述：验证黄金窗口）。
- G1 锁 epoch 1796852852 (21:47) 已过期（当前 23:01，>1200s）→ 静态工作完成后接管。
- G1 的 g1.sh 全套会话脚本在 tmp-w19g1/ 可复用（上次 BOOT-FAIL 是环境性）。

## 日志

- [23:01] 启动：读 SHARED-BRIEF / G1 / F2 / R3-巡检 A5 节 / A5-PROGRESS / S1 / W18-A12。
  G1 已完成：emoji 修复（launchanim.ts L716 getUnicodeStr）+ #6/#8 静态审计（无 smoking gun，需 live）。
  我的顺序：① 静态深挖 #6/#8（G1 只审了 tap 链和 scroll 焦点，我再从别的角度查）
  ② emoji 修复静态确认 ③ 浏览器 live 验证 ④ 写报告。

- [23:10] **#6 静态深挖（G1 审计之外的补充角度，全部 1:1 无 gating）**：
  - inputhandler.ts 全部 11 处 mining/mineTile 引用逐一核对：L1413（右键停挖=Java DesktopInput
    L608-610）、L1741（canShoot !mining = Java InputHandler L2269）、L3765（tryBeginMine=L2044-2051）、
    L3780-3790（tryStopMine=L2053-2068）——均为射击/采矿自身链路，无一处 gate 建造。
  - 建造全链 1:1 复核：tap 链 L1450-1528（isPlacing 分支 L1465 先于 mine 链 L1509）→ release
    flushLinePlans（L1546-1551）→ placeAt → plans 队列 → updateBuildPlans（L3490-3606，Java
    BuilderComp.updateBuilding L40-221 无 mining 检查）→ workPlan/activeSite。isPlacing()=block!==null
    （Java InputHandler.isPlacing 同）。
  - unit.ts（只读，非我域）侧：mining() = `mineTile != null && !activelyBuilding()`（MinerComp.java
    L35-37 1:1，注释明确"BUILDING HAS PRIORITY"）；updateMining 1:1；updateMovement（L1784=
    Java DesktopInput L971-1012）纯 WASD 无 mining gating。
  - **结论：port 没有任何"采矿时禁止建造"的限制——与 G1 独立审计一致。#6 需 live repro。**

- [23:15] **#8 静态深挖（补充角度）**：
  - arc Scene.java L191-199 act 清理（!visible || getScene()==null + 祖先链可见性）↔ port scene.ts
    L178-190 逐行一致；setScrollFocus（arc L700-725，FocusEvent 可取消）↔ port L538-566 一致；
    scrolled 目标 = scrollFocus ?? root（arc L420）↔ port L368 一致。
  - arc ScrollPane（d4-ref/ScrollPane.java L80-83 enter→requestScroll 无 pointer 过滤 + L157-162
    mouseMoved→requestScroll）↔ port widgets.ts ScrollPane：enter 仅 pointer===-1、**无 mouseMoved
    requestScroll**——port 焦点比 arc 更"不粘"（W18-A12 同结论），不是卡死方向。
  - 全 port setScrollFocus/requestScroll 调用点清点（11 处）：blockPane 释放（hud.ts L1885-1896 =
    Java PlacementFragment L679-686，含 W17-A13 修复注释）、minimap（hud.ts L539-549 = Minimap.java
    L112-119）、minimapfrag（hud.ts L613-626 = MinimapFragment L62-73，shown 时每帧 request，
    隐藏后 act 清理）、blockconfig ItemSelection（L299 = L96-100）、dialogs-campaign/editor/techtree
    （对话框域，dialog show/hide 保存恢复 = arc Dialog）、dialog.ts L415 hide 恢复 prevScrollFocus
    = arc Dialog.java 1:1。
  - 双 wheel 监听器复核：arc input.ts onWheel（canvas, passive:false, preventDefault, 队列→Scene）
    + inputhandler attachWheel（canvas, passive:true, 直接 zoom）。preventDefault 不阻断同元素
    其他监听器（DOM 规范），两监听器均挂 canvas 且 canvas 不被替换（W18-A12 结论 + webapp 复核）。
  - zoom gate（attachWheel L4411-4415）逐条件 vs Java DesktopInput L477-482：hasScroll/diagonal、
    chatfrag、rotatePlaced(R)、placing-rotatable/selectPlans——全 1:1。scaleCamera/clamp
    （renderer.ts L329-338）无 flag 锁死（Java L508-510 同）。
  - **结论：静态无 smoking gun（与 G1/W18-A12 一致）。#8 需 live 压力扫描。**
    注意陷阱：targetscale 在 clamp 边界时单次 wheel 不变值——live 探针须从中间 zoom 值起测并交替方向。

- [23:16] **emoji 修复静态确认 ✓**：launchanim.ts L660-703 sectorResources 类型 ResourceContent；
  L716 `getUnicodeStr(r.name)`（import icons.ts，Java UnlockableContent.java L209-211 等价）；
  注释 L89-96 记录 F2 的 TypeError 根因。待 live 验证 campaign announce。

- [23:16] 环境：dev server 200（39ms，compile 完成）；available 1553MB 够一轮会话。
  G1 锁（21:47 epoch）已 >1200s 过期且 G1 已结束 → 准备接管锁跑 live 验证。
  会话脚本基于 tmp-w19g1/g1.sh 改良（修 BOOT 等待、zoom 探针防 clamp 边界假阴性、
  worldToScreen 投影替代手写 project）。
