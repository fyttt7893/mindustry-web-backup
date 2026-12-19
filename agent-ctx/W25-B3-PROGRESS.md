# W25-B3 进度 — Issue 3：?mdtx=true 后 MindustryX 设置面板缺失/无效

- 任务：P0 入口（dialogs.ts settingsDialog 加 [gold]MindustryX 分类）+ P0 补行（16 行+模块专属行）+ 孤儿模块接线（G2/G3）+ 学术功能分类（ArcOld 已移植子集）+ 持久化语义对齐 + 无头验证。
- 状态：**进行中** — 已完成规格研读（A5 SPEC 全文 + 上游源码 Settings.java/SettingsV2.kt/ArcRadar.java/DamagePopup.java/RenderExt.java/UIExtKt.kt/AuxiliaryTools.java/patch 0022 + bundle-mdtx.properties），JS 现状盘点（tooltable/index/settings/mdtx-bundle/overlayui/renderext/radar/damagepopup/minimapext/coreitems/auxiliary/controlgroups/teamsstats/dialogs.ts settingsDialog 区）。

## 实施计划
1. settings.ts：新增 16+ 行所需 pref（damagePopup.playerOnly/minHealth、payloadPreview、announceRtsTake、deadOverlay、menuFloatText、invertMapClick、transportScan、arcChoiceUiIcon、hiddenItem/overdrive/mendZoneTransparency、showOtherTeamState、logicDisplayNoBorder、minimapSize、renderSort、radarMode/radarSize）+ MemoryCheckPref（unitHide 上游 MemoryStore 非持久语义）。
2. tooltable.ts：sliderRow（Stack(slider,title+值) 上游 L262-281 范式）+ checkRow 加 description/info 按钮 + 搜索 4 字段匹配 + settingRows 补行 + buildSettingsTable(target?) + 导出 buildMindustryXSettingsTable（Settings.java L13-19 范式）+ buildArcOldSettingsTable（ArcOld.addSettings 学术功能子集）。
3. dialogs.ts settingsDialog：mdtxEnabled 门控 + 动态 import tooltable（保持 mdtx 动态加载契约）→ 两个分类按钮（Icon.box/Icon.star，位于 sound 之后 language 之前，对齐 patch 0022 菜单顺序）→ visible(4)/(5)。
4. index.ts：registerWindow auxiliaryTools/teamsStats/controlGroup（上游 UIExtKt.init L29-65 顺序）+ UI.announce(mdt('mdtx.activated'))。
5. mdtx-bundle.ts：分类标题/行名/描述/label 函数键 + 窗口标题键（G3）+ aux 模块缺失键。
6. radar.ts：接 radarMode（extendSpd = mode*0.2；>=6 瞬开）与 radarSize（sizeRate）滑条。
7. damagepopup.ts：接 playerOnly（inControl 语义）与 minHealth（maxHealth < minHealth 跳过）。
8. 无头验证 /tmp/w25/b3/：settings 读写持久化链模拟 + lint + typecheck。

## 日志
- [t0] 规格研读完成，开始编码。
