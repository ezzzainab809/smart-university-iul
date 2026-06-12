import { API_BASE_URL } from '@/lib/config'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Server-Sent Events helper for the streaming chat endpoints.
 *
 * The backend emits one JSON object per `data:` frame, separated by a blank
 * line. We POST (so it can't be a plain EventSource, which is GET-only) and
 * parse the chunked body manually with fetch + ReadableStream.
 */
export type SSEEvent =
  | { type: 'meta'; session_id: string }
  | { type: 'token'; data: string }
  | { type: 'done'; data: Record<string, unknown> }

export interface PostSSEOptions {
  /** Attach the bearer token from the auth store (default true). */
  auth?: boolean
  signal?: AbortSignal
}

export async function postSSE(
  path: string,
  body: unknown,
  onEvent: (event: SSEEvent) => void,
  opts: PostSSEOptions = {},
): Promise<void> {
  const { auth = true, signal } = opts
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth) {
    const token = useAuthStore.getState().token
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  })

  if (res.status === 401) {
    useAuthStore.getState().logout()
    window.location.href = '/login'
    throw new Error('Unauthorized')
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Stream failed: ${res.status} ${detail}`.trim())
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    // SSE frames are separated by a blank line.
    let sep: number
    while ((sep = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, sep)
      buffer = buffer.slice(sep + 2)
      const data = frame
        .split('\n')
        .filter((line) => line.startsWith('data: '))
        .map((line) => line.slice(6))
        .join('')
      if (!data.trim()) continue
      try {
        onEvent(JSON.parse(data) as SSEEvent)
      } catch {
        // Ignore malformed frames rather than aborting the whole stream.
      }
    }
  }
}
