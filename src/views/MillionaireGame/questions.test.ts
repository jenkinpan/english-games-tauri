import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_QUESTIONS,
  clampTimerSeconds,
  loadGroups,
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

test('pickQuestion: 跳过空题目', () => {
  const list = [
    { id: 'e1', q: '', a: '' },
    { id: 'e2', q: 'apple', a: '苹果' },
  ]
  const r = pickQuestion(list, new Map(), () => 0)
  assert.ok(r.question)
  assert.equal(r.question!.id, 'e2')
})

test('pickQuestion: 跳过空答案题目', () => {
  const list = [
    { id: 'e1', q: 'apple', a: '' },
    { id: 'e2', q: 'banana', a: '香蕉' },
  ]
  const r = pickQuestion(list, new Map(), () => 0)
  assert.ok(r.question)
  assert.equal(r.question!.id, 'e2')
})

test('pickQuestion: 全为空题目返回 null', () => {
  const r = pickQuestion([{ id: 'e1', q: '  ', a: '' }], new Map(), () => 0)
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

test('loadGroups: 新键可用时保留分组 id、名称与题目 id，夹制秒数', () => {
  const saved = JSON.stringify([
    {
      id: 'g1',
      name: 'A',
      timerSeconds: 999,
      questions: [{ id: 'q1', q: 'apple', a: '苹果' }],
    },
  ])
  const { groups } = loadGroups(saved, null, 5000)
  assert.equal(groups.length, 1)
  assert.equal(groups[0].id, 'g1')
  assert.equal(groups[0].name, 'A')
  assert.equal(groups[0].timerSeconds, 120)
  assert.equal(groups[0].questions[0].id, 'q1')
})

test('loadGroups: 仅有旧键时迁入裸题目并补唯一 id', () => {
  const legacy = JSON.stringify([
    { q: 'apple', a: '苹果' },
    { q: 'cat', a: '猫' },
  ])
  const { groups } = loadGroups(null, legacy, 5000)
  assert.equal(groups.length, 1)
  assert.equal(groups[0].name, '默认题库')
  assert.equal(groups[0].questions.length, 2)
  const ids = groups[0].questions.map((q) => q.id)
  assert.equal(new Set(ids).size, 2)
  assert.ok(ids.every((id) => typeof id === 'string'))
})

test('loadGroups: 新键损坏或结构不对时回退默认题库', () => {
  for (const saved of ['{bad json', '{}', '[]', '[null, { name: "x" }]']) {
    const { groups } = loadGroups(saved, null, 5000)
    assert.equal(groups.length, 1, saved)
    assert.deepEqual(groups[0].questions, DEFAULT_QUESTIONS)
  }
})

test('loadGroups: 补缺失的分组 id，丢弃非对象题目项', () => {
  const saved = JSON.stringify([
    { name: 'A', questions: [{ q: 'ok' }, null, 'junk'] },
  ])
  const { groups } = loadGroups(saved, null, 5000)
  assert.equal(groups[0].id, '5000_0')
  assert.equal(groups[0].questions.length, 1)
  assert.equal(groups[0].questions[0].id, '5000_0_0')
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
