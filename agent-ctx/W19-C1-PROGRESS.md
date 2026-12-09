# W19-C1 进度 — #27 剩余 Java 源码移植（gen/logic/entities/weathers/statuses）

- ID: W19-C1，任务 #27 + B4 移交 R11
- 所有权: `src/game/mindustry/gen/**`, `content/weathers.ts`, `content/statuses.ts`, `logic/{lparser,lexecutor,env-binding}.ts`, `entities/**`（除 unit.ts 只读）
- 开始: 2026-12-19（基线 ccddb7c + merge 回的 W16-18 修复）
- Java 参考: `/tmp/mindustry-ref/`（注意：logic/、maps/、io/ 包未 materialize，已从 git 历史 `git show HEAD:...` 提取到 /tmp/logic-pkg/、/tmp/maps-pkg/、/tmp/JsonIO.java；ref commit c9686eb=master 2026-07，即项目所用版本）

## 步骤日志

### 步骤 0: 环境勘察（完成）
- `/tmp/mindustry-ref` 是 blob:none 稀疏检出：mindustry/{type,content,game,graphics,input,ai,ui,world,entities} 已检出；**logic/, maps/, io/, editor/, mod/, service/ 不在工作树但 git 历史里有** → 已提取：
  - `/tmp/logic-pkg/`（33 文件：LExecutor 2418L, LParser 214L, LAssembler 156L, LStatements 2637L, LogicOp, LAccess, RadarSort, ...）
  - `/tmp/maps-pkg/`（maps/filters 18 文件 + generators + planet）
  - `/tmp/JsonIO.java`（class tag 注册逻辑 L352）
- **孤儿文件确认**（rg 全仓库）：`gen/filters-extra.ts`、`gen/generators-extra.ts`、`entities/bullets-extra.ts` 三个 "-extra" 文件全部无人 import。
- **循环 import 分析**（写 /tmp/import-graph.mjs BFS 验证）：generators.ts 的传递闭包包住了所有 game 侧候选宿主（statuses/weathers/bullets/logic 三件套/entities 全部 reachable）→ 任何"宿主静态 import filters-extra"都成环（host→filters-extra→generators→…→host），且 filters-extra 的 `class X extends GenerateFilter`（基类在 generators）在环内求值 = TDZ 崩溃。
- **解法（R11）**：把 GenerateFilter/GenerateInput（Java 本来就是独立文件 GenerateFilter.java）+ GenRand + hasSurface 抽到新叶模块 `gen/generate-filter.ts`（模块作用域零解引用 → 任何环内求值都安全），filters-extra 改从它 import 基类，generators.ts 直接静态 import filters-extra 的 8 个类（此时 filters-extra 不再反指 generators，环消失）。已证明任意求值顺序下无 TDZ。

### 步骤 1: R11 filters-extra 接线（进行中）
- Java 依据：`JsonIO.java L350-354` — class tag = `Strings.camelize(simpleName.replace("Filter",""))`；`Maps.allFilterTypes`（Maps.java L32-37）15 个注册（RandomItemFilter 不在列表 → 无短 tag，只有 FQCN 路径）；arc Json 读取时未命中 tag 走 Class.forName(FQCN)。
- 计划 registry 键：blend/distort/logic/median/oreMedian/terrain/spawnPath（+randomItem 宽容读取，注明 Java 无短 tag）+ 全 8 个 `mindustry.maps.filters.XxxFilter` FQCN 别名（readFilterObject 已剥 `io.anuke.` 前缀）。
- readFilterObject 需补 'string'（LogicFilter.code）与 'itemstacks'（RandomItemFilter.drops，JsonIO L259-272: `{item:<name>, amount:N}`，Item 读取失败回退 copper L177-190）。

### 步骤 1 完成: R11 filters-extra 接线（静态验证全过）
- 新文件 `src/game/mindustry/gen/generate-filter.ts`（~280 行）：GenerateFilter/GenerateInput/TileProvider/GenRand/randomSeedFloatBig/hasSurface 从 generators.ts 抽出（Java 本来就是独立文件 GenerateFilter.java）；新增 `FilterFieldType`（含 'string'/'itemstacks'）。模块作用域零解引用 → 任何环内求值安全。
- `generators.ts`：删除被抽出的定义；import + re-export GenerateFilter/GenerateInput（API 不变）；FILTER_REGISTRY +8 短 tag（blend/distort/logic/median/oreMedian/randomItem/spawnPath/terrain）+8 FQCN 别名；readFilterObject 新增 'string'（LogicFilter.code）与 'itemstacks'（RandomItemFilter.drops，JsonIO.java L259-272 序列化格式）+ filterItem（Item 名字查找，copper 回退，JsonIO.java L177-190）。
- `filters-extra.ts`：基类改从 './generate-filter' import（不再 import generators → class-extends 无环）；8 个 fieldSpec 改用 FilterFieldType（drops:'itemstacks'，code:'string'）；头部 WIRING 注释更新为已完成。
- 验证：`bunx tsc --noEmit -p tsconfig.check.json` 全仓库仅 1 个既有错误（inputhandler.ts，A5 的），我的文件 0 错误；eslint 3 个 gen 文件 0 错误。
- bun 冒烟（/tmp/w19c1-filter-smoke.ts）：generators+filters-extra+generate-filter 模块图在 bun 下加载成功（无 TDZ 崩溃，证明循环已消除）；readFilters 完整跑通需 Blocks.load()（bun 的求值顺序在 blocks-def.ts Consume 处有既有 TDZ——浏览器 webpack 顺序正常，与本接线无关，不动别人的文件）。地图生成浏览器验证待最后统一做一次。
