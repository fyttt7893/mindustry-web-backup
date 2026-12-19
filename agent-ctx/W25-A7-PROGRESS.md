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

## unitfactory.ts typecheck 修复记录（心跳 3 / 完成）

**基线**：`bunx tsc --noEmit -p tsconfig.check.json` → 35 错误，其中 unitfactory.ts 34 个（另有 inputhandler.ts 1 个既有错误，不在本任务修改范围）。
**结果**：修复后 unitfactory.ts 34 → 0；全项目仅剩 inputhandler.ts 1 个既有错误（保持不动，属于其他 Issue 专员的文件）。`bun run lint` 通过（0 报错）。

### 逐项修复（错误行号=修复前）
| 行 | 错误 | 修复 | Java 依据 |
|---|---|---|---|
| 128 | contentTypePrefix 弱类型不匹配 | 参数签名 `{constructor?: unknown}` → `unknown` + 内部 cast | ContentSelectDialog.java L69-71 addContent(UnlockableContent) |
| 134 | Pal.lightishGray 不存在 | 本地 `lightishGray = new Color().setHex('#a2a2a2')` | Pal.java L58 |
| 249/368/394/741 | Unit 无 set(x,y) | 新增 helper `setUnitPos()`（直赋 x/y 字段） | Position.set；UnitFactoryDialog L121/269/301/777 |
| 259 | Log.err 期望 2 参 | `Log.err('UnitFactoryDialog', msg)` | Log.err(Throwable) → port 双参签名 |
| 342/392/625 | button(TextureRegion\\|null) 无匹配重载 | `drawableIcon()` 包装 TextureRegionDrawable（沿用文件内已有 helper） | Java L245/301/513 new TextureRegionDrawable(...) |
| 431 | Cell.get()=Element 无 getText | `get() as Label`（导入 Label） | L328 Label label = ...get() |
| 496 | image() 无 supplier 重载 | `new Image(null,'fit') + img.update(setDrawable)`（hud.ts L2690 同款） | L384 image(() -> ...) |
| 508/545 | Mathf 未导入 | `import { Mathf } from '@/game/arc/util/math'` | — |
| 585 | Pal.heal 不存在 | 删 `.color(Pal.heal)`，bundle 键 `[acid]血量` markup 上色（1:1） | L461 i("[acid]血量") 无 color() |
| 598 | Color.teal 不存在 | 删 `.color(Color.teal)`，`[teal]装甲` markup（arcColors TEAL=#008080） | L480/L620 i("[teal]...") |
| 694-721 (6处) | Cell 无 .style() / LabelStyle 未定义 | helper `outlineLabelled()`：`(table.add(text).get() as Label).setStyle(Styles.outlineLabel)`（controlgroups.ts L287 同款） | L598-620 .style(Styles.outlineLabel) |
| 754 | 无 Mathf.num | `unit.type.flying ? 1 : 0` | Mathf.num(bool)=1/0 |
| 798 | World 无 tileAt | `world.tile(tx, ty)` | world.tileWorld 对应 port tile() |
| 874 | Label/TextField/CheckBox/Button 未定义 | 删 `void ...` 尾行；导入并实际使用 Image/Label | — |

### 附带修复（1:1 还原，同文件内）
- **mdtx-bundle.ts 补 37 个键**：W23-F 的 unitfactory.ts 引用了 `mdtx.factory.*`/`mdtx.contentSelect` 键但从未加入 STRINGS，mdt() 全部回落显示裸 key。现按 Java `UnitFactoryDialog.java` i() 字符串 + `bundle-mdtx.properties` L9（contentSelector）+ `UiTextBundleEn.kt` L154-427 官方英译补全（含 `[acid]血量` 等 markup 着色键）。
- contentSelectOnce：补 `btn.setChecked(c === current)`（Java L81 addContents setChecked）。
- 复制成功提示：`UI.showInfoFade(mdt('mdtx.factory.copied'))` → `UI.announce(mdt('mdtx.factory.copied', label.getText()), 3)`（Java L334 ui.announce(copiedSuccessfully(text), 3)）。

## 心跳 4：Feature 1 完成 — TeamSelectDialog（队伍选择器）

**Java 查证**：`/tmp/w25/a5/MindustryX/src/mindustryX/features/ui/TeamSelectDialog.java` L13-54（全文）：
- L14-16 checked/lastTeam/cons 字段；L18-35 ctor：`cont.pane` 内遍历 `Team.all`（256 支队伍），
  `team.id % 10 == 6` 时换行并加 `VarsX.bundle.teamRange(team.id)` 标签（UiTextBundle.kt L103
  "队伍：$id~${id+9}"），每支队伍一个 `Tex.whiteui` imageUp 的 clearTogglei 按钮，
  `.with(b -> b.getStyle().imageUpColor = team.color)`，点击记 lastTeam 并回调 cons；
- L37-40 pickOne(cons, selectedTeam) / L42-47 pickOne(cons)（checked = t == lastTeam，点击后 hide）；
  L49-53 select(checked, cons)。
- 接线：UIExt.java L27/L34（单例）、AdvanceToolTable.kt L84-86（"+"按钮 → `pickOne(player::team, player.team())`）。

**JS 实现**：`src/game/mods/mdtx/teamselect.ts`（新建，~110 行）
- buildDialog() L39-59（pane + 256 按钮 + teamRange 行标签 + imageUpColor 着色）；
  selectTeams()/pickOne()/pickOneTeam() L68-88 对应 Java L49-53/L42-47/L37-40。
- 端口偏差记录：Tex.whiteui→Styles.whiteui；ImageButton 构造时 COPY style（安全）；单例改模块级状态。
- bundle 补键：`mdtx.teamSelect`（队伍选择器/Team selector，UiTextBundleEn.kt L418）、
  `mdtx.teamRange`（队伍：{0}~{1} / Team: {0}~{1}）。

**接线（tooltable.ts buildAdvanceToolTable，kt L47-87）**：
- 单位 section：铜+（填满核心）/ 铜-（清空核心）/ γ×（自杀）/ Icon.waves（单位工厂-X →
  showUnitFactoryDialog，上一波 W23-F 移植的 unitfactory 首次接入 UI）；克隆按钮（Payload IO）不可移植，记录偏差。
- 队伍 section：6 支 baseTeam 切换按钮（checked + label 队伍色）+ "+" → pickOneTeam(changePlayerTeam,
  Vars.player.team)；changePlayerTeam = Java PlayerComp.team() L266-271（player.team + unit.team 同步）。
- bundle 补 22 个 `mdtx.advance.*` 键（单机作图 cheat 区全部 i() 字符串，UiTextBundleEn.kt 官方英译）。
- index.ts：initUnitFactory() 接入 activate()（此前 W23-F 移植的 draw hook 从未接线）。

**验证**：`bunx tsc --noEmit -p tsconfig.check.json` → unitfactory 0 错误，仅剩 inputhandler.ts 1 个
既有错误（非本任务范围）；`bun run lint` → 0 报错。
