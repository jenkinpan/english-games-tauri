import type { Question, QuestionGroup } from './types'

export const DEFAULT_TIMER_SECONDS = 15

export function clampTimerSeconds(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) && n >= 5 ? Math.min(120, n) : DEFAULT_TIMER_SECONDS
}

export const DEFAULT_QUESTIONS: Question[] = [
  { id: 'd1', q: 'apple', a: '苹果', difficulty: 1 },
  { id: 'd2', q: 'banana', a: '香蕉', difficulty: 1 },
  { id: 'd3', q: 'cat', a: '猫', difficulty: 1 },
  { id: 'd4', q: 'dog', a: '狗', difficulty: 1 },
  { id: 'd5', q: 'book', a: '书', difficulty: 1 },
  { id: 'd6', q: 'pencil', a: '铅笔', difficulty: 1 },
  { id: 'd7', q: 'school', a: '学校', difficulty: 1 },
  { id: 'd8', q: 'teacher', a: '老师', difficulty: 1 },
  { id: 'd9', q: 'water', a: '水', difficulty: 1 },
  { id: 'd10', q: 'red', a: '红色', difficulty: 1 },
  { id: 'd11', q: 'blue', a: '蓝色', difficulty: 1 },
  { id: 'd12', q: 'happy', a: '开心的', difficulty: 1 },
]

export function pickQuestion(
  qList: Question[],
  useCount: ReadonlyMap<string, number>,
  rng: () => number = Math.random,
): { question: Question | null; useCount: Map<string, number> } {
  const next = new Map(useCount)
  if (qList.length === 0) return { question: null, useCount: next }

  const counts = qList.map((q) => useCount.get(q.id) ?? 0)
  const minCount = Math.min(...counts)
  const available = qList.filter((q) => (useCount.get(q.id) ?? 0) === minCount)
  const question =
    available[
      Math.min(available.length - 1, Math.floor(rng() * available.length))
    ]

  next.set(question.id, (next.get(question.id) ?? 0) + 1)

  return { question, useCount: next }
}

export function normalizeImportedGroups(
  parsed: unknown,
  now: number = Date.now(),
): { groups: QuestionGroup[]; added: number } {
  const raw = parsed as any
  const incoming: any[] = Array.isArray(raw) ? raw : [raw]
  const groups: QuestionGroup[] = []

  incoming.forEach((g) => {
    if (!g || !Array.isArray(g.questions)) return
    const idx = groups.length
    groups.push({
      id: now.toString() + '_' + idx,
      name: (g.name || '导入分组') + ' (导入)',
      timerSeconds: clampTimerSeconds(g.timerSeconds),
      questions: g.questions
        .filter((q: any) => q && typeof q.q === 'string')
        .map((q: any, i: number) => ({
          id: now.toString() + '_' + idx + '_' + i,
          q: String(q.q),
          a: String(q.a ?? ''),
          difficulty: Math.max(1, Math.min(3, Number(q.difficulty) || 1)),
        })),
    })
  })

  return { groups, added: groups.length }
}
