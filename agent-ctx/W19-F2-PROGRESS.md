# W19-F2 PROGRESS — 全波次 live 视觉验证收尾（统一验证全家桶）

- ID: W19-F2（live 验证收尾代理）
- 任务: 按优先级串行验证 A9-#16 / A4-#10 / A2-#11+#29 / A5-#14+#31+#12(视F1) / B3-#32-36 / C1-#27 / A10-#9 / A7-#18 / A6-#17+A8-#19
- 所有权: 本代理原则上不改代码；小 bug 顺手修（inputhandler.ts 归 F1、ai/** 归 S2 勿动）
- 开始时间: 2026-12-09 21:04 UTC

## 环境备忘
- watchdog v3 已上线（<400MB 才杀 chrome），误杀停止；dev server :3000 健康（200）
- 20:45-20:53 仍有几次 <400MB 真临界 pkill（281/341/367/350MB）——低内存窗口仍要快
- 浏览器锁 W19-F1 持有（20:45:50 起），progress 无更新 → 21:06 后按 1200s 规则接管
- workaround（S1）: boot ~15s；MENU 出现立即操作；每轮验证后 close 释放；available>1300 再开
- S1 probe 方法：scene.touchDown/touchUp 直调可驱动 UI（真实 CDP 鼠标也有效）

## 验证日志

- [21:04] 启动：读 SHARED-BRIEF / S1-PROGRESS / R3-巡检。静态准备中。
