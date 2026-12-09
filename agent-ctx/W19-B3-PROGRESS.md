# W19-B3 PROGRESS

- ID: W19-B3
- 任务: #4 #32 #33 #34 #35 #36 #5(移动端布局/事件层部分)
- 所有权: src/game/mindustry/input/{mobileinput,gesturedetector}.ts, src/game/mindustry/ui/{mobileui,styles}.ts, src/game/arc/input/input.ts, src/game/platform/webapp.ts
- 开始: 2025-xx-xx（见 git log）
- 说明: 简报中所有权路径有误——实际位置为 src/game/arc/input/input.ts（无 mindustry/ 前缀）、src/game/platform/webapp.ts；gesturedetector.ts 在 mindustry/input/ 而非 arc/input/。以实际存在的文件为准。

## 步骤

1. [开始] 读 W19-SHARED-BRIEF.md + W19-B2.md ✅
2. 定位所有权文件实际路径 ✅（见上）
3. 静态全读 6 个所有权文件 + hud.ts(只读)/blockinv.ts(无主) + W18-A1 progress ✅
   - 关键发现: 用户反馈针对的部署 = git ccddb7c（无 mobileui/mobileinput/gesturedetector/blockinv——git ls-tree 证实），#32-36 全部是该缺失状态的必然表现；§0.5 merge 后当前树已含 W17/W18 修复（R9-35 live-read、R9-36 y 翻转、animScale 家族 b15f4d7"mobile input guards"）。
   - **#36 轴向考证（决定性）**: arc 输入坐标是 Y-UP —— AndroidInput.java L362/383/422/445 `event.y = getHeight() - y - 1`、SdlInput.java L51 `y = getHeight() - input[3]`（全量 arc 后端树在 agent-ctx/tmp/d4-ref/arc，简报所写 /tmp/mindustry-ref 无 arc/）。故 Java pan selecting 支 `shiftDeltaY += deltaY`(y-up) ≡ 移植 `-= deltaY`(y-down CSS)——当前树 mobileinput.ts L927-928/L949-950 的翻转正确。
   - mobileui.ts vs Java HudFragment L360-449 / MobileInput L192-268/L279-344 逐行=1:1；mobileinput.ts pan/zoom/tap/removePlan/cancelPressed=1:1。
   - #33 分类区（PlacementFragment 网格，hud.ts=A4 文件）当前树已含 W17-A2 "torn strip" 修复 + Scl.sclx(3) spacer 阈值，1:1 Java L695-741。
4. [修复] webapp.ts +webglcontextlost（B2 §5.6 F6 移交给 B3）✅ —— notice+1.5s reload（GL 包装缓存 program/texture ID，原地恢复不可能；无 Java 等价物，arc 原生后端直接崩）
5. 待办: 浏览器锁（W19-A7 持有中，观察）→ 移动视口逐项验证 #4/#32/#33/#34/#35/#36 → 最终报告
