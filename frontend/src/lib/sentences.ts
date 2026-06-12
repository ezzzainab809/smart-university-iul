/**
 * Incremental sentence splitter for streaming text-to-speech.
 *
 * As chat tokens arrive we accumulate them in a buffer and pull out *complete*
 * sentences to synthesize, leaving the partial tail behind until more text
 * arrives. A boundary is a `.`, `!`, `?` or newline followed by whitespace, so
 * we don't break inside numbers like "2.0". A short-length guard avoids
 * choppy fragments (e.g. a stray "1.") becoming their own audio clip.
 */
const MIN_SENTENCE_LEN = 12

export function takeSentences(buffer: string): { ready: string[]; rest: string } {
  const ready: string[] = []
  let start = 0

  for (let i = 0; i < buffer.length; i++) {
    const ch = buffer[i]
    const isEnd = ch === '.' || ch === '!' || ch === '?' || ch === '\n'
    if (!isEnd) continue
    const next = buffer[i + 1]
    // Only split when we can SEE the following whitespace — otherwise the
    // sentence may still be growing (or it's a decimal like "2.0").
    if (next !== ' ' && next !== '\n' && next !== '\t') continue
    const segment = buffer.slice(start, i + 1).trim()
    if (segment.length >= MIN_SENTENCE_LEN) {
      ready.push(segment)
      start = i + 1
    }
  }

  return { ready, rest: buffer.slice(start) }
}
