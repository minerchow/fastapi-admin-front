# fastapi-admin-front — FastAPI 后台管理前端

配套后端：FastAPI（默认 8000 端口，接口前缀 `/api`）。给 AI agent 看的，只写约定，不写能从代码读出的东西。

## 技术栈

Rsbuild(Rspack) · React 18 · TS 5.7(strict) · AntD 5 + Sass · MobX 6 · react-router-dom 6.28（全 `React.lazy`） · axios 封装 `src/utils/http.ts` · React Compiler(babel)。
包管理：pnpm/npm lock 并存；本机 Windows + Git Bash。

## 常用命令

```bash
npm run dev          # /api 代理到 127.0.0.1:8000
npm run check        # type-check + lint + build:test，提交前必跑
```

## 目录

```
src/
├── api/        # 接口层，按模块组织，只调 utils/http 的 get/post/put
├── store/      # MobX：RootStore 聚合子 store，单例导出；App.tsx 用 Provider 注入
├── pages/      # 页面；pages/Index.tsx 为 Layout（Sider 菜单 + Content）
├── types/      # base.ts：ApiResponse/分页等通用响应结构
├── config/     # common.ts(baseUrl)、routePaths.ts、permissionGroup.ts
└── utils/      # http.ts(axios 封装)、auth.ts(token/cookie)、cookie.ts
```

## 硬性约定（读代码推不出来，必须遵守）

1. **响应体即后端 JSON**：拦截器直接返回 `response.data`，API 层拿到的是 `{code, msg, data}`。
2. **Token**：access/refresh 存 cookie（`utils/auth.ts`）。请求前 accessToken 距过期 <5min 自动刷新，并发共享同一次刷新（`refreshPromise` 单飞）；401 用 refreshToken 重试一次，仍失败 `logout()` 跳 `/login`。
3. **免登录接口**：api 层传 `config: { noToken: true }`。
4. **新增接口**：`src/api/` 按模块加函数，入参/返回类型放 `src/types/`，不要直接 import axios。
5. **环境区分**：靠 `process.env.CROSS_ENV`（rsbuild `source.define` 注入），**不要引入 .env 方案**。
6. **路径别名**：`@` → `src/`，新代码统一 `@/xxx` 导入。
7. **登录用户信息**持久化在 sessionStorage，token 在 cookie。

## 路由与权限

- 路由集中在 `src/routes.tsx`，均需 `lazy()`。
- 左侧菜单后端驱动：`store/menu.ts` 拉 `GET /api/menus/nav`（已按用户权限裁剪的树）。
- 页面准入是**路径精确匹配白名单**，不做前缀匹配——nav 是裁剪过的树，「子节点被裁光的父节点」看起来像叶子，前缀匹配会放大权限。不在白名单渲染 `NoPermission`。
- 新增受控页面两步：`routes.tsx` 加路由 + 菜单管理页(`/home/system/menu`)加一行。路径下拉候选由 `config/routePaths.ts` 遍历 `routes.tsx` 导出算出，是**唯一真源**，不要再建常量表。

## 注意事项

- `config/common.ts` 与 `api/kpi-report.ts` 有占位 URL（`xxx`），属未完成配置，改动前先和用户确认。
- 登录相关接口：`/api/users/login|register|refresh|info`。
