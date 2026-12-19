# 项目优化点记录

> 2026-12-18 全量审查产出，仅记录问题，未改动任何代码。按优先级排列。

## 一、依赖与构建配置（package.json / rsbuild.config.js）

### P1 antd 装在 devDependencies【已完成 2026-12-19：已移到 dependencies，lockfile 已同步】
- **位置**：`package.json` L37
- **问题**：antd 是运行时依赖（UI 组件库），却在 `devDependencies` 里。语义错误；若某天改用严格安装（`npm install --production` 或 CI 只装 prod 依赖），构建会直接失败。
- **建议**：移到 `dependencies`。

### P1 @types/react 用了 19.x，实际 react 是 18.3【已完成 2026-12-19：已降到 ^18.3，type-check 通过】
- **位置**：`package.json` L33-34
- **问题**：`@types/react: ^19.0.0` / `@types/react-dom: ^19.0.0` 与 `react: 18.3.1` 主版本不匹配，类型与运行时行为可能不一致（尤其 React 19 类型移除/变更的部分）。
- **建议**：降为 `@types/react@^18` / `@types/react-dom@^18`。

### P2 无用/可疑依赖
- `html-webpack-plugin`（L45）：rsbuild 用的是 `rspack.HtmlRspackPlugin`（rsbuild.config.js L48），webpack 版插件没用上，可删。
- `chalk`（L50）：源码中未见引用，疑似残留，确认后可删。
- `peerDependencies` 是空对象（L52-54），没有意义，可删。
- `@rspack/core` 直接依赖：`rspack` 只在 rsbuild.config.js 里用到，属于构建脚本依赖，问题不大但可确认是否 `@rsbuild/core` 已自带。

### P2 脚本冗余
- **位置**：`package.json` L8、L16
- `build:uat` 与 `build:test` 完全相同（都是 `CROSS_ENV=test`），若 uat 环境与 test 环境的 `baseUrl()` 也一样，属重复脚本；若要区分，需要同时改 `config/common.ts` 的环境分支。
- `test` 只是 `check` 的别名，容易让人误以为有测试体系；项目实际没有单测，建议改名或删除。

### P2 rsbuild.config.js 遗留物
- **位置**：`rsbuild.config.js` L1、L9、L49
- 顶层 `console.log(process.env.CROSS_ENV)` 每次构建都打印，建议删。
- HTML title 还是占位的 `"My HTML Template"`。
- L1 `/* eslint-disable */` 全文件禁lint——配置文件本身若被 lint 覆盖，建议精确到行。

## 二、代码层问题（src/）

### P1 baseUrl 生产环境返回占位符 `"xxx"`
- **位置**：`src/config/common.ts` L7
- **问题**：`CROSS_ENV=production` 时返回 `"xxx"`，生产构建下所有请求会打到不存在的地址。`src/api/kpi-report.ts` L11 的 url 前缀也是 `"xxxx/..."`。
- **建议**：确认真实网关地址后替换；在确认前，这段是「故意占位」，勿当 bug 误修（AGENTS.md 已标注）。

### P2 baseUrl 里的 console.log 会进生产包
- **位置**：`src/config/common.ts` L2
- **问题**：`console.log("CROSS_ENV:", ...)` 只被 `performance.removeConsole` 在 production 移除，dev/test 环境每次调用都打印。属调试残留，建议删除。

### P2 请求拦截器错误分支吞掉错误【已完成 2026-12-19：已补 `Promise.reject(error)`，type-check 通过】
- **位置**：`src/utils/http.ts` L106-109
- **问题**：请求拦截器的 `onRejected` 只 `console.error` 后返回 `undefined`，没有 `Promise.reject(error)`。axios 拿到 undefined 会以异常方式失败，但错误对象被截断，上层 catch 到的不是原始错误，排查困难。
- **建议**：改为 `return Promise.reject(error);`。

