# W25-B3 进度 — Issue 3：?mdtx=true 后 MindustryX 设置面板缺失/无效

- 任务：P0 入口（dialogs.ts settingsDialog 加 [gold]MindustryX 分类）+ P0 补行（16 行+模块专属行）+ 孤儿模块接线（G2/G3）+ 学术功能分类（ArcOld 已移植子集）+ 持久化语义对齐 + 无头验证。
- 状态：**代码完成，验证全部通过**（tsc 0 错误 / eslint clean / 无头链路验证 46/46 PASS）。待浏览器验收（后续代理）。

## 已完成改动（8 个文件，+640/-105 行左右）
1. **settings.ts**：新增 25 个 pref（damagePopup.playerOnly/minHealth、payloadPreview、transportScan、menuFloatText、announceRtsTake、deadOverlay、invertMapClick、renderSort、arcChoiceUiIcon、hiddenItem/overdrive/mendZoneTransparency、showOtherTeamState、logicDisplayNoBorder、minimapSize、radarMode/radarSize、coreItems×4 已有）+ `MemoryCheckPref`（unitHide 上游 MemoryStore 非持久语义，重启重置）。
2. **tooltable.ts**：`sliderRow()`（上游 SettingsV2.kt L262-281 Stack(slider,title+值) 范式 + labelMap）+ `chooseRow()` + checkRow 加 name/description + `helpButton()`（Icon.info→showInfo，L106-109）+ `addTools()`（L175-180）+ settingRows 37 行（9 分类，上游 per-file 声明顺序）+ 搜索 4 字段匹配（L362-364）+ 空分类无表头（L336）+ `buildSettingsTable(target?)` + 导出 `buildMindustryXSettingsTable()`（Settings.java L15-19 范式）/`buildArcOldSettingsTable()`（ArcOld.addSettings 学术功能子集）/`mindustryXCategoryTitles()`。
3. **dialogs.ts settingsDialog 区域**：mdtxEnabled 门控 + 动态 import tooltable（保 W20-A3 动态加载契约）→ 两个分类按钮（Icon.box `[gold]MindustryX` / Icon.star 学术功能，位于 sound 之后 language 之前 = patch 0022 菜单顺序）→ visible(4)/(5)；SettingsTable.checkPref 增加 title 覆盖参数（向后兼容，供 mdt 标题）。
4. **index.ts**：registerWindow auxiliaryTools/teamsStats/controlGroup（上游 UIExtKt.init L29-65 槽位顺序）+ `UI.announce(mdt('mdtx.activated'))`（G6）。
5. **mdtx-bundle.ts**：+85 键（2 分类按钮名、4 分类标题、25 行名、4 行描述、10 label 函数键、3 窗口标题键、aux 模块 17 缺失键）。
6. **radar.ts**：radarMode（extendSpd=mode*0.2；>=6 瞬开分支）/radarSize（sizeRate=0?1:size*0.1/displayScale）滑条消费接线（ArcRadar.java L79-80）。
7. **damagepopup.ts**：playerOnly（inControl 近似：玩家自己的单位或已选单位）+ minHealth（maxHealth<minHealth 跳过）消费接线（DamagePopup.java L57-72）。
8. **auxiliary.ts**：autoFill 4 pref 导出；AutoFill 浮板键与 V2 行统一（mdtx.autoFill.*）。

## 验证
- `bunx tsc --noEmit -p tsconfig.check.json`：0 错误。
- `bun run lint`：clean。
- /tmp/w25/b3/verify-settings.ts（bun 无头，polyfill localStorage+window）：46/46 PASS（put→get→localStorage→"重启"恢复；MemoryCheckPref 不落盘重启重置；25 个新 pref 上游默认值逐项核对；modified/reset 语义）。
- 注：过程中一次 `git worktree` 试验误删 node_modules，已 `bun install` 复原（lockfile 未变）；并行代理 inputhandler.ts 的 TS 错误在其后自行修复（非本任务文件）。

## 待浏览器验收（移交后续代理）
见最终报告清单（入口双通道、37 行面板、滑条实时生效、持久化/重启、孤儿窗口、announce、?mdtx 缺省零差异）。
