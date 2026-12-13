# W22-CI 进度：CI run 49124682449 双构建验证

## 最终结论
- **conclusion: success**（status: completed）
- Repo: fyttt7893/mindustry-web，commit `490155f`（490155fd90a3070dc0cac362cd10fd7efabdb914）
- Run title: "W22: xvfb pixel-baseline infra + CI dual-build + mobile UX (prompt/fi…"
- Run number: #15

## 耗时
- run_started_at: 2026-12-13T14:58:10Z
- completed:      2026-12-13T15:00:20Z
- **总耗时：2 分 10 秒（130s）**；轮询于第 1 次 poll（约 60s 后）捕获 completed

## Artifact 清单（均未过期 expired=false）
| 名称 | 大小 |
|---|---|
| standalone-build | 85,217,716 bytes（~81.3 MB） |
| static-export | 71,481,290 bytes（~68.2 MB） |

## Job steps 全览（全部 success，无失败 step）
1. Set up job / Checkout / Setup Node / Setup Bun / Install dependencies — success
2. Prisma generate (client types) — success
3. Typecheck (tsc strict) — success
4. Lint (eslint) — success
5. Build (standalone + static assets) — success
6. Verify standalone output — success
7. Upload standalone build artifact — success
8. Build (static export / out) — success
9. Verify static export output — success
10. Upload static export artifact — success
11. Post 步骤 + Complete job — success

## 失败步骤 / 错误摘要
无（conclusion=success，全部 step 通过，无需拉取错误日志）

## 验收证据
- `GET /actions/runs/49124682449` → status=completed, conclusion=success
- `GET /actions/runs/49124682449/artifacts` → 2 个 artifact（standalone-build 85,217,716 B + static-export 71,481,290 B），与 W22 CI 设计的双构建（standalone + BUILD_MODE=export static）一致
- `GET /actions/runs/49124682449/jobs` → 单 job "typecheck / lint / build"，18 个 step 全 success

## 待办 / 后续
- [x] W22-CI 任务完成：双构建 CI 全绿，双 artifact 已上传
- 后续（非本任务）：如需本地核验可在主控调度下下载 artifact 对比 out/ 内容
