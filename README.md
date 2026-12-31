# DSH 插件模板

这个模板将一个设置页挂到 DeepSeek Harness（DSH）的设置菜单。示例允许修改显示名称、切换状态提示，再把设置保存到当前宿主进程。重启后会恢复初始值。

## 开始开发

在 GitHub 点击 **Use this template → Create a new repository** 创建自己的仓库。克隆并进入新仓库，再执行后面的工具链安装步骤。

```sh
git clone https://github.com/YOUR_ACCOUNT/YOUR_REPO.git
cd YOUR_REPO
```

新仓库的初始包名是 `dsh-example-settings`。如果要在同一个 DSH profile 安装多份，请按下文为每一份设置不同的包名。

使用 Node.js `^24.22.3 || >=26.13.1` 与 DSH `>=0.2.3-alpha.3`（React 19 共享客户端）。构建要求 Bun `>=1.4.4-canary.1`，基线分发版本为 `bun@1.4.3-canary.20261021.1`。以下命令将基线版本装到单独的工具链目录：

```sh
npm install --prefix "$HOME/.local/share/dsh-plugin-toolchain" --no-save --no-audit --no-fund bun@1.4.3-canary.20261021.1
export PATH="$HOME/.local/share/dsh-plugin-toolchain/node_modules/.bin:$PATH"
bun run toolchain:check
bun install --frozen-lockfile
bun run dev
```

打开终端给出的本机预览地址。预览里的中文、英文、浅色和深色切换都使用同一个设置页组件。预览服务从合成的示例数据开始，保存写入预览进程的内存。修改组件或样式会触发 Bun 浏览器 HMR。下面的命令让预览自动选择空闲端口：

```sh
PREVIEW_PORT=0 bun run dev
```

## 检查、打包与安装

```sh
bun run check
bun run aot:explain
bun run pack
dsh plugin --profile YOUR_PROFILE add ./artifacts/dsh-example-settings-0.2.0.tgz --offline --ignore-scripts
```

### Bun AOT 兼容性与慢路径检测

BeepSeek Harness（BSH）支持将已安装的 Host 插件连同共享 SDK 一并编译进 Profile Tight-AOT 二进制（`--compile --aot --compile-in-place --aot-allow-code-from-disk`）。

- `bun run build` 会自动拦截破坏 AOT 的模式（误把 `node_modules/@deepseek-ai/*` 打包进服务端产物、使用 `createRequire(DSH_HOME)` 动态加载 SDK、引用原生 `.node` addon 或在 ESM 入口中写 CJS `module.exports`）。
- `bun run aot:explain`（支持传入 `text`、`json`、`guards`、`allocations` 等参数）会调用 `bun build --compile --aot --explain=<format>` 检查会被编译到慢路径的代码（例如未收敛类型的 `JSON.parse` 结果、`any` 参数或多态属性访问）。
- 完整开发与调试约定（包括 JIT ↔ AOT 切换流和 `dsh.aot: false` 豁免）见本仓库 [AGENTS.md](AGENTS.md)。

将 `YOUR_PROFILE` 换成用于验收的 profile，然后在该 profile 的 DSH Web 设置中打开「示例设置」。改名、切换状态并保存，再次打开设置页即可核对当前值。安装包包含 Node ESM 宿主入口和由 DSH 模块加载器运行的浏览器脚本。浏览器脚本使用宿主共享的 React 19 和 React DOM。

## 修改这个示例

| 路径 | 职责 |
| --- | --- |
| `src/server/index.ts` | 在宿主 Connection 上注册受认证保护的设置路由，插件卸载时释放路由与 Effect 运行时 |
| `src/server/settings-handler.ts` | 基于 Effect 4（`Context.Service`、`Data.TaggedError`、`ManagedRuntime`）的设置服务与路由处理，供真实宿主和预览复用 |
| `src/client/index.tsx` | 注册 DSH 设置页和中英文文案 |
| `src/client/SettingsPanel.tsx` | 共用的设置组件，包含输入、开关和保存操作 |
| `src/client/controls.tsx`、`src/client/styles.css` | 基于 `@ui-sdk/react`（`ui-sdk.dev`）的本地控件封装，以及作用域内的 DSH 主题样式 |
| `src/shared/settings.ts` | 插件身份、接口路径和数据校验 |
| `preview/` | 本地 HTTP 服务、合成数据和预览外壳 |
| `scripts/build.ts` | 构建生成 `dist/`、DSH 安装清单和 patch，并检查生产依赖边界 |

先在 `package.json` 修改 `name` 与 `version`。宿主入口名、设置页 ID、接口路径、安装 patch 和 tarball 名称从这个包名生成。更新 `assets/locale/` 和 `src/client/messages.ts` 里的名称和说明，再刷新锁文件。

```sh
bun install
bun run check
bun run pack
```

## 来源与许可

模板采用 MIT 许可，构建和预览工具来自 [dsh-plugin-dev](https://github.com/xiehaibin18/dsh-plugin-dev)。设置页、Effect 服务端架构与主题接入参考 [Decision Review](https://github.com/xiehaibin18/dsh-decision-review) 与 [Tool Explorer](https://github.com/6pofx/dsh-tool-explorer)。浏览器控件使用 [ui-sdk.dev](https://ui-sdk.dev/)（`@ui-sdk/react`），服务端使用 [Effect](https://effect.website/)（`effect`）；第三方许可见 `LICENSES.client` 与 `LICENSES.server`。
