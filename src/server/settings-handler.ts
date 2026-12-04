import { Cause, Context, Data, Effect, Exit, Layer, ManagedRuntime } from 'effect'
import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../shared/settings.js'

const NO_STORE = { 'cache-control': 'no-store' }

export class MethodNotAllowedError extends Data.TaggedError('MethodNotAllowedError')<{
  readonly method: string
}> {}

export class InvalidSettingsError extends Data.TaggedError('InvalidSettingsError')<{
  readonly detail: string
}> {}

export class SettingsStore extends Context.Service<
  SettingsStore,
  {
    readonly get: Effect.Effect<Settings>
    readonly save: (raw: unknown) => Effect.Effect<Settings, InvalidSettingsError>
  }
>()('dsh-example-settings/SettingsStore') {
  static layer(initial: Settings = DEFAULT_SETTINGS) {
    return Layer.sync(SettingsStore, () => {
      let current: Settings = { ...initial }
      return SettingsStore.of({
        get: Effect.sync(() => current),
        save: Effect.fnUntraced(function* (raw: unknown) {
          const next = parseSettings(raw)
          if (!next) return yield* new InvalidSettingsError({ detail: 'Invalid settings' })
          current = next
          return current
        }),
      })
    })
  }
}

type SettingsRouteError = MethodNotAllowedError | InvalidSettingsError

export const handleSettingsEffect = Effect.fnUntraced(function* (
  request: Request,
): Effect.fn.Return<Response, SettingsRouteError, SettingsStore> {
  const store = yield* SettingsStore
  if (request.method === 'GET') {
    return Response.json(yield* store.get, { headers: NO_STORE })
  }
  if (request.method !== 'POST') {
    return yield* new MethodNotAllowedError({ method: request.method })
  }
  const body = yield* Effect.tryPromise({
    try: () => request.json() as Promise<unknown>,
    catch: () => new InvalidSettingsError({ detail: 'Invalid settings' }),
  })
  const saved = yield* store.save(body)
  return Response.json(saved, { headers: NO_STORE })
})

function errorToResponse(error: SettingsRouteError): Response {
  switch (error._tag) {
    case 'MethodNotAllowedError':
      return new Response(null, { status: 405, headers: { ...NO_STORE, allow: 'GET, POST' } })
    case 'InvalidSettingsError':
      return Response.json({ error: error.detail }, { status: 400, headers: NO_STORE })
  }
}

export interface SettingsRuntime {
  readonly fetch: (request: Request) => Promise<Response>
  readonly dispose: () => Promise<void>
}

export function createSettingsRuntime(initial: Settings = DEFAULT_SETTINGS): SettingsRuntime {
  const runtime = ManagedRuntime.make(SettingsStore.layer(initial))
  return {
    async fetch(request: Request): Promise<Response> {
      const exit = await runtime.runPromiseExit(
        handleSettingsEffect(request).pipe(Effect.catch((error) => Effect.succeed(errorToResponse(error)))),
      )
      if (Exit.isSuccess(exit)) return exit.value
      const squashed = Cause.squash(exit.cause)
      return Response.json(
        { error: squashed instanceof Error ? squashed.message : String(squashed) },
        { status: 500, headers: NO_STORE },
      )
    },
    dispose: () => runtime.dispose(),
  }
}

export function createSettingsHandler(initial: Settings = DEFAULT_SETTINGS) {
  return createSettingsRuntime(initial).fetch
}
