# 康复伙伴 · Rehab Companion

多端互通的人体康复评估与训练 PWA。手机、桌面、平板共用一份代码，可安装到主屏、离线可用，零成本托管到 GitHub Pages。

这是对标 codex「Body Rehab Agent」的重新设计版本：保留经过验证的康复评估领域逻辑，重做为面向真实用户、可发布可盈利的产品形态。

## 技术选型

| 取舍 | 选择 | 理由 |
| --- | --- | --- |
| 框架 | Preact + TypeScript | 比 React 小一个数量级，整包 gzip 后约 18KB |
| 构建 | Vite 6 | 快、产物小、PWA 插件成熟 |
| 形态 | PWA（可安装网页 App） | 一份代码跨所有设备，离线可用，免应用商店审核 |
| 存储 | IndexedDB（本地优先） | 零后端成本，数据层抽象预留云同步接口 |
| 托管 | GitHub Pages | 完全免费，推送即部署 |
| 测试 | Vitest | 与 Vite 同源，30 个单元测试锁定核心逻辑 |

构建产物体积：JS 42.78 KB（gzip **15.26 KB**）+ CSS 7.64 KB（gzip 2.25 KB）。

## 运行

```bash
pnpm install
pnpm dev        # 本地开发 http://localhost:5173
pnpm test       # 运行测试
pnpm typecheck  # 类型检查
pnpm build      # 构建到 dist/
pnpm gen:icons  # 重新生成 PWA 图标（零依赖 PNG 生成器）
```

## 架构

分层清晰，依赖单向（UI → 存储 → 领域），领域层不依赖任何框架或浏览器 API，因此可在 Node 下直接测试。

```text
src/
  domain/              领域核心（纯函数，无框架依赖）
    types.ts           全部类型定义与中文标签
    materials.ts       康复素材库（15 个动作，5 个部位）
    engine.ts          评估引擎：分类严重度/缺陷、选素材、生成方案
    follow-up.ts       随访状态与下一步操作计算
  storage/             数据持久层
    types.ts           CaseStore 接口 + CloudAdapter 预留接口
    kv.ts              KV 后端：IndexedDB 实现 + 内存实现（测试用）
    local-store.ts     本地病例存储，带 id 分配与导入合并
  app/
    store.ts           Preact hook 形式的全局数据视图
    App.tsx            根组件 + tab 导航 + 视图路由
  pages/
    AssessPage.tsx     评估向导（主诉 → 测试 → 生成）
    ResultPage.tsx     方案结果 + 复评记录
    HistoryPage.tsx    历史病例 + 随访概览
    MaterialsPage.tsx  素材库浏览
  styles.css           移动优先的全局样式
  main.tsx             入口
```

### 评估逻辑

核心规则（沿用并强类型化 codex 版本）：

- 用户填写主诉 + 该部位的 4 项结构化测试（完成质量 0-3、疼痛 0-10），不自动补测
- 引擎计算稳定度、活动度均分，取较弱者为首要训练目标
- 严重度由最高疼痛与最低分数决定（low / moderate / high）
- 出现红旗风险、疼痛 ≥ 8 或重度评级 → 建议转线下就医，不给训练方案
- 否则按「严格审核优先、置信度排序」选 3 个匹配素材，附安全边界与随访计划

### 数据与云同步路线

首版数据存本地 IndexedDB，但数据层从一开始就为云同步做好准备：

- 每条病例带 `rev`（版本号）与 `updatedAt`，`importAll` 已实现 last-write-wins 合并
- `storage/types.ts` 定义了 `CloudAdapter` 接口（`pull` / `push`）

后续接入云同步只需实现 `CloudAdapter`（推荐 Supabase 免费额度：内置账号体系 + Postgres + 行级安全），UI 层无需改动即可实现真正的多端互通。

## 部署

推送到 `main` 分支即自动触发 [GitHub Actions](.github/workflows/deploy.yml)：跑测试 → 构建 → 发布到 GitHub Pages。

首次使用需在仓库 Settings → Pages 里把 Source 设为「GitHub Actions」。

项目站点部署在 `https://<用户名>.github.io/<仓库名>/` 子路径下，workflow 已自动设置 `BASE_PATH`。若使用自定义域名，把 `BASE_PATH` 改为 `/` 即可。

## 免责声明

本工具提供基于通用康复知识的训练建议，不构成医疗诊断。急性损伤或症状持续加重时请及时线下就医。
