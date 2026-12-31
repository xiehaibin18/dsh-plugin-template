# AGENTS.md — DSH / BSH Plugin Development Guidelines

This plugin targets DeepSeek Harness (DSH) and **BeepSeek Harness (BSH)**, where Host-side plugin code (`dist/index.js` and any Host subpaths mounted by `cordis.patch.yml`) is statically compiled into `apps/cli/lib/dsh-web-aot` via **Bun AOT** (`bun build --compile --aot --compile-in-place --aot-allow-code-from-disk`).

Keep these Bun AOT rules in mind from the very start of development so plugins never need retroactive AOT refactoring:

## 1. Host Module & SDK Boundary Rules (AOT-Safe)

- **Static ESM only for Host entries (`"type": "module"`):** Export `name`, `inject`, `Config`, and `apply(ctx, config)` as ESM. Never emit top-level CJS `module.exports` / `exports.*` writes.
- **Never bundle `@deepseek-ai/*` into `dist/index.js`:** If your Host code imports any `@deepseek-ai/*` SDK package (such as `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-error`, `@deepseek-ai/schemastery`), declare it in `peerDependencies` and mark it `--external` in `scripts/build.ts` so the Host resolves one shared singleton.
- **Never load `@deepseek-ai/*` via `createRequire(DSH_HOME)` or dynamic `require()`:** Under BSH Profile Tight-AOT, `@deepseek-ai/*` SDKs are compiled inside `dsh-web-aot` and deduplicated at bundle time via `--tsconfig-override` `paths`. A runtime `createRequire(join(process.env.DSH_HOME, 'profiles', 'package.json'))` bypasses AOT and loads a duplicate SDK copy from disk, breaking Cordis context and `instanceof` checks.
- **Avoid non-literal dynamic `import(variable)` for internal code:** Keep internal imports static so Bun AOT can statically bundle and compile them (run `bun run check` for TypeScript type checking).
- **Sibling disk assets are OK under `--compile-in-place`:** Bun's `--compile-in-place` preserves real on-disk `import.meta.url` and `import.meta.dirname`. Sibling files (`.wasm`, `.sql`, helper scripts/binaries, `package.json`) resolved relative to `import.meta.url` / `import.meta.dirname` continue to work on disk as long as those files are shipped in the package.
- **Native `.node` addons:** Only native addons built into BSH's external list (`node-pty`, `sharp`, `koffi`, `amaro`, `@deepseek-ai/node-addon-system`, `@deepseek-ai/libreoffice-kit*`) are kept external automatically. For custom native functionality, spawn a standalone helper executable via `node:child_process` or opt the plugin out of AOT (`"dsh": { "aot": false }` in `package.json`).
- **Keep top-level code side-effect free:** BSH loads AOT plugins lazily via `() => import(...)`. Put initialization inside `apply(ctx)` and register all teardown hooks via `ctx.effect(...)`.

## 2. Writing Fast AOT Code & Checking Slow Paths (`--explain`)

Bun AOT emits fast native code when types and object shapes stay monomorphic. Before shipping or after adding hot-path Host logic, run:

```sh
bun run build
bun run aot:explain          # human-readable slow-path report (--explain=text)
bun run aot:explain -- json  # machine-readable JSON summary (--explain=json)
bun run aot:explain -- guards
```

Common patterns that degrade Bun AOT and how to avoid them:

- **Untyped `JSON.parse()` / `any` leaking into hot loops:** Validate/narrow parsed JSON immediately at the boundary (Schemastery, Zod, or explicit type guards) into typed records.
- **Polymorphic / mutating object shapes:** Avoid adding/deleting keys dynamically (`delete obj.k`); initialize optional fields consistently or use discriminated unions.
- **Dynamic dictionary lookups on plain objects:** Use `Map` / `Set` instead of `obj[dynamicKey]` when keys are arbitrary runtime strings.

## 3. Verification Loop (JIT ↔ Tight AOT)

1. Run `bun run check` (toolchain, typecheck, unit tests, production build with AOT boundary checks) and `bun run aot:explain`.
2. During rapid Host iteration on BSH, switch Swift shell to **Bun JIT** and install via `link:/path/to/plugin`; client-only `client.js` edits hot-reload without restarting.
3. Before finishing, test under **Bun AOT** via Swift shell's **重建 AOT** (or `bun scripts/build-aot-web-host.ts --tight --profile-dir <profileDir>`) and verify with `DSH_AOT_TRACE=1` that the plugin loads cleanly as `[aot-plugin:static]`.