### P2 token 存 cookie 未设 Domain/Secure 属性
- **位置**：`src/utils/cookie.ts` + `src/utils/auth.ts`
- **问题**：access/refresh token 放在 JS 可读的普通 cookie（非 httpOnly），XSS 可直接窃取。当前内网后台可接受，但值得记录为已知风险；若域名可配置，至少加 `Secure`/`SameSite=Strict`。
- **补充说明**：`setCookie` 已带 `SameSite=Lax`（cookie.ts L2），真正缺的是 `Domain` 和 HTTPS 下的 `Secure`。
- **改动方案（待手动实施）**：需求是跨二级域名共享登录态（如 a.baidu.com / b.baidu.com），SameSite 与此不冲突——SameSite 区分的是站点（eTLD+1），子域间属同站，`Lax` 不影响共享。具体：
  1. `setCookie` 的 cookie 字符串追加 `; Domain=<主域>`（如 `baidu.com`），使各子域均可读写；线上 HTTPS 再追加 `; Secure`。dev 环境（localhost）不要带 Domain，否则写不进去——按 `CROSS_ENV` 或 `location.hostname` 判断。
  2. `removeCookie` 必须带**与写入时完全相同的 Domain/Path**，否则 logout 删不掉真 cookie；可同时删「带 Domain」和「不带 Domain」两个变体，兼容旧残留。
  3. `auth.ts` 无需改动，Domain 在 `cookie.ts` 一处收口。
  4. 前提：两个子域须由同一后端签发 JWT（同一套用户体系）；若是独立系统则是 SSO 问题，需统一认证中心，非本方案覆盖。

### P3 Index.tsx 的 NoPermission 静态导入【已完成 2026-12-19：已改为 lazy()，type-check 通过】
- **位置**：`src/pages/Index.tsx` L6
- **问题**：`routes.tsx` 里 `NoPermission` 走了 `lazy()`，但 `Index.tsx` 又静态 import 了一份，导致该组件被同步打进主包，与「全页面懒加载」的约定不一致。影响很小（组件本身小），二选一统一即可。

### P3 菜单高亮不展开父级【已完成 2026-12-19：已加 defaultOpenKeys 按菜单树展开父级，type-check 通过】
- **位置**：`src/pages/Index.tsx` L92
- **问题**：`selectedKeys={[pathname]}` 只设选中项，`defaultOpenKeys`/`openKeys` 未处理，深层路由（如 `/home/user/list`）刷新后父级菜单收起，选中项不可见。
- **建议**：根据 pathname 计算父路径放入 `defaultOpenKeys`（受控则配合 `onOpenChange`）。

### P3 演示页面残留
- **位置**：`src/pages/count.tsx`、`src/components/count/`、`src/store/count.ts`、路由 `/count`
- **问题**：mobx 计数器 demo 仍在路由表中，随全站发布。若已无演示需要，可整体移除（注意 store/index.ts 的聚合引用）。

## 三、机制性观察（记录，不一定需要改）

1. **刷新单飞实现正确**：`refreshPromise` 共享并发刷新（http.ts L47-85），finally 复位，401 重试带 `__isRetry` 防死循环——这块设计没问题。
2. **isAccessTokenExpiring 的回退分支**（auth.ts L73-75）：JWT 解析失败时「cookie 还在即视为有效」，意味着畸形 token 永不主动刷新，只能等 401 兜底。可接受，但要知道有这条路径。
3. **错误码区间耦合后端**：`errorCodes.ts` 注释已声明 2xxxx 段约定，后端新增错误码需双向同步，建议在两端 AGENTS/README 都保留这条。
4. **Index 布局每次挂载都重新拉 nav**（Index.tsx L41-44）：权限视图不缓存是有意为之（注释已说明），但意味着每次从 `/login` 回来、甚至 StrictMode 双挂载都会多发一次请求，量大时可考虑按「用户未变」做会话内缓存。

## 四、建议的处理顺序

1. 先确认两处占位 URL（`common.ts` / `kpi-report.ts`）的真实地址——这是生产可用性阻塞项。
2. package.json 修正 antd 位置与 @types 版本（一次 `npm install` 搞定）。
3. 清理调试残留（console.log、无用依赖、HTML title）。
4. 其余 P2/P3 项按需安排。
