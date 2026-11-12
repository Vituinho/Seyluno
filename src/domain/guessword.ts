import type { Level } from './course'

export function normalizeAnswer(text: string, locale: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase(locale)
    .replace(/[‘’]/gu, "'")
    .trim()
    .replace(/\s+/gu, ' ')
    .normalize('NFC')
}

export function graphemes(text: string, locale: string): string[] {
  return Array.from(
    new Intl.Segmenter(locale, { granularity: 'grapheme' }).segment(text.normalize('NFC')),
    (part) => part.segment,
  )
}

export function answerMatches(input: string, answer: string, locale: string): boolean {
  return normalizeAnswer(input, locale) === normalizeAnswer(answer, locale)
}

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function buildTiles(
  answer: string,
  locale: string,
  alphabet: readonly string[],
  random = Math.random,
): string[] {
  const required = graphemes(normalizeAnswer(answer, locale), locale)
  const distractors = alphabet.length
    ? Array.from({ length: 4 }, () => alphabet[Math.floor(random() * alphabet.length)])
    : []
  return shuffle([...required, ...distractors], random)
}

export function practiceOrder<T extends { id: string }>(
  pool: readonly T[],
  recent: readonly string[],
  due: ReadonlySet<string>,
  limit: number,
): T[] {
  const lastPlayed = new Map(recent.map((id, index) => [id, index]))
  return shuffle(pool)
    .sort((a, b) => {
      const priority = Number(due.has(b.id)) - Number(due.has(a.id))
      return priority || (lastPlayed.get(a.id) ?? -1) - (lastPlayed.get(b.id) ?? -1)
    })
    .slice(0, limit)
}

const base = { A1: 24, A2: 32, B1: 44, B2: 54, C1: 64 }
export function gameScore(
  level: Level,
  correct: boolean,
  hinted: boolean,
  seconds: number,
  combo: number,
): number {
  if (!correct) return 0
  const points =
    base[level] +
    Math.max(0, 12 - Math.floor(Math.max(0, seconds))) +
    Math.min(20, Math.max(0, combo) * 2)
  return hinted ? Math.round(points * 0.65) : points
}

export function typingWpm(characters: number, elapsedMs: number): number | null {
  if (characters < 5 || elapsedMs < 1000) return null
  return Math.round(characters / 5 / (elapsedMs / 60_000))
}
