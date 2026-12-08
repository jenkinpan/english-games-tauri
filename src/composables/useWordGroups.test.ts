import test from 'node:test'
import assert from 'node:assert/strict'

import { useWordGroups } from './useWordGroups.ts'
import type { WordGroup } from './useWordGroups.ts'

function makeHandle() {
  const calls = {
    selected: [] as (WordGroup | null)[],
    changed: 0,
    nameRequired: 0,
  }
  const handle = useWordGroups({
    defaultGroupName: '默认分组',
    createGroupWords: () => Array(9).fill(''),
    onSelectGroup: (g) => calls.selected.push(g),
    onChange: () => calls.changed++,
    onNameRequired: () => calls.nameRequired++,
  })
  return { handle, calls }
}

function group(id: string, name = '组' + id): WordGroup {
  return { id, name, words: [] }
}

test('saveGroup_rejects_blank_name', () => {
  const { handle, calls } = makeHandle()
  handle.groupNameInput.value = '   '
  handle.saveGroup()
  assert.equal(calls.nameRequired, 1)
  assert.equal(handle.groups.value.length, 0)
})

test('saveGroup_creates_group', () => {
  const { handle, calls } = makeHandle()
  handle.groupNameInput.value = '新组'
  handle.saveGroup()
  assert.equal(handle.groups.value.length, 1)
  assert.equal(handle.currentGroupId.value, handle.groups.value[0].id)
  assert.deepEqual(handle.groups.value[0].words, Array(9).fill(''))
  assert.equal(calls.selected.length, 1)
  assert.equal(calls.selected[0]?.id, handle.groups.value[0].id)
  assert.equal(calls.changed, 1)
})

test('saveGroup_renames_group', () => {
  const { handle, calls } = makeHandle()
  handle.groups.value = [group('1', '旧名')]
  handle.openSaveGroupModal('1')
  handle.groupNameInput.value = '新名'
  handle.saveGroup()
  assert.equal(handle.groups.value[0].name, '新名')
  assert.equal(handle.groups.value.length, 1)
  assert.equal(calls.changed, 1)
})

test('addGroup_pushes_without_selecting', () => {
  const { handle, calls } = makeHandle()
  const created = handle.addGroup('新组')
  assert.equal(handle.groups.value.length, 1)
  assert.equal(created.id, handle.groups.value[0].id)
  assert.equal(created.name, '新组')
  assert.deepEqual(created.words, Array(9).fill(''))
  assert.equal(handle.currentGroupId.value, null)
  assert.equal(calls.selected.length, 0)
  assert.equal(calls.changed, 1)
})

test('addGroup_supports_custom_word_type', () => {
  const handle = useWordGroups<{ text: string }>({
    createGroupWords: () => [{ text: '' }],
  })
  const created = handle.addGroup('新组')
  assert.deepEqual(created.words, [{ text: '' }])
})

test('selectGroup_syncs_and_notifies', () => {
  const { handle, calls } = makeHandle()
  handle.groups.value = [group('1'), group('2')]
  handle.selectGroup('2')
  assert.equal(handle.currentGroupId.value, '2')
  assert.equal(calls.selected.length, 1)
  assert.equal(calls.selected[0]?.id, '2')
  assert.equal(calls.changed, 1)
})

test('updateCurrentGroup_writes_words', () => {
  const { handle, calls } = makeHandle()
  handle.groups.value = [group('1')]
  handle.currentGroupId.value = '1'
  handle.updateCurrentGroup(['a', 'b'])
  assert.deepEqual(handle.groups.value[0].words, ['a', 'b'])
  assert.equal(calls.changed, 1)
})

test('confirmDeleteGroup_falls_back_to_first', () => {
  const { handle, calls } = makeHandle()
  handle.groups.value = [group('1'), group('2'), group('3')]
  handle.currentGroupId.value = '3'
  handle.requestDeleteGroup('3')
  handle.confirmDeleteGroup()
  assert.equal(handle.groups.value.length, 2)
  assert.equal(handle.currentGroupId.value, '1')
  assert.equal(calls.selected[0]?.id, '1')
  assert.equal(calls.changed, 1)
})

test('confirmDeleteGroup_recreates_default', () => {
  const { handle, calls } = makeHandle()
  handle.groups.value = [group('1')]
  handle.currentGroupId.value = '1'
  handle.requestDeleteGroup('1')
  handle.confirmDeleteGroup()
  assert.equal(handle.groups.value.length, 1)
  assert.equal(handle.groups.value[0].name, '默认分组')
  assert.deepEqual(handle.groups.value[0].words, Array(9).fill(''))
  assert.equal(handle.currentGroupId.value, handle.groups.value[0].id)
  assert.equal(calls.selected[0]?.id, handle.groups.value[0].id)
})

test('ensureDefaultGroup_creates_when_empty', () => {
  const { handle, calls } = makeHandle()
  const created = handle.ensureDefaultGroup()
  assert.equal(handle.groups.value.length, 1)
  assert.equal(handle.groups.value[0].name, '默认分组')
  assert.equal(handle.currentGroupId.value, handle.groups.value[0].id)
  assert.equal(created?.id, handle.groups.value[0].id)
  assert.equal(calls.selected.length, 1)
})

test('confirmDeleteGroup_uses_createDefaultWords', () => {
  const handle = useWordGroups({
    createGroupWords: () => Array(9).fill(''),
    createDefaultWords: () => ['apple', 'banana'],
    defaultGroupName: '默认词库',
  })
  handle.groups.value = [group('1')]
  handle.currentGroupId.value = '1'
  handle.requestDeleteGroup('1')
  handle.confirmDeleteGroup()
  assert.equal(handle.groups.value.length, 1)
  assert.equal(handle.groups.value[0].name, '默认词库')
  assert.deepEqual(handle.groups.value[0].words, ['apple', 'banana'])
})
