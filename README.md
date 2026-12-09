# Shadow Fight 3 中文 Wiki

非官方的《Shadow Fight 3 / 暗影格斗 3》中文资料站，基于静态网站构建，部署在 GitHub Pages（`docs/` 为发布目录）。

## 主要功能

- **首页与基础页面**：首页、派系介绍、攻略、剧情索引及剧情/角色/关系页（关系图支持拖拽缩放）、自定义 404 页面。
- **装备图鉴（核心内容）**
  - 分类浏览：盔甲、武器、头盔、远程武器、套装、染料、装备皮肤。
  - 按派系（军团 / 王朝 / 先锋）与稀有度（普通 / 稀有 / 史诗 / 传奇 / 独特）筛选排序。
  - 套装详情覆盖套装加成、武器与盔甲说明、变体图片轮播（可点击圆点切换）。
  - 数据集中维护于 `docs/javascript/codex-data.js`，详情页面位于 `docs/codex/`。
- **账号系统**
  - 支持注册、登录、账户设置；配置了 Supabase 时使用 REST Auth（邮箱 + 密码），未配置时使用本地后备登录。
  - 角色由 Supabase `app_metadata.role` 判定，仅管理员可见管理员入口。
- **主题与界面**：明暗主题切换并保存至 localStorage；头像菜单（账户设置 / 管理员审核 / 退出登录）；Logo 点击回首页。
- **社区功能**
  - 创意广场：论坛式发帖、图片上传、1000 字限制、登录后发帖、管理员审核。
  - 帖子详情页评论（需登录）；留言板；投票系统。
- **后端（可选）**：基于 Supabase 的 REST 数据存储；建表、RLS 与管理员配置说明见 `SUPABASE_AUTH_SETUP.md`、`CREATIVE_PLAZA_SETUP.md`。

## 目录结构

- `docs/`：网站发布目录（HTML / CSS / JavaScript / 图片）。
- `docs/javascript/codex-data.js`：图鉴数据。
- `docs/codex/`：套装及装备详情页面。
- `data/`、`server.js`、`db.js` 等：旧版后端文件，不在发布目录中。

## 本地预览

用任意静态服务器托管 `docs/` 目录即可，例如：

```bash
npx serve docs
```

部署时推送到 GitHub 后，Pages 会自动发布 `docs/` 内容；若页面未更新，请强制刷新（硬刷新）清除缓存。
