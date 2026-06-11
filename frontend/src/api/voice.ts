import client from './client'

/**
 * Synthesize speech on the server (Google Cloud TTS when configured, else
 * OpenAI). `language` may be a full browser speechLang ("en-US") or its
 * 2-letter prefix — the backend normalizes it. Returns an MP3 Blob.
 */
export async function synthesizeSpeech(text: string, language: string): Promise<Blob> {
  const { data } = await client.post(
    '/api/voice/tts',
    { text, language: (language || 'en').slice(0, 2) },
    { responseType: 'blob' },
  )
  return data as Blob
}
