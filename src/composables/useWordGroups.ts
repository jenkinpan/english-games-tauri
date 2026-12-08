import { ref } from 'vue'
import type { Ref } from 'vue'

export interface WordGroup<T = string> {
  id: string
  name: string
  words: T[]
}

export interface UseWordGroupsOptions<T = string> {
  defaultGroupName?: string
  createGroupWords?: () => T[]
  createDefaultWords?: () => T[]
  onSelectGroup?: (group: WordGroup<T> | null) => void
  onChange?: () => void
  onNameRequired?: () => void
}

export interface WordGroupsHandle<T = string> {
  groups: Ref<WordGroup<T>[]>
  currentGroupId: Ref<string | null>
  showGroupModal: Ref<boolean>
  groupNameInput: Ref<string>
  showDeleteConfirmModal: Ref<boolean>
  isRenaming: Ref<boolean>
  renamingGroupId: Ref<string | null>
  openSaveGroupModal: (renameId?: string | null) => void
  closeGroupModal: () => void
  saveGroup: () => void
  selectGroup: (id: string) => void
  updateCurrentGroup: (words: T[]) => void
  addGroup: (name: string) => WordGroup<T>
  requestDeleteGroup: (id: string) => void
  confirmDeleteGroup: () => void
  cancelDeleteGroup: () => void
  ensureDefaultGroup: () => WordGroup<T> | null
}

export function useWordGroups<T = string>(
  options: UseWordGroupsOptions<T> = {},
): WordGroupsHandle<T> {
  const {
    defaultGroupName = '默认分组',
    createGroupWords = () => [],
    createDefaultWords = createGroupWords,
    onSelectGroup,
    onChange,
    onNameRequired,
  } = options

  const groups = ref<WordGroup<T>[]>([]) as Ref<WordGroup<T>[]>
  const currentGroupId = ref<string | null>(null)
  const showGroupModal = ref(false)
  const groupNameInput = ref('')
  const showDeleteConfirmModal = ref(false)
  const isRenaming = ref(false)
  const renamingGroupId = ref<string | null>(null)
  const groupToDeleteId = ref<string | null>(null)

  function createGroup(name: string, words: T[]): WordGroup<T> {
    return { id: Date.now().toString(), name, words }
  }

  // 自动命名、即时建组的游戏用这个：不弹窗、不选中
  function addGroup(name: string): WordGroup<T> {
    const group = createGroup(name, createGroupWords())
    groups.value.push(group)
    onChange?.()
    return group
  }

  function openSaveGroupModal(renameId: string | null = null): void {
    if (renameId) {
      isRenaming.value = true
      renamingGroupId.value = renameId
      const group = groups.value.find((g) => g.id === renameId)
      groupNameInput.value = group ? group.name : ''
    } else {
      isRenaming.value = false
      renamingGroupId.value = null
      groupNameInput.value = ''
    }
    showGroupModal.value = true
  }

  function closeGroupModal(): void {
    showGroupModal.value = false
    isRenaming.value = false
    renamingGroupId.value = null
  }

  function saveGroup(): void {
    const name = groupNameInput.value.trim()
    if (!name) {
      onNameRequired?.()
      return
    }

    if (isRenaming.value && renamingGroupId.value) {
      const group = groups.value.find((g) => g.id === renamingGroupId.value)
      if (group) group.name = name
      onChange?.()
    } else {
      const newGroup = createGroup(name, createGroupWords())
      groups.value.push(newGroup)
      currentGroupId.value = newGroup.id
      onSelectGroup?.(newGroup)
      onChange?.()
    }
    closeGroupModal()
  }

  function selectGroup(id: string): void {
    currentGroupId.value = id
    const group = groups.value.find((g) => g.id === id) ?? null
    onSelectGroup?.(group)
    onChange?.()
  }

  function updateCurrentGroup(words: T[]): void {
    if (!currentGroupId.value) return
    const group = groups.value.find((g) => g.id === currentGroupId.value)
    if (group) {
      group.words = [...words]
      onChange?.()
    }
  }

  function requestDeleteGroup(id: string): void {
    groupToDeleteId.value = id
    showDeleteConfirmModal.value = true
  }

  function confirmDeleteGroup(): void {
    if (!groupToDeleteId.value) return
    const id = groupToDeleteId.value
    groups.value = groups.value.filter((g) => g.id !== id)

    if (groups.value.length === 0) {
      const defaultGroup = createGroup(defaultGroupName, createDefaultWords())
      groups.value.push(defaultGroup)
      currentGroupId.value = defaultGroup.id
      onSelectGroup?.(defaultGroup)
    } else if (currentGroupId.value === id) {
      const first = groups.value[0]
      currentGroupId.value = first.id
      onSelectGroup?.(first)
    }
    onChange?.()
    showDeleteConfirmModal.value = false
    groupToDeleteId.value = null
  }

  function cancelDeleteGroup(): void {
    showDeleteConfirmModal.value = false
    groupToDeleteId.value = null
  }

  function ensureDefaultGroup(): WordGroup<T> | null {
    if (groups.value.length === 0) {
      const defaultGroup = createGroup(defaultGroupName, createDefaultWords())
      groups.value.push(defaultGroup)
      currentGroupId.value = defaultGroup.id
      onSelectGroup?.(defaultGroup)
      return defaultGroup
    }
    return groups.value.find((g) => g.id === currentGroupId.value) ?? null
  }

  return {
    groups,
    currentGroupId,
    showGroupModal,
    groupNameInput,
    showDeleteConfirmModal,
    isRenaming,
    renamingGroupId,
    openSaveGroupModal,
    closeGroupModal,
    saveGroup,
    selectGroup,
    updateCurrentGroup,
    addGroup,
    requestDeleteGroup,
    confirmDeleteGroup,
    cancelDeleteGroup,
    ensureDefaultGroup,
  }
}
