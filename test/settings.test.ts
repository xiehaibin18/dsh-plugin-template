import { expect, test } from 'bun:test'
import { createSettingsRuntime } from '../src/server/settings-handler.js'
import { SETTINGS_PATH } from '../src/shared/settings.js'

const url = new URL(SETTINGS_PATH, 'http://localhost')
const read = () => new Request(url)
const write = (body: string) => new Request(url, { method: 'POST', body })

test('settings are scoped to one runtime and saves return normalized values', async () => {
  const host = createSettingsRuntime()
  const secondHost = createSettingsRuntime()
  try {
    const saved = await host.fetch(write(JSON.stringify({ displayName: '  Test Workspace  ', showStatus: false })))
    expect(saved.status).toBe(200)
    expect(await saved.json()).toEqual({ displayName: 'Test Workspace', showStatus: false })
    expect(await (await host.fetch(read())).json()).toEqual({ displayName: 'Test Workspace', showStatus: false })
    expect(await (await secondHost.fetch(read())).json()).toEqual({ displayName: 'Workspace', showStatus: true })
  } finally {
    await host.dispose()
    await secondHost.dispose()
  }
})

test('invalid settings and disallowed methods leave the current value intact', async () => {
  const host = createSettingsRuntime()
  try {
    for (const body of ['{', '{"displayName":" ","showStatus":true}', '{"displayName":"Test","showStatus":"on"}']) {
      expect((await host.fetch(write(body))).status).toBe(400)
    }
    expect((await host.fetch(new Request(url, { method: 'DELETE' }))).status).toBe(405)
    expect(await (await host.fetch(read())).json()).toEqual({ displayName: 'Workspace', showStatus: true })
  } finally {
    await host.dispose()
  }
})
