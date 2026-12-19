# W25-A7 — Issue 4 持续移植推进（MindustryX → JS）

## 任务
1. 修复 `src/game/mods/mdtx/unitfactory.ts` 34 个 typecheck 既有错误
2. 从未移植清单挑 2-3 个高价值、非设置类、不依赖联网的 feature 移植
3. lint 通过

## 环境确认（心跳 1 / 启动）
- [x] W23-F-COVERAGE.md 已读：17/39 完整（44%），20 个未移植 feature
- [x] MindustryX Java 源码位置：`/tmp/w25/a5/MindustryX`（存在，46 个源文件）
- [x] JS 工作区：`/home/z/my-project/src/game/mods/mdtx/`（19 个 TS 模块 + index）
- [x] unitfactory.ts typecheck 修复（进行中 → 已完成，见下）
- [x] typecheck 基线：35 错误（unitfactory.ts 34 + inputhandler.ts 1 既有，后者不在本任务修改范围）
- [x] 修复策略确认：Mathf 从 @/game/arc/util/math 导入；Unit.set→直接赋 x/y（helper setUnitPos）；
      Pal.lightishGray/heal 与 Color.teal 不存在→Java 端走 i() 字符串 markup（[acid]/[teal] 等），
      bundle 需补 mdtx.factory.* 键（W23-F 移植时漏了 bundle 字符串，mdt() 全部回落到裸 key）；
      Cell.style→controlgroups.ts 同款 (cell.get() as Label).setStyle() 模式；
      image supplier→hud.ts L2690 同款 Image+update(setDrawable) 模式；
      Log.err 双参签名；world.tileAt→world.tile；TextureRegion|null button 图标→drawableIcon() 包装。
- [ ] feature 移植（待选：TeamSelectDialog / ContentSelectDialog / ArcUnits / ConstructSelect / PayloadDropHint / ArcBuilds / LogicExt 等，非设置类、不依赖联网）

## 心跳 2：unitfactory.ts 修复完成（34→0）
- 详见下文「unitfactory.ts typecheck 修复记录」

## 未移植 20 清单（来自 W23-F 矩阵）
1. ArcBuilds.java (~180) 建造增强
2. ArcOld.java (~90) Arc 旧特性
3. ArcWaveSpawner.java (~120) 波次生成器增强
4. InternalMods.java (~60) 内置模组管理
5. LogicExt.java (~100) 逻辑扩展
6. PicToMindustry.java (~80) 图片转地图（依赖文件读取，可能不适合）
7. ReplayController.java (~150) 回放
8. draw/ArcUnits.java (~120) 单位绘制增强
9. draw/ConstructSelect.java (~90) 建造选择绘制
10. draw/PayloadDropHint.java (~60) 载荷投放提示
11. ui/ArcMessageDialog.java (~80) 消息弹窗
12. ui/CommitsTable.java (~50) 提交版本表（仅桌面）
13. ui/ContentSelectDialog.java (~140) 内容选择器
14. ui/LogicSupport.java (~130) 逻辑支持
15. ui/ModsRecommendDialog.java (~100) mod 推荐（依赖联网，排除）
16. ui/ReplayManagerDialog.java (~140) 回放管理
17. ui/TeamSelectDialog.java (~120) 队伍选择
18. ui/toolTable/AdvanceBuildTool.java (~160) 高级建造工具
19. ui/toolTable/ai/ArcMinerAI.java (~180) 矿工 AI
20. （另：MarkerType.java ⚠️ 部分、MenuFloatLabel ⚠️ 部分、Card ⚠️ 部分、events 桥 ⚠️ 部分）
