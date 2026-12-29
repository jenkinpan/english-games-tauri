import { ref, onMounted, onUnmounted, computed, type Ref } from 'vue'
import { message } from '@tauri-apps/plugin-dialog'
import { useSpeech } from '@/composables/useSpeech'
import { useAudio } from '@/composables/useAudio'
import { useWordGroups, type WordGroup } from '@/composables/useWordGroups'

// --- Types ---
interface LocalStorageData {
  words: string[]
  groups?: WordGroup[]
  currentGroupId?: string | null
}

const pictures = new Map(
  Object.entries({
    apple: '🍎',
    banana: '🍌',
    cat: '🐈',
    dog: '🐕',
    book: '📘',
    pencil: '✏️',
    fish: '🐟',
    sun: '☀️',
    car: '🚗',
    tree: '🌳',
  }),
)

export function useGameLogic() {
  // --- Core State ---
  // 当前正在玩的游戏词库
  const words: Ref<string[]> = ref(Array(5).fill(''))

  const {
    groups,
    currentGroupId,
    showGroupModal,
    groupNameInput,
    isRenaming,
    showDeleteConfirmModal,
    openSaveGroupModal,
    closeGroupModal,
    saveGroup,
    selectGroup,
    requestDeleteGroup,
    confirmDeleteGroup,
    cancelDeleteGroup,
    ensureDefaultGroup,
    updateCurrentGroup,
  } = useWordGroups({
    defaultGroupName: '默认词库',
    createGroupWords: () => Array(5).fill(''),
    createDefaultWords: () => ['apple', 'banana', 'cat'],
    onSelectGroup: (g) => {
      if (g) words.value = [...g.words]
    },
    onChange: saveToLocalStorage,
  })
  // 游戏进行时的随机词库 (乱序)
  const gameWords: Ref<string[]> = ref([])

  // 游戏状态
  const gameStarted: Ref<boolean> = ref(false)
  const currentWordIndex: Ref<number> = ref(0)
  const score: Ref<number> = ref(0)
  const guessInput: Ref<string> = ref('')
  const showSuccessAnim: Ref<boolean> = ref(false)
  const isInputError: Ref<boolean> = ref(false)

  // 遮挡层状态 (16个方块, true=遮挡, false=揭示)
  const revealMask: Ref<boolean[]> = ref(Array(16).fill(true))

  // --- Modal States ---
  const showClearModal: Ref<boolean> = ref(false)
  const showInputSection: Ref<boolean> = ref(true)

  // --- Computed ---
  // 计算当前目标单词
  const currentWord = computed(() => {
    if (
      !gameWords.value.length ||
      currentWordIndex.value >= gameWords.value.length
    )
      return ''
    return gameWords.value[currentWordIndex.value]
  })

  const currentPicture = computed(() =>
    pictures.get(currentWord.value.toLowerCase()),
  )
  const supportedWords = [...pictures.keys()].join('、')
  const pictureWarning = computed(() => {
    const missing = words.value
      .map((w) => w.trim())
      .filter((w) => w && !pictures.has(w.toLowerCase()))
    return missing.length
      ? `缺少题图：${[...new Set(missing)].join('、')}。要保留原词库，可新建分组并填入上方的内置图词。`
      : ''
  })
  const timers = new Set<ReturnType<typeof setTimeout>>()
  function later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      fn()
    }, ms)
    timers.add(timer)
  }
  function clearTimers() {
    timers.forEach((timer) => clearTimeout(timer))
    timers.clear()
  }

  // --- Audio System ---
  const { playTone: playRawTone, close } = useAudio()

  // 生成简单的合成音效 (不需要mp3文件)
  function playSound(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol: number = 0.1,
  ) {
    playRawTone(freq, duration, type, { gain: vol })
  }

  function playSuccessSound() {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      later(() => playSound(f, 'sine', 0.3, 0.2), i * 100),
    )
  }

  function playErrorSound() {
    playSound(150, 'sawtooth', 0.3, 0.3)
    later(() => playSound(100, 'sawtooth', 0.3, 0.3), 150)
  }

  const { speak, cancel, isSupported: speechSupported } = useSpeech()
  const totalLevels = computed(() => gameWords.value.length)

  function playWordAudio() {
    if (gameStarted.value) speak(currentWord.value)
  }

  // --- Game Actions ---
  function startGame() {
    if (gameStarted.value || pictureWarning.value) return
    const validWords = words.value.map((w) => w.trim()).filter(Boolean)
    if (validWords.length === 0) {
      message('请至少输入一个单词！', { title: '看图猜单词' })
      return
    }

    // 随机打乱单词顺序
    gameWords.value = [...validWords].sort(() => Math.random() - 0.5)

    currentWordIndex.value = 0
    score.value = 0
    gameStarted.value = true
    showInputSection.value = false
    loadLevel()
  }

  function resetGame() {
    clearTimers()
    cancel()
    showInputSection.value = true
    gameStarted.value = false
    guessInput.value = ''
    showSuccessAnim.value = false
    currentWordIndex.value = 0
  }

  function loadLevel() {
    revealMask.value = Array(16).fill(true) // 重置遮挡
    guessInput.value = ''
    showSuccessAnim.value = false
    isInputError.value = false
  }

  function revealBlock(index: number) {
    if (!gameStarted.value || !revealMask.value[index] || showSuccessAnim.value)
      return
    revealMask.value[index] = false
    playSound(800 + index * 20, 'sine', 0.1, 0.05) // 点击音效
    // 可选：点击揭示扣分
    // score.value = Math.max(0, score.value - 5);
  }

  function submitGuess() {
    if (!gameStarted.value || showSuccessAnim.value || !guessInput.value.trim())
      return

    if (
      guessInput.value.trim().toLowerCase() === currentWord.value.toLowerCase()
    ) {
      // Correct
      playSuccessSound()
      showSuccessAnim.value = true
      revealMask.value = Array(16).fill(false) // 全开
      score.value += 100

      later(() => {
        if (currentWordIndex.value < gameWords.value.length - 1) {
          currentWordIndex.value++
          loadLevel()
        } else {
          message(`🎉 恭喜通关！总分: ${score.value}`, { title: '看图猜单词' })
          resetGame()
        }
      }, 2000)
    } else {
      // Wrong
      playErrorSound()
      isInputError.value = true
      score.value = Math.max(0, score.value - 10)
      later(() => (isInputError.value = false), 500)
    }
  }

  // --- Data Persistence ---
  function saveToLocalStorage() {
    const data: LocalStorageData = {
      words: words.value,
      groups: groups.value,
      currentGroupId: currentGroupId.value,
    }
    localStorage.setItem('guessWordGame', JSON.stringify(data))
  }

  function loadFromLocalStorage() {
    const saved = localStorage.getItem('guessWordGame')
    if (saved) {
      try {
        const data = JSON.parse(saved)
        if (data.groups && data.groups.length) {
          groups.value = data.groups
          const group =
            groups.value.find((g) => g.id === data.currentGroupId) ??
            groups.value[0]
          currentGroupId.value = group.id
          words.value = [...group.words]
        } else {
          ensureDefaultGroup()
          if (
            Array.isArray(data.words) &&
            data.words.every((w: unknown) => typeof w === 'string')
          ) {
            words.value = data.words
            updateCurrentGroup(words.value)
          }
        }
      } catch (e) {
        ensureDefaultGroup()
      }
    } else {
      ensureDefaultGroup()
    }
  }

  // --- Group & Word Management ---
  function addWord() {
    words.value.push('')
    handleWordInput()
  }

  function removeWord() {
    if (words.value.length > 1) {
      words.value.pop()
      handleWordInput()
    }
  }

  function handleWordInput() {
    updateCurrentGroup(words.value)
  }

  function requestClearWords() {
    showClearModal.value = true
  }

  function confirmClearWords() {
    words.value = words.value.map(() => '')
    handleWordInput()
    showClearModal.value = false
  }

  onMounted(() => {
    loadFromLocalStorage()
  })

  onUnmounted(() => {
    clearTimers()
    close()
  })

  // *** IMPORTANT: Export everything used in template ***
  return {
    words,
    groups,
    currentGroupId,
    gameStarted,
    score,
    revealMask,
    guessInput,
    showSuccessAnim,
    isInputError,
    currentWordIndex,
    totalLevels,
    speechSupported,
    currentPicture,
    supportedWords,
    pictureWarning,
    currentWord, // Added currentWord here
    showGroupModal,
    groupNameInput,
    isRenaming,
    showDeleteConfirmModal,
    showClearModal,
    showInputSection,
    startGame,
    resetGame,
    revealBlock,
    submitGuess,
    playWordAudio,
    addWord,
    removeWord,
    handleWordInput,
    requestClearWords,
    confirmClearWords,
    selectGroup,
    openSaveGroupModal,
    saveGroup,
    closeGroupModal,
    requestDeleteGroup,
    confirmDeleteGroup,
    cancelDeleteGroup,
    cancelClearWords: () => (showClearModal.value = false),
  }
}
