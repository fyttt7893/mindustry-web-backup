# W19-B2 PROGRESS — 字体管线只读审查（#5 + #25b）

- ID: W19-B2（只读审计，不改代码）
- 所有权：只读 arc/graphics/font.ts + 全字体管线 vs Java
- 开始：2025-12-19（第 11 轮反馈 #5/#25）
- 交付：本 PROGRESS（增量）+ W19-B2.md（最终中文报告，给 A8 的修复建议）

## 环境 note
- `/home/z/mindustry-ref` 不存在于本沙箱；可用 Java 参考 = `agent-ctx/tmp/d4-ref/arc/arc-core/src/arc/graphics/{g2d/Font.java,g2d/GlyphLayout.java,g2d/PixmapPacker.java,g2d/TextureAtlas.java,Texture.java,...}`（d4-ref 镜像，部分缺失：无 util/FontParser、无 mindustry Fonts.java）。
- 另有 `agent-ctx/tmp/b3/font.diff`（疑似 W18 font 修复 diff）待读。
- 实际路径：font.ts 在 `src/game/arc/graphics/font.ts`（不是 src/game/mindustry/arc/...）。

## TODO
- [ ] 读 port font.ts 全文（2079 行）
- [ ] 读 Java Font.java + GlyphLayout.java + PixmapPacker.java 对照
- [ ] grep "4096" 验证 W18 page-overflow 修复 merge 状态
- [ ] 读 widgets.ts Label/TextField 绘制路径
- [ ] 读 element.ts（只读）
- [ ] 读 styles.ts / bundles.ts（字体加载/切换/Scl）
- [ ] 三场景路径：菜单版本号 Label / 地图名 Label / 建筑状态条文本
- [ ] 移动端差异：DPR/Scl/半像素/antialias
- [ ] 产出差异表 + 断裂点行号 + A8 修复建议

## Findings
(待填)
