/** Talking to the Wherewent extension from the web app (externally_connectable). */
import { EXTENSION_IDS } from './env'

type ChromeRuntime = { sendMessage(id: string, msg: unknown, cb: (r: unknown) => void): void; lastError?: { message?: string } }
const runtime = (): ChromeRuntime | undefined => (globalThis as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime

export type ExtReply = { ok: boolean; error?: string } | null

export function sendToExtension(id: string, msg: unknown, timeoutMs = 4000): Promise<ExtReply> {
  const rt = runtime()
  if (!rt?.sendMessage) return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs)
    try {
      rt.sendMessage(id, msg, (r) => {
        clearTimeout(timer)
        void rt.lastError // reading it silences "unchecked lastError"
        resolve((r as ExtReply) ?? null)
      })
    } catch {
      clearTimeout(timer)
      resolve(null)
    }
  })
}

/** The installed Wherewent extension, if any. Only IDs on the allowlist are ever contacted. */
export async function findExtension(preferred?: string | null): Promise<string | null> {
  const ids = preferred && EXTENSION_IDS.includes(preferred) ? [preferred] : EXTENSION_IDS
  for (const id of ids) {
    const r = await sendToExtension(id, { type: 'wherewent:ping' }, 1500)
    if (r?.ok) return id
  }
  return null
}
