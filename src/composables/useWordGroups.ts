import { ref } from 'vue'
import type { Ref } from 'vue'

export interface WordGroup {
  id: string
  name: string
  words: string[]
}

export interface UseWordGroupsOptions {
  defaultGroupName?: string
  createGroupWords?: () => string[]
  createDefaultWords?: () => string[]
  onSelectGroup?: (group: WordGroup | null) => void
  onChange?: () => void
  onNameRequired?: () => void
}

export interface WordGroupsHandle {
  groups: Ref<WordGroup[]>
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
  updateCurrentGroup: (words: string[]) => void
  requestDeleteGroup: (id: string) => void
  confirmDeleteGroup: () => void
  cancelDeleteGroup: () => void
  ensureDefaultGroup: () => WordGroup | null
}

export function useWordGroups(
  options: UseWordGroupsOptions = {},
): WordGroupsHandle {
  const {
    defaultGroupName = '默认分组',
    createGroupWords = () => [],
    createDefaultWords = createGroupWords,
    onSelectGroup,
    onChange,
    onNameRequired,
  } = options

  const groups = ref<WordGroup[]>([])
  const currentGroupId = ref<string | null>(null)
  const showGroupModal = ref(false)
  const groupNameInput = ref('')
  const showDeleteConfirmModal = ref(false)
  const isRenaming = ref(false)
  const renamingGroupId = ref<string | null>(null)
  const groupToDeleteId = ref<string | null>(null)

  function createGroup(name: string, words: string[]): WordGroup {
    return { id: Date.now().toString(), name, words }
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

  function updateCurrentGroup(words: string[]): void {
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

  function ensureDefaultGroup(): WordGroup | null {
    if (groups.value.length === 0) {
      const defaultGroup = createGroup(defaultGroupName, createDefaultWords())
      groups.value.push(defaultGroup)
      currentGroupId.value = defaultGroup.id
      onSelectGroup?.(defaultGroup)
      return defaultGroup
    }
    return (
      groups.value.find((g) => g.id === currentGroupId.value) ?? null
    )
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
    requestDeleteGroup,
    confirmDeleteGroup,
    cancelDeleteGroup,
    ensureDefaultGroup,
  }
}
