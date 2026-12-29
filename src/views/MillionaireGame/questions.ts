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
  const usable = qList.filter((q) => q.q.trim() !== '' && q.a.trim() !== '')
  if (usable.length === 0) return { question: null, useCount: next }

  const counts = usable.map((q) => useCount.get(q.id) ?? 0)
  const minCount = Math.min(...counts)
  const available = usable.filter((q) => (useCount.get(q.id) ?? 0) === minCount)
  const question =
    available[
      Math.min(available.length - 1, Math.floor(rng() * available.length))
    ]

  next.set(question.id, (next.get(question.id) ?? 0) + 1)

  return { question, useCount: next }
}

function parseArray(raw: string | null): unknown[] | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : null
  } catch (e) {
    console.error(e)
    return null
  }
}

function sanitizeQuestions(list: unknown[], idPrefix: string): Question[] {
  return list
    .filter((q: any) => q && typeof q.q === 'string' && q.q.trim() !== '')
    .map((q: any, i: number) => ({
      id: typeof q.id === 'string' ? q.id : idPrefix + i,
      q: String(q.q),
      a: String(q.a ?? ''),
      difficulty: Math.max(1, Math.min(3, Number(q.difficulty) || 1)),
    }))
}

export function loadGroups(
  saved: string | null,
  legacy: string | null,
  now: number = Date.now(),
): { groups: QuestionGroup[]; usedFallback: boolean } {
  const groups: QuestionGroup[] = (parseArray(saved) ?? [])
    .filter((g: any) => g && Array.isArray(g.questions))
    .map((g: any, idx: number) => ({
      id: typeof g.id === 'string' ? g.id : `${now}_${idx}`,
      name: typeof g.name === 'string' ? g.name : '未命名分组',
      timerSeconds: clampTimerSeconds(g.timerSeconds),
      questions: sanitizeQuestions(g.questions, `${now}_${idx}_`),
    }))
  if (groups.length > 0) return { groups, usedFallback: false }

  return {
    usedFallback: true,
    groups: [
      {
        id: now.toString(),
        name: '默认题库',
        timerSeconds: DEFAULT_TIMER_SECONDS,
        questions: sanitizeQuestions(
          parseArray(legacy) ?? DEFAULT_QUESTIONS,
          `${now}_`,
        ),
      },
    ],
  }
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
      questions: sanitizeQuestions(g.questions, `${now}_${idx}_`),
    })
  })

  return { groups, added: groups.length }
}
