import { ref, onMounted, onUnmounted, watch, type Ref } from 'vue'
import { message } from '@tauri-apps/plugin-dialog'
import { useAudio } from '@/composables/useAudio'
import { useWordGroups, type WordGroup } from '@/composables/useWordGroups'
import { buildCards, clampBombCount, type Card } from './bombLogic'

export type { Card } from './bombLogic'

interface LocalStorageData {
  words: string[]
  bombCount: number
  isInputHidden: boolean // Keep for legacy compatibility if needed
  groups?: WordGroup[]
  currentGroupId?: string | null
}

export function useGameLogic() {
  // --- State ---
  const words: Ref<string[]> = ref(Array(9).fill(''))
  const cards: Ref<Card[]> = ref([])
  const gameStarted: Ref<boolean> = ref(false)
  const gameOver: Ref<boolean> = ref(false)
  const bombCount: Ref<number> = ref(1)

  // [新增] 单词管理弹窗状态
  const showWordManagerModal: Ref<boolean> = ref(false)

  const cardBackRefs: Ref<HTMLElement[]> = ref([])
  const isAnimatingBomb: Ref<boolean> = ref(false)

  // [新增] 控制清空确认弹窗的显示
  const showClearModal: Ref<boolean> = ref(false)

  // --- Audio ---
  const { playTone, close } = useAudio()

  const {
    groups,
    currentGroupId,
    showGroupModal,
    groupNameInput,
    showDeleteConfirmModal,
    isRenaming,
    openSaveGroupModal,
    closeGroupModal,
    saveGroup,
    selectGroup,
    updateCurrentGroup,
    requestDeleteGroup,
    confirmDeleteGroup,
    cancelDeleteGroup,
  } = useWordGroups({
    defaultGroupName: '默认分组',
    createGroupWords: () => Array(9).fill(''),
    onSelectGroup: (g) => {
      if (g) {
        words.value = [...g.words]
        initCards()
        updateBombCountConstraints()
      }
    },
    onChange: saveToLocalStorage,
    onNameRequired: () => message('请输入分组名称', { title: '单词炸弹' }),
  })

  function playBombSound(): void {
    const frequencies: number[] = [120, 90, 60]
    frequencies.forEach((freq: number, index: number) => {
      setTimeout(() => {
        playTone(freq, 0.4, 'sawtooth')
      }, index * 40)
    })
  }

  function playScoreSound(): void {
    const frequencies: number[] = [523.25, 659.25, 783.99]
    frequencies.forEach((freq: number, index: number) => {
      setTimeout(() => {
        playTone(freq, 0.15, 'sine')
      }, index * 80)
    })
  }

  // --- Game Logic ---
  function initCards(): void {
    cards.value = words.value.map(
      (w: string): Card => ({
        word: w,
        flipped: false,
        type: 'score',
        value: 0,
      }),
    )
  }

  function updateBombCountConstraints(): void {
    bombCount.value = clampBombCount(bombCount.value, words.value.length)
    saveToLocalStorage()
  }

  function startGame(): void {
    if (gameOver.value || isAnimatingBomb.value) return

    const hasWords: boolean = words.value.some((w: string) => w.trim())
    if (!hasWords) {
      message('请至少输入一个单词！', { title: '单词炸弹' })
      return
    }

    updateBombCountConstraints()

    gameStarted.value = true
    gameOver.value = false
    isAnimatingBomb.value = false

    cards.value = buildCards(words.value, bombCount.value, Math.random)
  }

  function resetGame(): void {
    if (isAnimatingBomb.value) return
    gameStarted.value = false
    gameOver.value = false
    isAnimatingBomb.value = false
    initCards()
  }

  function triggerExplosion(container: HTMLElement): void {
    const fragment = document.createDocumentFragment()

    const boom: HTMLDivElement = document.createElement('div')
    boom.className = 'explosion'
    fragment.appendChild(boom)

    const particles: number = 20
    for (let i = 0; i < particles; i++) {
      const p: HTMLDivElement = document.createElement('div')
      p.className = 'particle'
      const angle: number = Math.random() * Math.PI * 2
      const distance: number = 60 + Math.random() * 90
      const tx: number = Math.cos(angle) * distance
      const ty: number = Math.sin(angle) * distance
      p.style.setProperty('--tx', tx + 'px')
      p.style.setProperty('--ty', ty + 'px')
      const scale = 0.5 + Math.random() * 0.5
      p.style.transform = `translate(-50%, -50%) scale(${scale})`

      fragment.appendChild(p)
    }

    container.appendChild(fragment)

    setTimeout(() => {
      boom.remove()
      const addedParticles: NodeListOf<Element> =
        container.querySelectorAll('.particle')
      addedParticles.forEach((el: Element) => el.remove())
    }, 800)
  }

  function handleCardClick(index: number): void {
    const card: Card = cards.value[index]
    if (
      !gameStarted.value ||
      gameOver.value ||
      card.flipped ||
      isAnimatingBomb.value
    )
      return

    card.flipped = true

    if (card.type === 'bomb') {
      isAnimatingBomb.value = true
      playBombSound()

      setTimeout(() => {
        gameOver.value = true
        const el: HTMLElement | undefined = cardBackRefs.value[index]

        requestAnimationFrame(() => {
          if (el) triggerExplosion(el)
        })

        setTimeout(() => {
          gameOver.value = false
          isAnimatingBomb.value = false
        }, 1500)
      }, 250)
    } else {
      playScoreSound()
    }
  }

  // --- Persistence ---
  function saveToLocalStorage(): void {
    const data: LocalStorageData = {
      words: words.value,
      bombCount: bombCount.value,
      isInputHidden: false, // Legacy support
      groups: groups.value,
      currentGroupId: currentGroupId.value,
    }
    localStorage.setItem('wordBombGame', JSON.stringify(data))
  }

  function addWord(): void {
    if (isAnimatingBomb.value) return
    words.value.push('')
    initCards()
    updateBombCountConstraints()
    saveToLocalStorage()
  }

  function removeWord(): void {
    if (isAnimatingBomb.value) return
    if (words.value.length <= 1) {
      message('至少需要保留1个单词！', { title: '单词炸弹' })
      return
    }
    words.value.pop()
    initCards()
    updateBombCountConstraints()
    saveToLocalStorage()
  }

  // [修改] 请求清空：不直接清空，而是打开弹窗
  function requestClearWords(): void {
    if (isAnimatingBomb.value) return
    showClearModal.value = true
  }

  // [新增] 确认清空：执行清空逻辑并关闭弹窗
  function confirmClearWords(): void {
    words.value = words.value.map(() => '')
    currentGroupId.value = null // 清空时取消当前分组选中
    initCards()
    saveToLocalStorage()
    showClearModal.value = false
  }

  // [新增] 取消清空
  function cancelClearWords(): void {
    showClearModal.value = false
  }

  function openWordManager(): void {
    showWordManagerModal.value = true
  }

  function closeWordManager(): void {
    showWordManagerModal.value = false
  }

  function handleWordInput(index: number): void {
    // 实时同步到当前分组
    if (currentGroupId.value) {
      const group = groups.value.find((g) => g.id === currentGroupId.value)
      if (group) {
        group.words[index] = words.value[index]
      }
    }

    saveToLocalStorage()
    if (cards.value[index]) {
      cards.value[index].word = words.value[index]
    }
  }

  function loadFromLocalStorage(): void {
    try {
      const saved: string | null = localStorage.getItem('wordBombGame')
      if (saved) {
        const data: LocalStorageData = JSON.parse(saved)

        // 恢复分组
        if (Array.isArray(data.groups) && data.groups.length > 0) {
          groups.value = data.groups
        } else {
          // 如果没有分组，创建一个默认分组
          const defaultGroup: WordGroup = {
            id: Date.now().toString(),
            name: '默认分组',
            words: Array.isArray(data.words) ? data.words : Array(9).fill(''),
          }
          groups.value = [defaultGroup]
        }

        // 恢复选中状态
        if (
          data.currentGroupId &&
          groups.value.some((g) => g.id === data.currentGroupId)
        ) {
          currentGroupId.value = data.currentGroupId
        } else {
          currentGroupId.value = groups.value[0].id
        }

        // 恢复单词 (从当前分组加载，确保一致性)
        const currentGroup = groups.value.find(
          (g) => g.id === currentGroupId.value,
        )
        if (currentGroup) {
          words.value = [...currentGroup.words]
        }

        if (data.bombCount) bombCount.value = data.bombCount
      } else {
        // 首次加载，创建默认分组
        const defaultGroup: WordGroup = {
          id: Date.now().toString(),
          name: '默认分组',
          words: Array(9).fill(''),
        }
        groups.value = [defaultGroup]
        currentGroupId.value = defaultGroup.id
        words.value = [...defaultGroup.words]
      }
    } catch (e) {
      console.error(e)
    }
  }

  onMounted(() => {
    loadFromLocalStorage()
    initCards()
  })

  // [新增] 监听弹窗状态，控制背景滚动
  watch(showWordManagerModal, (newValue) => {
    if (newValue) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
  })

  // [新增] 组件销毁时恢复滚动，防止状态残留
  onUnmounted(() => {
    document.body.style.overflow = ''
    close()
  })

  return {
    words,
    cards,
    gameStarted,
    gameOver,
    bombCount,
    cardBackRefs,
    isAnimatingBomb,
    showClearModal,
    groups,
    currentGroupId,
    showGroupModal,
    groupNameInput,
    showDeleteConfirmModal,
    isRenaming,
    showWordManagerModal, // [Added]
    startGame,
    resetGame,
    handleCardClick,
    addWord,
    removeWord,
    requestClearWords,
    confirmClearWords,
    cancelClearWords,
    openWordManager, // [Added]
    closeWordManager, // [Added]
    handleWordInput,
    updateBombCountConstraints,
    openSaveGroupModal,
    closeGroupModal,
    saveGroup,
    updateCurrentGroup,
    requestDeleteGroup,
    confirmDeleteGroup,
    cancelDeleteGroup,
    selectGroup,
  }
}
