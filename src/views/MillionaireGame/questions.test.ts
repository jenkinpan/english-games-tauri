import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_QUESTIONS,
  clampTimerSeconds,
  normalizeImportedGroups,
  pickQuestion,
} from './questions.ts'

test('pickQuestion: 优先抽最少使用次数且递增计数', () => {
  const r1 = pickQuestion(DEFAULT_QUESTIONS, new Map(), () => 0)
  assert.ok(r1.question)
  assert.equal(r1.useCount.get(r1.question!.id), 1)

  const r2 = pickQuestion(DEFAULT_QUESTIONS, r1.useCount, () => 0)
  assert.ok(r2.question)
  assert.notEqual(r2.question!.id, r1.question!.id)
  assert.equal(r2.useCount.get(r2.question!.id), 1)
})

test('pickQuestion: 空题库返回 null', () => {
  const r = pickQuestion([], new Map(), () => 0)
  assert.equal(r.question, null)
})

test('clampTimerSeconds: 钳制到 5-120，非法值回退默认', () => {
  assert.equal(clampTimerSeconds(5), 5)
  assert.equal(clampTimerSeconds(60), 60)
  assert.equal(clampTimerSeconds(200), 120)
  assert.equal(clampTimerSeconds(0), 15)
  assert.equal(clampTimerSeconds(''), 15)
  assert.equal(clampTimerSeconds('abc'), 15)
  assert.equal(clampTimerSeconds(undefined), 15)
})

test('normalizeImportedGroups: 数组与单对象输入', () => {
  const arr = normalizeImportedGroups(
    [{ name: 'A', questions: [{ q: 'apple', a: '苹果', difficulty: 2 }] }],
    1000,
  )
  assert.equal(arr.added, 1)
  assert.equal(arr.groups[0].id, '1000_0')
  assert.equal(arr.groups[0].name, 'A (导入)')
  assert.equal(arr.groups[0].questions[0].id, '1000_0_0')
  assert.equal(arr.groups[0].questions[0].difficulty, 2)

  const single = normalizeImportedGroups(
    { name: 'B', questions: [{ q: 'book', a: '书' }] },
    2000,
  )
  assert.equal(single.added, 1)
  assert.equal(single.groups[0].name, 'B (导入)')
})

test('normalizeImportedGroups: 过滤非法分组与非法题目', () => {
  const r = normalizeImportedGroups(
    [
      { name: 'ok', questions: [{ q: 'a', a: 'x' }, { a: 'no-q' }, null] },
      { name: 'bad' },
      null,
    ],
    3000,
  )
  assert.equal(r.added, 1)
  assert.equal(r.groups[0].questions.length, 1)
})

test('normalizeImportedGroups: difficulty 钳制到 1-3', () => {
  const r = normalizeImportedGroups(
    [
      {
        questions: [
          { q: 'x', difficulty: 99 },
          { q: 'y', difficulty: 0 },
          { q: 'z' },
        ],
      },
    ],
    4000,
  )
  assert.equal(r.groups[0].questions[0].difficulty, 3)
  assert.equal(r.groups[0].questions[1].difficulty, 1)
  assert.equal(r.groups[0].questions[2].difficulty, 1)
})
