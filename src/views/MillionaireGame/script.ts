import {
  ref,
  reactive,
  onMounted,
  onUnmounted,
  nextTick,
  computed,
  watch,
} from 'vue'
import { message, save } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'
import { useAudio } from '@/composables/useAudio'
import { useSpeech } from '@/composables/useSpeech'
import { buildTurnFlowPrompt, TURN_FLOW_STEPS } from './turnPrompt'
import {
  coinsForAnswer,
  computeWarpTarget,
  computeWrongPenalty,
} from './balance'
import { rollDiceValue } from './dice'
import { escapeHtml, sanitizeError } from './escape'
import { getFreezeTargets, pickOpponents } from './rules'
import { buildPathMap, generateBoardCells } from './board'
import {
  DEFAULT_TIMER_SECONDS,
  clampTimerSeconds,
  loadGroups,
  normalizeImportedGroups,
  pickQuestion,
} from './questions'
import { buildChestPool, CHEST_REWARD_MAP, pickThreeChests } from './chests'
import { canBuyItem, SHOP_ITEMS } from './shop'
import { EVENT_CLASS } from './types'
import type {
  BoardCell,
  Chest,
  ChestRewardDisplay,
  EventType,
  GameModal,
  ModalButton,
  PathCell,
  Player,
  QuestionGroup,
  ShopItem,
} from './types'

// --- Composable Logic ---
export function useGameLogic() {
  // --- Constants ---
  const PATH_MAP: PathCell[] = buildPathMap(8, 6)
  const STORAGE_KEY = 'millionaire_data_v2'
  const GAME_STATE_KEY = 'millionaire_game_state'
  let localIdSeq = 0
  function nextLocalId(): string {
    return `${Date.now()}_${localIdSeq++}`
  }

  // --- State ---
  const boardCells = ref<BoardCell[]>([])
  const cellRefs = ref<any[]>([])
  const players = ref<Player[]>([])
  const currentPlayer = ref(1)
  const playerCount = ref(2)
  const gameActive = ref(true)

  const isTurnProcessing = ref(false)
  const extraTurnThisRound = ref(false)
  const gameLog = ref<string[]>([])

  // 题库管理
  const questionGroups = ref<QuestionGroup[]>([])
  const currentGroupId = ref<string>('')
  const showSettings = ref(false)

  const questionUseCount = ref<Map<string, number>>(new Map())
  const currentQuestionReward = ref(0)

  interface GameSnapshot {
    players: Player[]
    currentPlayer: number
    extraTurnThisRound: boolean
    lastDiceResult: number | null
    totalRolls: number
    questionUseCount: Array<[string, number]>
    boardCells: BoardCell[]
    gameLog: string[]
  }
  const lastSnapshot = ref<GameSnapshot | null>(null)

  // 骰子
  const diceMsg = ref('点击开始')
  const isRolling = ref(false)
  const diceStyle = ref({
    transform: 'translateZ(-50px) rotateX(-25deg) rotateY(-35deg)',
  })

  // 弹窗
  const gameModal = reactive<GameModal>({
    show: false,
    title: '',
    body: '',
    buttons: [],
  })

  // 宝箱选择
  const chestModal = reactive({
    show: false,
    chests: [] as Chest[],
  })
  const chestPhase = ref<'pick' | 'opening' | 'reward'>('pick')
  const chestReward = ref<ChestRewardDisplay | null>(null)
  const selectedChest = ref(-1)
  let pendingChestCallback: (() => void) | null = null

  const showDeleteGroupConfirm = ref(false)
  const groupToDeleteId = ref<string | null>(null)

  const showShop = ref(false)
  const isOverlayOpen = computed(
    () =>
      showSettings.value ||
      showShop.value ||
      showDeleteGroupConfirm.value ||
      gameModal.show ||
      chestModal.show,
  )
  const canOpenShop = computed(
    () =>
      gameActive.value &&
      !isTurnProcessing.value &&
      !chestModal.show &&
      !gameModal.show &&
      !showSettings.value,
  )

  const timerValue = ref(15000)
  const isTimerActive = ref(false)
  let timerInterval: number | null = null
  let timerDeadline = 0

  const pendingTimers = new Set<number>()

  function later(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      pendingTimers.delete(id)
      fn()
    }, ms)
    pendingTimers.add(id)
  }

  function repeat(fn: () => void, ms: number): number {
    const id = window.setInterval(fn, ms)
    pendingTimers.add(id)
    return id
  }

  function cancelRepeat(id: number): void {
    window.clearInterval(id)
    pendingTimers.delete(id)
  }

  function abortFlows(): void {
    for (const id of pendingTimers) {
      window.clearTimeout(id)
      window.clearInterval(id)
    }
    pendingTimers.clear()
    stopTimer()
  }

  const SOUND_KEY = 'millionaire_sound_enabled'
  const soundEnabled = ref(localStorage.getItem(SOUND_KEY) !== '0')
  function toggleSound(): void {
    soundEnabled.value = !soundEnabled.value
    localStorage.setItem(SOUND_KEY, soundEnabled.value ? '1' : '0')
  }

  const TEAM_KEY = 'millionaire_team_mode'
  const teamMode = ref(localStorage.getItem(TEAM_KEY) === '1')
  function toggleTeamMode(): void {
    if (!teamMode.value && playerCount.value !== 4) return
    teamMode.value = !teamMode.value
    localStorage.setItem(TEAM_KEY, teamMode.value ? '1' : '0')
  }
  function teamOf(playerId: number): 'A' | 'B' {
    return playerId % 2 === 1 ? 'A' : 'B'
  }
  function teamColor(playerId: number): string {
    return teamOf(playerId) === 'A' ? 'var(--ctp-red)' : 'var(--ctp-blue)'
  }
  function opponentsOf(playerId: number): Player[] {
    return pickOpponents(
      players.value,
      playerId,
      teamMode.value && playerCount.value === 4,
    )
  }
  const teamScores = computed(() => {
    const a = players.value
      .filter((p) => teamOf(p.id) === 'A')
      .reduce((s, p) => s + p.score, 0)
    const b = players.value
      .filter((p) => teamOf(p.id) === 'B')
      .reduce((s, p) => s + p.score, 0)
    return { A: a, B: b }
  })

  // --- Computed ---
  const formattedTime = computed(() => (timerValue.value / 1000).toFixed(1))

  const currentGroup = computed(
    () =>
      questionGroups.value.find((g) => g.id === currentGroupId.value) || null,
  )

  const activeQuestions = computed(() => currentGroup.value?.questions ?? [])
  const hasQuestions = computed(() => activeQuestions.value.length > 0)

  const isCurrentPlayerFrozen = computed(() => {
    const p = players.value.find((pl) => pl.id === currentPlayer.value)
    return p?.frozen ?? false
  })

  const turnFlowPrompt = computed(() =>
    buildTurnFlowPrompt({
      currentPlayer: currentPlayer.value,
      gameActive: gameActive.value,
      isTurnProcessing: isTurnProcessing.value,
      isRolling: isRolling.value,
      isCurrentPlayerFrozen: isCurrentPlayerFrozen.value,
      extraTurnThisRound: extraTurnThisRound.value,
      showSettings: showSettings.value,
      showShop: showShop.value,
      gameModalShown: gameModal.show,
      chestModalShown: chestModal.show,
      chestPhase: chestPhase.value,
      isTimerActive: isTimerActive.value,
    }),
  )

  watch(currentGroupId, () => questionUseCount.value.clear(), { flush: 'sync' })

  // --- Audio ---
  const { playTone: playRawTone, close } = useAudio()
  const { speak, cancel: cancelSpeech } = useSpeech()
  let disposed = false

  const SFX = {
    playTone: function (
      freq: number,
      type: OscillatorType,
      duration: number,
      volume = 0.2,
    ): void {
      if (disposed || !soundEnabled.value) return
      playRawTone(freq, duration, type, { gain: volume })
    },
    roll: () => {
      let count = 0
      const interval = repeat(() => {
        if (disposed) {
          cancelRepeat(interval)
          return
        }
        SFX.playTone(200 + Math.random() * 100, 'square', 0.05)
        count++
        if (count > 8) cancelRepeat(interval)
      }, 60)
    },
    win: () => {
      ;[440, 554, 659, 880].forEach((f, i) =>
        later(() => SFX.playTone(f, 'sine', 0.3), i * 150),
      )
    },
    correct: () => {
      SFX.playTone(600, 'sine', 0.1)
      later(() => SFX.playTone(900, 'sine', 0.2), 100)
    },
    wrong: () => {
      SFX.playTone(150, 'sawtooth', 0.3)
      later(() => SFX.playTone(100, 'sawtooth', 0.3), 200)
    },
    magic: () => {
      SFX.playTone(1200, 'triangle', 0.5)
    },
    shield: () => {
      SFX.playTone(300, 'sine', 0.1)
      later(() => SFX.playTone(500, 'sine', 0.3), 100)
    },
    // Dramatic chest-opening sequence
    chestOpen: () => {
      // Low rumble
      SFX.playTone(80, 'sawtooth', 0.18, 0.15)
      later(() => SFX.playTone(130, 'sawtooth', 0.15, 0.12), 180)
      // Rising pitch
      later(() => SFX.playTone(280, 'sine', 0.2, 0.18), 420)
      later(() => SFX.playTone(460, 'sine', 0.2, 0.2), 650)
      later(() => SFX.playTone(680, 'triangle', 0.25, 0.22), 880)
      // Climax burst
      later(() => {
        SFX.playTone(980, 'triangle', 0.35, 0.25)
        SFX.playTone(1460, 'sine', 0.2, 0.18)
      }, 1100)
      // Sparkle trail
      later(() => {
        ;[780, 980, 1180, 1380].forEach((f, i) =>
          later(() => SFX.playTone(f, 'sine', 0.18, 0.14), i * 85),
        )
      }, 1400)
    },
  }

  function addLog(msg: string): void {
    gameLog.value.unshift(msg)
    if (gameLog.value.length > 25) gameLog.value.pop()
  }

  // --- Game Logic ---
  function getPlayerIcon(id: number): string {
    const icons = [
      'fas fa-hat-wizard',
      'fas fa-dragon',
      'fas fa-ghost',
      'fas fa-cat',
    ]
    return icons[(id - 1) % icons.length]
  }

  const lastDiceResult = ref<number | null>(null)
  const totalRolls = ref(0)

  function resetGame() {
    abortFlows()
    currentPlayer.value = 1
    gameActive.value = true
    isTurnProcessing.value = false
    extraTurnThisRound.value = false
    gameLog.value = []
    gameModal.show = false
    chestModal.show = false
    chestPhase.value = 'pick'
    chestReward.value = null
    selectedChest.value = -1
    pendingChestCallback = null
    showSettings.value = false
    showShop.value = false
    questionUseCount.value.clear()
    lastSnapshot.value = null
    diceMsg.value = '点击开始'
    diceStyle.value = {
      transform: 'translateZ(-50px) rotateX(-25deg) rotateY(-35deg)',
    }
    isRolling.value = false
    lastDiceResult.value = null
    totalRolls.value = 0

    generateBoard()
    createPlayers()
  }

  function confirmReset(): void {
    showModal(
      '<i class="fas fa-rotate-left"></i> 重新开始',
      '确定要重置本局吗？当前进度将丢失。',
      [
        {
          text: '确认重置',
          class: 'btn-red',
          action: () => {
            closeModal()
            resetGame()
          },
        },
        { text: '取消', class: 'btn-gray', action: closeModal },
      ],
    )
  }

  function generateBoard(): void {
    boardCells.value = generateBoardCells(PATH_MAP)
  }

  function createPlayers(): void {
    players.value = Array.from({ length: playerCount.value }, (_, idx) => ({
      id: idx + 1,
      position: 0,
      frozen: false,
      hasShield: false,
      justHitTrap: false,
      score: 0,
      coins: 0,
      canReroll: false,
      style: {},
    }))
    nextTick(updatePlayerVisuals)
  }

  function updatePlayerVisuals(): void {
    const offsets = [
      { x: -15, y: -15 },
      { x: 15, y: -15 },
      { x: -15, y: 15 },
      { x: 15, y: 15 },
    ]
    players.value.forEach((p) => {
      const cell = cellRefs.value[p.position]
      if (cell && cell.offsetLeft !== undefined) {
        const offset = offsets[(p.id - 1) % 4]
        const left = cell.offsetLeft + cell.offsetWidth / 2 - 25 + offset.x
        const top = cell.offsetTop + cell.offsetHeight / 2 - 40 + offset.y
        const zIndex = Math.floor(top) + 1000 + offset.y
        p.style = { left: `${left}px`, top: `${top}px`, zIndex: zIndex }
      }
    })
  }

  function changePlayerCount(delta: number): void {
    const n = playerCount.value + delta
    if (n < 2 || n > 4) return
    playerCount.value = n
    if (n !== 4 && teamMode.value) {
      teamMode.value = false
      localStorage.setItem(TEAM_KEY, '0')
    }
    resetGame()
  }

  function confirmChangePlayerCount(delta: number): void {
    const n = playerCount.value + delta
    if (n < 2 || n > 4) return
    showModal(
      '<i class="fas fa-users"></i> 调整玩家数量',
      `确定要把玩家数改为 ${n} 人吗？当前进度将丢失。`,
      [
        {
          text: '确认调整',
          class: 'btn-red',
          action: () => {
            closeModal()
            changePlayerCount(delta)
          },
        },
        { text: '取消', class: 'btn-gray', action: closeModal },
      ],
    )
  }

  function captureSnapshot(): void {
    lastSnapshot.value = {
      players: JSON.parse(JSON.stringify(players.value)),
      currentPlayer: currentPlayer.value,
      extraTurnThisRound: extraTurnThisRound.value,
      lastDiceResult: lastDiceResult.value,
      totalRolls: totalRolls.value,
      questionUseCount: Array.from(questionUseCount.value.entries()),
      boardCells: JSON.parse(JSON.stringify(boardCells.value)),
      gameLog: [...gameLog.value],
    }
  }

  const canUndo = computed(
    () => gameActive.value && lastSnapshot.value !== null,
  )

  function undo(): void {
    const snap = lastSnapshot.value
    if (!snap || !gameActive.value) return
    if (isOverlayOpen.value) return

    abortFlows()
    gameModal.show = false
    chestModal.show = false
    chestPhase.value = 'pick'
    chestReward.value = null
    selectedChest.value = -1
    pendingChestCallback = null
    isRolling.value = false
    diceStyle.value = {
      transform: 'translateZ(-50px) rotateX(-25deg) rotateY(-35deg)',
    }

    players.value = snap.players.map((p) => ({ ...p, style: {} }))
    currentPlayer.value = snap.currentPlayer
    extraTurnThisRound.value = snap.extraTurnThisRound
    lastDiceResult.value = snap.lastDiceResult
    totalRolls.value = snap.totalRolls
    questionUseCount.value = new Map(snap.questionUseCount)
    boardCells.value = snap.boardCells
    gameLog.value = [...snap.gameLog]

    isTurnProcessing.value = false
    diceMsg.value = '已撤销，请重新投掷'
    lastSnapshot.value = null
    nextTick(updatePlayerVisuals)
  }

  function rollDice(): void {
    if (!gameActive.value) return
    if (isTurnProcessing.value) return
    if (isOverlayOpen.value) return

    const p = players.value.find((p) => p.id === currentPlayer.value)
    if (!p) return

    captureSnapshot()
    saveGameState()
    isTurnProcessing.value = true

    if (p.frozen) {
      p.frozen = false
      addLog(`❄️ P${p.id} 石化，跳过回合`)
      showEventModal(
        '<i class="fas fa-snowflake"></i> 抵抗石化中',
        `玩家 ${currentPlayer.value} 正在抵御石化，本轮跳过！`,
        () => {
          nextPlayer()
        },
      )
      return
    }

    animateRoll(p)
  }

  function animateRoll(p: Player): void {
    SFX.roll()
    isRolling.value = true
    diceMsg.value = '命运转动中...'

    later(() => {
      isRolling.value = false
      const hitTrap = p.justHitTrap
      const result = rollDiceValue({
        totalRolls: totalRolls.value,
        lastDiceResult: lastDiceResult.value,
        justHitTrap: hitTrap,
      })
      p.justHitTrap = false

      lastDiceResult.value = result
      totalRolls.value++

      addLog(`🎲 P${p.id} 掷出 ${result}`)
      if (hitTrap) addLog(`⚡ P${p.id} 陷阱余威：本掷保底 3`)

      const tiltX = -10
      const tiltY = -5
      let rx = 0,
        ry = 0
      switch (result) {
        case 1:
          rx = 0 + tiltX
          ry = 0 + tiltY
          break
        case 2:
          rx = 0 + tiltX
          ry = -90 + tiltY
          break
        case 3:
          rx = 0 + tiltX
          ry = -180 + tiltY
          break
        case 4:
          rx = 0 + tiltX
          ry = 90 + tiltY
          break
        case 5:
          rx = -90 + tiltX
          ry = 0 + tiltY
          break
        case 6:
          rx = 90 + tiltX
          ry = 0 + tiltY
          break
      }
      diceStyle.value = {
        transform: `translateZ(-50px) rotateX(${rx + 720}deg) rotateY(${ry + 720}deg)`,
      }
      diceMsg.value = `点数：${result}`
      later(() => {
        if (p.canReroll) {
          showModal(
            '<i class="fas fa-redo"></i> 再投一次',
            `<div class="modal-q-box"><div class="q-text">点数：${result}</div><div style="font-size:1rem;color:var(--ctp-overlay1)">是否使用「再投一次」重新掷骰？</div></div>`,
            [
              {
                text: '<i class="fas fa-check"></i> 保留点数',
                class: 'btn-green',
                action: () => {
                  p.canReroll = false
                  closeModal()
                  movePlayer(result)
                },
              },
              {
                text: '<i class="fas fa-redo"></i> 重投',
                class: 'btn-yellow',
                action: () => {
                  p.canReroll = false
                  closeModal()
                  addLog(`🎲 P${p.id} 使用再投`)
                  animateRoll(p)
                },
              },
            ],
          )
        } else {
          movePlayer(result)
        }
      }, 800)
    }, 1000)
  }

  function movePlayer(steps: number): void {
    const p = players.value.find((p) => p.id === currentPlayer.value)
    if (!p) return
    const lastPos = p.position
    let target = p.position + steps
    if (target >= PATH_MAP.length - 1) target = PATH_MAP.length - 1

    let current = p.position
    const timer = repeat(() => {
      if (current < target) {
        current++
        if (p) p.position = current
        updatePlayerVisuals()
      } else {
        cancelRepeat(timer)
        handleLand(target, lastPos)
      }
    }, 250)
  }

  function handleWin(playerId: number) {
    abortFlows()
    SFX.win()
    gameActive.value = false
    const p = players.value.find((pl) => pl.id === playerId)
    const indivScore = p?.score ?? 0
    let body = `恭喜玩家 ${playerId} 率先抵达终点！<br/>个人积分：<strong>${indivScore}</strong>`
    if (teamMode.value && playerCount.value === 4) {
      const t = teamOf(playerId)
      const tScore = teamScores.value[t]
      const mates = players.value
        .filter((pl) => teamOf(pl.id) === t)
        .map((pl) => `P${pl.id}`)
        .join(' & ')
      body = `战队 ${t} 获胜！<br/>${mates}<br/>战队总分：<strong>${tScore}</strong>`
      addLog(`🏆 战队${t} 获胜 (${tScore}分)`)
    } else {
      addLog(`🏆 P${playerId} 获胜 (${indivScore}分)`)
    }
    showModal('<i class="fas fa-crown"></i> 巅峰时刻', body, [
      { text: '再来一局', class: 'btn-green', action: resetGame },
    ])
  }

  function handleLand(posIndex: number, lastPos: number): void {
    if (posIndex === PATH_MAP.length - 1) {
      handleWin(currentPlayer.value)
      return
    }
    if (!hasQuestions.value) {
      addLog('📭 题库为空，跳过答题')
      nextPlayer()
      return
    }
    showQuestion(posIndex, lastPos)
  }

  function showQuestion(posIndex: number, lastPos: number): void {
    const { question: q, useCount } = pickQuestion(
      activeQuestions.value,
      questionUseCount.value,
    )
    questionUseCount.value = useCount
    if (!q) {
      addLog('📭 题库为空，跳过答题')
      nextPlayer()
      return
    }
    const diff = Math.max(1, Math.min(3, q.difficulty ?? 1))
    const stars = '★'.repeat(diff) + '☆'.repeat(3 - diff)
    const reward = diff * 10
    currentQuestionReward.value = reward

    const diffBar = `<div style="margin-bottom:8px;color:var(--ctp-yellow);font-size:1rem">难度 ${stars} · 答对得 ${reward} 分</div>`
    const showAnswerAction = () => {
      gameModal.body = `<div class="modal-q-box">${diffBar}<div class="q-text">${escapeHtml(q.q)}</div><div class="a-text">答案: ${escapeHtml(q.a)}</div></div>`
    }

    showModal(
      '<i class="fas fa-scroll"></i> 智慧试炼',
      `<div class="modal-q-box">${diffBar}<div class="q-text">${escapeHtml(q.q)}</div></div>`,
      [
        {
          text: '<i class="fas fa-volume-up"></i> 朗读',
          class: 'btn-sky',
          action: () => {
            speak(q.q)
          },
        },
        {
          text: '<i class="fas fa-eye"></i> 看答案',
          class: 'btn-yellow',
          action: () => {
            stopTimer()
            showAnswerAction()
          },
        },
        {
          text: '<i class="fas fa-times"></i> 答错 (后退)',
          class: 'btn-red',
          action: () => {
            closeModal()
            handleWrong(lastPos)
          },
        },
        {
          text: '<i class="fas fa-check"></i> 答对 (事件)',
          class: 'btn-green',
          action: () => {
            closeModal()
            awardScore(reward)
            revealEvent(posIndex)
          },
        },
      ],
    )

    startTimer(() => {
      closeModal()
      SFX.wrong()
      later(() => {
        showModal(
          '<i class="fas fa-hourglass-end"></i> 时间到！',
          '思考时间结束，算作回答错误！',
          [
            {
              text: '接受惩罚',
              class: 'btn-red',
              action: () => {
                closeModal()
                handleWrong(lastPos)
              },
            },
          ],
        )
      }, 300)
    })
  }

  function awardScore(delta: number): void {
    const p = players.value.find((p) => p.id === currentPlayer.value)
    if (!p) return
    p.score += delta
    if (p.score < 0) p.score = 0
    if (delta > 0) p.coins += coinsForAnswer(delta)
  }

  function handleWrong(lastPos: number): void {
    SFX.wrong()
    const p = players.value.find((p) => p.id === currentPlayer.value)
    if (!p) return
    const reward = currentQuestionReward.value
    const penalty = computeWrongPenalty(p.score, reward)
    if (penalty > 0) p.score -= penalty
    addLog(`❌ P${p.id} 答错，退回${penalty ? ` -${penalty}分` : ''}`)
    p.position = lastPos
    updatePlayerVisuals()
    nextPlayer()
  }

  function revealEvent(posIndex: number): void {
    const cell = boardCells.value[posIndex]
    cell.status = ''
    const p = players.value.find((pl) => pl.id === currentPlayer.value)
    if (!p) return

    if (cell.type === 'warp_win' || cell.type === 'freeze_spell') {
      executeEventEffect(cell, p)
      return
    }
    showChestModal(posIndex)
  }

  function showChestModal(posIndex: number): void {
    const p = players.value.find((p) => p.id === currentPlayer.value)
    if (!p) return

    SFX.magic()

    const pool = buildChestPool(
      players.value.map((pl) => pl.position),
      p.position,
      p.hasShield,
    )
    const chests = pickThreeChests(pool)

    chestPhase.value = 'pick'
    chestReward.value = null
    selectedChest.value = -1
    chestModal.chests = chests
    chestModal.show = true

    pendingChestCallback = () => {
      const chosen = chests[selectedChest.value]
      const cell = boardCells.value[posIndex]
      cell.eventClass = EVENT_CLASS[chosen.gameType as EventType] ?? ''
      cell.content = chosen.icon
      const overriddenCell = { ...cell, type: chosen.gameType }
      executeEventEffect(overriddenCell, p)
    }
  }

  function selectChest(index: number): void {
    if (chestPhase.value !== 'pick') return
    if (selectedChest.value >= 0) return
    selectedChest.value = index

    later(() => {
      chestPhase.value = 'opening'
      SFX.chestOpen()
    }, 600)
    later(() => {
      const chosen = chestModal.chests[index]
      chestReward.value =
        CHEST_REWARD_MAP[chosen.gameType] || CHEST_REWARD_MAP.empty
      chestPhase.value = 'reward'
    }, 2500)
  }

  function skipChestOpening(): void {
    if (chestPhase.value !== 'opening') return
    const chosen = chestModal.chests[selectedChest.value]
    chestReward.value =
      CHEST_REWARD_MAP[chosen.gameType] || CHEST_REWARD_MAP.empty
    chestPhase.value = 'reward'
  }

  function handleRewardContinue(): void {
    chestModal.show = false
    if (pendingChestCallback) {
      pendingChestCallback()
      pendingChestCallback = null
    }
  }

  function askShield(opts: {
    victim: Player
    title: string
    body: string
    useShieldText: string
    refuseText: string
    refuseClass: string
    onUseShield: () => void
    onRefuse: () => void
    onNoShield: () => void
  }): void {
    if (opts.victim.hasShield) {
      SFX.shield()
      showModal(opts.title, opts.body, [
        {
          text: opts.useShieldText,
          class: 'btn-green',
          action: () => {
            opts.victim.hasShield = false
            closeModal()
            SFX.shield()
            opts.onUseShield()
          },
        },
        {
          text: opts.refuseText,
          class: opts.refuseClass,
          action: () => {
            closeModal()
            opts.onRefuse()
          },
        },
      ])
    } else {
      opts.onNoShield()
    }
  }

  function pickOpponent(opts: {
    targets: Player[]
    title: string
    body: string
    onSelect: (target: Player) => void
    showCancel?: boolean
  }): void {
    if (opts.targets.length === 0) return
    const buttons = opts.targets.map((t) => ({
      text: `玩家 ${t.id}`,
      class: 'btn-blue',
      action: () => {
        closeModal()
        opts.onSelect(t)
      },
    }))
    if (opts.showCancel) {
      buttons.push({
        text: '<i class="fas fa-times"></i> 取消',
        class: 'btn-gray',
        action: () => {
          closeModal()
        },
      })
    }
    showModal(opts.title, opts.body, buttons)
  }

  function handleSingleAttack(victim: Player): void {
    askShield({
      victim,
      title: '<i class="fas fa-meteor"></i> 紧急防御',
      body: `<strong>玩家 ${victim.id}</strong> 遭到 <strong style="color:var(--ctp-red)">陨石术</strong>是否消耗护盾防御？`,
      useShieldText: '使用护盾 (无伤)',
      refuseText: '不使用 (后退)',
      refuseClass: 'btn-red',
      onUseShield: () => {
        addLog(`🛡️ P${victim.id} 护盾抵挡陨石`)
        updatePlayerVisuals()
        nextPlayer()
      },
      onRefuse: () => {
        victim.position = Math.max(0, victim.position - 2)
        updatePlayerVisuals()
        addLog(`☄️ P${victim.id} 被陨石击退 -2`)
        nextPlayer()
      },
      onNoShield: () => {
        SFX.wrong()
        victim.position = Math.max(0, victim.position - 2)
        updatePlayerVisuals()
        addLog(`☄️ P${victim.id} 被陨石击退 -2`)
        nextPlayer()
      },
    })
  }

  // Freeze spell — keep modal only for target selection and shield decision
  function handleFreezeSpellProcess() {
    const targets = getFreezeTargets(
      opponentsOf(currentPlayer.value),
      currentPlayer.value,
    )

    if (targets.length === 0) {
      addLog(`❄️ P${currentPlayer.value} 无对手可石化`)
      nextPlayer()
      return
    }

    pickOpponent({
      targets,
      title: '<i class="fas fa-snowflake"></i> 选择目标',
      body: '获得石化术！请选择一位玩家进行石化：',
      onSelect: (p) => {
        applyFreezeSpell(p)
      },
    })
  }

  function applyFreezeSpell(victim: Player) {
    askShield({
      victim,
      title: '<i class="fas fa-shield-alt"></i> 紧急防御',
      body: `<strong>玩家 ${victim.id}</strong> 被石化术锁定！是否消耗护盾抵挡？`,
      useShieldText: '使用护盾 (抵挡)',
      refuseText: '不使用 (接受石化)',
      refuseClass: 'btn-gray',
      onUseShield: () => {
        addLog(`🛡️ P${victim.id} 护盾抵挡石化术`)
        nextPlayer()
      },
      onRefuse: () => {
        victim.frozen = true
        addLog(`💀 P${victim.id} 被石化`)
        nextPlayer()
      },
      onNoShield: () => {
        SFX.wrong()
        victim.frozen = true
        addLog(`💀 P${victim.id} 被石化`)
        nextPlayer()
      },
    })
  }

  // executeEventEffect — no notification-only modals; effects fire immediately
  function executeEventEffect(cell: BoardCell, p: Player): void {
    cell.eventClass = EVENT_CLASS[cell.type as EventType] ?? ''
    switch (cell.type) {
      case 'empty':
        cell.content = 'fas fa-question'
        SFX.correct()
        addLog(`📦 P${p.id} 空宝箱`)
        nextPlayer()
        break

      case 'shield':
        SFX.shield()
        cell.content = 'fas fa-shield-alt'
        addLog(`🛡️ P${p.id} 获得护盾`)
        p.hasShield = true
        nextPlayer()
        break

      case 'lucky':
        cell.content = 'fas fa-gem'
        SFX.correct()
        p.coins += 2
        addLog(`✨ P${p.id} 幸运 +2格 +2金币`)
        simpleMove(2, true)
        break

      case 'warp_win': {
        cell.content = 'fas fa-rocket'
        const othersPos = players.value
          .filter((pl) => pl.id !== p.id)
          .map((pl) => pl.position)
        const leader =
          othersPos.length > 0 ? Math.max(...othersPos) : p.position
        const target = computeWarpTarget(
          p.position,
          othersPos,
          PATH_MAP.length - 1,
        )

        if (p.position < leader - 2) {
          SFX.win()
          addLog(`🚀 P${p.id} 火箭追赶至第 ${target + 1} 格`)
        } else {
          SFX.correct()
          addLog(`🚀 P${p.id} 火箭推进 +${target - p.position}格`)
        }
        p.position = target
        updatePlayerVisuals()
        if (target === PATH_MAP.length - 1) {
          handleWin(p.id)
          return
        }
        nextPlayer()
        break
      }

      case 'bad':
        cell.content = 'fas fa-bomb'
        askShield({
          victim: p,
          title: '<i class="fas fa-bomb"></i> 魔法陷阱触发',
          body: `<strong>玩家 ${p.id}</strong> 触发了 <strong style="color:var(--ctp-red)">魔法陷阱</strong>是否消耗护盾防御？`,
          useShieldText: '使用护盾 (无伤)',
          refuseText: '不使用 (后退)',
          refuseClass: 'btn-red',
          onUseShield: () => {
            addLog(`🛡️ P${p.id} 护盾挡陷阱`)
            nextPlayer()
          },
          onRefuse: () => {
            p.justHitTrap = true
            addLog(`💣 P${p.id} 触发陷阱 -2格`)
            simpleMove(-2, true)
          },
          onNoShield: () => {
            SFX.wrong()
            addLog(`💣 P${p.id} 触发陷阱 -2格`)
            p.justHitTrap = true
            simpleMove(-2, true)
          },
        })
        break

      case 'freeze':
        cell.content = 'fas fa-skull'
        askShield({
          victim: p,
          title: '<i class="fas fa-skull"></i> 石化诅咒触发',
          body: `<strong>玩家 ${p.id}</strong> 触发了 <strong style="color:var(--ctp-blue)">石化诅咒</strong>是否消耗护盾防御？`,
          useShieldText: '使用护盾 (抵挡)',
          refuseText: '不使用 (接受石化)',
          refuseClass: 'btn-gray',
          onUseShield: () => {
            addLog(`🛡️ P${p.id} 护盾挡石化`)
            nextPlayer()
          },
          onRefuse: () => {
            p.frozen = true
            addLog(`💀 P${p.id} 被石化`)
            nextPlayer()
          },
          onNoShield: () => {
            SFX.wrong()
            addLog(`💀 P${p.id} 被石化`)
            p.frozen = true
            nextPlayer()
          },
        })
        break

      case 'again':
        p.coins += 1
        if (extraTurnThisRound.value) {
          cell.content = 'fas fa-gem'
          SFX.correct()
          addLog(`✨ P${p.id} 魔力溢出(连锁) +2格 +1金币`)
          simpleMove(2, true)
        } else {
          extraTurnThisRound.value = true
          cell.content = 'fas fa-bolt'
          SFX.magic()
          addLog(`⚡ P${p.id} 获得额外回合 +1金币`)
          isTurnProcessing.value = false
          diceMsg.value = '获得额外回合！请再次投掷'
        }
        break

      case 'attack': {
        cell.content = 'fas fa-meteor'
        const others = opponentsOf(currentPlayer.value)

        if (others.length === 0) {
          addLog(`☄️ P${p.id} 无对手可攻击`)
          nextPlayer()
          break
        }

        const attackTarget = [...others].sort(
          (a, b) => b.position - a.position,
        )[0]

        addLog(`☄️ P${p.id} → P${attackTarget.id} 陨石`)
        handleSingleAttack(attackTarget)
        break
      }

      case 'freeze_spell':
        cell.content = 'fas fa-snowflake'
        handleFreezeSpellProcess()
        break
    }
  }

  function simpleMove(steps: number, endTurn: boolean): void {
    const p = players.value.find((p) => p.id === currentPlayer.value)
    if (!p) return
    // 位移类奖励只改位置不结算落点事件，避免连锁触发
    let t = p.position + steps
    if (t < 0) t = 0
    if (t >= PATH_MAP.length - 1) t = PATH_MAP.length - 1
    p.position = t
    updatePlayerVisuals()

    if (t === PATH_MAP.length - 1) {
      handleWin(currentPlayer.value)
      return
    }
    if (endTurn) nextPlayer()
  }

  function showEventModal(
    title: string,
    msg: string,
    callback: () => void,
  ): void {
    showModal(title, msg, [
      {
        text: '确定',
        class: 'btn-blue',
        action: () => {
          closeModal()
          callback()
        },
      },
    ])
  }

  function nextPlayer(): void {
    abortFlows()
    extraTurnThisRound.value = false
    currentPlayer.value++
    if (currentPlayer.value > playerCount.value) currentPlayer.value = 1
    isTurnProcessing.value = false
    diceMsg.value = '点击骰子开始'
  }

  function openShop(): void {
    if (!canOpenShop.value) return
    showShop.value = true
  }

  function closeShop(): void {
    showShop.value = false
  }

  const shopOpponents = computed(() => opponentsOf(currentPlayer.value))
  const freezeTargets = computed(() =>
    shopOpponents.value.filter((player) => !player.frozen),
  )

  function shopItemAvailable(item: ShopItem): boolean {
    const player = players.value.find((p) => p.id === currentPlayer.value)
    const targets = item.id === 'freeze' ? freezeTargets.value : shopOpponents.value
    return !!player && canBuyItem(item, player, targets)
  }

  function buyShopItem(itemId: ShopItem['id']): void {
    const p = players.value.find((pl) => pl.id === currentPlayer.value)
    if (!p) return
    const item = SHOP_ITEMS.find((s) => s.id === itemId)
    if (!item) return
    if (!shopItemAvailable(item)) return

    if (itemId === 'reroll') {
      p.coins -= item.cost
      p.canReroll = true
      addLog(`🛒 P${p.id} 购买再投一次 -${item.cost}金币`)
      closeShop()
      return
    }

    if (itemId === 'shield') {
      p.coins -= item.cost
      p.hasShield = true
      SFX.shield()
      addLog(`🛒 P${p.id} 购买护盾 -${item.cost}金币`)
      closeShop()
      return
    }

    if (itemId === 'freeze') {
      const targets = freezeTargets.value
      if (targets.length === 0) return
      closeShop()
      pickOpponent({
        targets,
        title: '<i class="fas fa-snowflake"></i> 选择石化目标',
        body: `<div style="color:var(--ctp-overlay1);font-size:1rem">花费 ${item.cost} 金币石化一名对手`,
        showCancel: true,
        onSelect: (t) => {
          p.coins -= item.cost
          addLog(`🛒 P${p.id} 购买寒冰锁链 → P${t.id}`)
          shopApplyFreeze(t)
        },
      })
    }

    if (itemId === 'swap') {
      const targets = opponentsOf(p.id)
      closeShop()
      pickOpponent({
        targets,
        title: '<i class="fas fa-people-arrows"></i> 选择交换目标',
        body: `<div style="color:var(--ctp-overlay1);font-size:1rem">花费 ${item.cost} 金币与一名对手交换位置</div>`,
        showCancel: true,
        onSelect: (t) => {
          p.coins -= item.cost
          const tmp = p.position
          p.position = t.position
          t.position = tmp
          updatePlayerVisuals()
          addLog(`🔄 P${p.id} 与 P${t.id} 交换位置`)
          if (p.position === PATH_MAP.length - 1) {
            handleWin(p.id)
          }
        },
      })
    }

    if (itemId === 'push') {
      const targets = opponentsOf(p.id)
      closeShop()
      pickOpponent({
        targets,
        title: '<i class="fas fa-arrow-left"></i> 选择击退目标',
        body: `<div style="color:var(--ctp-overlay1);font-size:1rem">花费 ${item.cost} 金币让一名对手后退 2 格</div>`,
        showCancel: true,
        onSelect: (t) => {
          p.coins -= item.cost
          addLog(`🛒 P${p.id} 购买击退术 → P${t.id}`)
          shopApplyPush(t)
        },
      })
    }
  }

  function shopApplyFreeze(victim: Player): void {
    askShield({
      victim,
      title: '<i class="fas fa-shield-alt"></i> 紧急防御',
      body: `<strong>玩家 ${victim.id}</strong> 被寒冰锁链锁定！是否消耗护盾抵挡？`,
      useShieldText: '使用护盾 (抵挡)',
      refuseText: '不使用 (接受石化)',
      refuseClass: 'btn-gray',
      onUseShield: () => {
        addLog(`🛡️ P${victim.id} 护盾抵挡寒冰锁链`)
      },
      onRefuse: () => {
        victim.frozen = true
        addLog(`💀 P${victim.id} 被石化`)
      },
      onNoShield: () => {
        SFX.wrong()
        victim.frozen = true
        addLog(`💀 P${victim.id} 被石化`)
      },
    })
  }

  function shopApplyPush(victim: Player): void {
    askShield({
      victim,
      title: '<i class="fas fa-shield-alt"></i> 紧急防御',
      body: `<strong>玩家 ${victim.id}</strong> 被击退术锁定！是否消耗护盾抵挡？`,
      useShieldText: '使用护盾 (无伤)',
      refuseText: '不使用 (后退)',
      refuseClass: 'btn-red',
      onUseShield: () => {
        addLog(`🛡️ P${victim.id} 护盾抵挡击退术`)
      },
      onRefuse: () => {
        victim.position = Math.max(0, victim.position - 2)
        updatePlayerVisuals()
        addLog(`☄️ P${victim.id} 被击退 -2`)
      },
      onNoShield: () => {
        SFX.wrong()
        victim.position = Math.max(0, victim.position - 2)
        updatePlayerVisuals()
        addLog(`☄️ P${victim.id} 被击退 -2`)
      },
    })
  }

  // title/body/button.text 均为原始 HTML，用户输入必须先经 escapeHtml/sanitizeError 转义
  function showModal(
    title: string,
    htmlContent: string,
    buttons: ModalButton[],
  ): void {
    gameModal.title = title
    gameModal.body = htmlContent
    gameModal.buttons = buttons
    gameModal.show = true
  }

  function startTimer(onTimeout: () => void): void {
    stopTimer()
    const seconds = clampTimerSeconds(currentGroup.value?.timerSeconds)
    timerDeadline = Date.now() + seconds * 1000
    timerValue.value = seconds * 1000
    isTimerActive.value = true
    timerInterval = repeat(() => {
      timerValue.value = Math.max(0, timerDeadline - Date.now())
      if (timerValue.value <= 0) {
        stopTimer()
        onTimeout()
      }
    }, 100)
  }

  function stopTimer(): void {
    if (timerInterval !== null) {
      cancelRepeat(timerInterval)
      timerInterval = null
    }
    isTimerActive.value = false
  }

  function closeModal(): void {
    gameModal.show = false
    stopTimer()
    cancelSpeech()
  }

  // --- Group & Question Management ---
  function loadData(): void {
    questionGroups.value = loadGroups(
      localStorage.getItem(STORAGE_KEY),
      localStorage.getItem('magicQuestions_v4'),
    )
    currentGroupId.value = questionGroups.value[0].id
    saveData()
  }

  function saveData(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(questionGroups.value))
  }

  interface GameStateData {
    players: Player[]
    currentPlayer: number
    playerCount: number
    gameActive: boolean
    extraTurnThisRound: boolean
    lastDiceResult: number | null
    totalRolls: number
    questionUseCount: Array<[string, number]>
    boardCells: BoardCell[]
    gameLog: string[]
    currentGroupId: string
  }

  function saveGameState(): void {
    // A pending roll can only resume from its pre-roll checkpoint.
    if (isTurnProcessing.value && gameActive.value) return
    const data: GameStateData = {
      players: JSON.parse(JSON.stringify(players.value)),
      currentPlayer: currentPlayer.value,
      playerCount: playerCount.value,
      gameActive: gameActive.value,
      extraTurnThisRound: extraTurnThisRound.value,
      lastDiceResult: lastDiceResult.value,
      totalRolls: totalRolls.value,
      questionUseCount: Array.from(questionUseCount.value.entries()),
      boardCells: JSON.parse(JSON.stringify(boardCells.value)),
      gameLog: [...gameLog.value],
      currentGroupId: currentGroupId.value,
    }
    localStorage.setItem(GAME_STATE_KEY, JSON.stringify(data))
  }

  function restoreGameState(): boolean {
    const raw = localStorage.getItem(GAME_STATE_KEY)
    if (!raw) return false
    try {
      const d = JSON.parse(raw) as GameStateData
      if (!Array.isArray(d.players) || !Array.isArray(d.boardCells)) {
        return false
      }
      players.value = d.players.map((p) => ({ ...p, style: {} }))
      currentPlayer.value = d.currentPlayer
      playerCount.value = d.playerCount
      gameActive.value = d.gameActive
      extraTurnThisRound.value = d.extraTurnThisRound
      lastDiceResult.value = d.lastDiceResult
      totalRolls.value = d.totalRolls
      boardCells.value = d.boardCells
      gameLog.value = d.gameLog
      if (questionGroups.value.some((g) => g.id === d.currentGroupId)) {
        currentGroupId.value = d.currentGroupId
        questionUseCount.value = new Map(d.questionUseCount)
      }
      return true
    } catch {
      return false
    }
  }

  let saveTimer: number | null = null

  watch(
    questionGroups,
    () => {
      if (saveTimer !== null) window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        saveTimer = null
        saveData()
      }, 300)
    },
    { deep: true },
  )

  let gameStateTimer: number | null = null

  watch(
    [
      players,
      currentPlayer,
      playerCount,
      gameActive,
      isTurnProcessing,
      extraTurnThisRound,
      lastDiceResult,
      totalRolls,
      questionUseCount,
      boardCells,
      gameLog,
      currentGroupId,
    ],
    () => {
      if (gameStateTimer !== null) window.clearTimeout(gameStateTimer)
      gameStateTimer = window.setTimeout(() => {
        gameStateTimer = null
        saveGameState()
      }, 500)
    },
    { deep: true },
  )

  function createGroup(): void {
    const newGroup: QuestionGroup = {
      id: nextLocalId(),
      name: `新分组 ${questionGroups.value.length + 1}`,
      questions: [],
      timerSeconds: DEFAULT_TIMER_SECONDS,
    }
    questionGroups.value.push(newGroup)
    currentGroupId.value = newGroup.id
  }

  function deleteGroup(id: string): void {
    if (questionGroups.value.length <= 1) {
      message('至少保留一个分组！', { title: '魔法大富翁' })
      return
    }
    groupToDeleteId.value = id
    showDeleteGroupConfirm.value = true
  }

  function confirmDeleteGroup(): void {
    if (groupToDeleteId.value) {
      questionGroups.value = questionGroups.value.filter(
        (g) => g.id !== groupToDeleteId.value,
      )
      if (currentGroupId.value === groupToDeleteId.value) {
        currentGroupId.value = questionGroups.value[0].id
      }
    }
    showDeleteGroupConfirm.value = false
    groupToDeleteId.value = null
  }

  function addQuestion(): void {
    if (!currentGroup.value) return
    currentGroup.value.questions.push({
      id: nextLocalId(),
      q: '',
      a: '',
      difficulty: 1,
    })
  }

  function removeQuestion(index: number): void {
    if (!currentGroup.value) return
    currentGroup.value.questions.splice(index, 1)
  }

  function showFileResult(
    action: '导入' | '导出',
    msg: string,
    ok: boolean,
  ): void {
    const icon = ok ? 'fas fa-check-circle' : 'fas fa-exclamation-circle'
    showModal(`<i class="${icon}"></i> ${action}${ok ? '成功' : '失败'}`, msg, [
      { text: '确定', class: 'btn-blue', action: closeModal },
    ])
  }

  async function exportGroups(): Promise<void> {
    const ts = new Date().toISOString().slice(0, 10)
    const data = JSON.stringify(questionGroups.value, null, 2)
    try {
      const path = await save({
        defaultPath: `millionaire-questions-${ts}.json`,
      })
      if (path) {
        await writeTextFile(path, data)
        showFileResult('导出', '题库已导出到所选文件', true)
      }
    } catch (err) {
      showFileResult('导出', sanitizeError(String(err)), false)
    }
  }

  function importGroups(): void {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result))
          const { groups, added } = normalizeImportedGroups(parsed)
          questionGroups.value.push(...groups)
          if (added > 0) {
            currentGroupId.value =
              questionGroups.value[questionGroups.value.length - 1].id
            showFileResult('导入', `成功导入 ${added} 个分组`, true)
          } else {
            showFileResult('导入', '文件格式不正确', false)
          }
        } catch (err) {
          showFileResult(
            '导入',
            '解析失败：' + sanitizeError((err as Error).message),
            false,
          )
        }
      }
      reader.readAsText(file)
    }
    input.click()
  }

  function handleKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return
    }
    if (e.key === 'Escape') {
      if (showSettings.value) showSettings.value = false
      else if (showShop.value) closeShop()
      else if (showDeleteGroupConfirm.value)
        showDeleteGroupConfirm.value = false
      return
    }
    if (e.key === 'Tab' && isOverlayOpen.value) {
      trapFocus(e)
      return
    }

    if (chestModal.show && chestPhase.value === 'pick') {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        e.preventDefault()
        selectChest(parseInt(e.key, 10) - 1)
      }
      return
    }

    if (gameModal.show) {
      if (e.key === 'Enter' && gameModal.buttons.length === 1) {
        e.preventDefault()
        gameModal.buttons[0].action?.()
      }
      return
    }

    if (isOverlayOpen.value) return

    if (target?.tagName === 'BUTTON') return

    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault()
      rollDice()
    } else if (e.key.toLowerCase() === 'u') {
      e.preventDefault()
      undo()
    }
  }

  function trapFocus(e: KeyboardEvent): void {
    const modal = document.querySelector<HTMLElement>(
      '.millionaire-container .modal.show',
    )
    if (!modal) return
    const focusables = modal.querySelectorAll<HTMLElement>(
      'button, input, [tabindex]:not([tabindex="-1"])',
    )
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === modal)) {
      e.preventDefault()
      last?.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first?.focus()
    }
  }

  watch(isOverlayOpen, async (open) => {
    if (!open) return
    await nextTick()
    document
      .querySelector<HTMLElement>('.millionaire-container .modal.show')
      ?.focus()
  })

  onMounted(() => {
    document.body.style.overflow = 'hidden'
    document.body.style.overscrollBehavior = 'none'
    loadData()
    if (!restoreGameState()) {
      resetGame()
    } else {
      isRolling.value = false
      diceMsg.value = '点击骰子开始'
      nextTick(updatePlayerVisuals)
    }
    window.addEventListener('resize', updatePlayerVisuals)
    window.addEventListener('keydown', handleKey)
  })

  onUnmounted(() => {
    disposed = true
    abortFlows()
    if (saveTimer !== null) {
      window.clearTimeout(saveTimer)
      saveTimer = null
      saveData()
    }
    if (gameStateTimer !== null) {
      window.clearTimeout(gameStateTimer)
      gameStateTimer = null
    }
    saveGameState()
    window.removeEventListener('resize', updatePlayerVisuals)
    window.removeEventListener('keydown', handleKey)
    document.body.style.overflow = ''
    document.body.style.overscrollBehavior = ''
    close()
  })

  return {
    boardCells,
    cellRefs,
    players,
    currentPlayer,
    diceMsg,
    isRolling,
    diceStyle,
    showSettings,
    gameModal,
    chestModal,
    chestPhase,
    chestReward,
    selectedChest,
    selectChest,
    handleRewardContinue,
    skipChestOpening,
    showDeleteGroupConfirm,
    questionGroups,
    currentGroupId,
    currentGroup,
    confirmReset,
    undo,
    canUndo,
    confirmChangePlayerCount,
    rollDice,
    getPlayerIcon,
    createGroup,
    deleteGroup,
    confirmDeleteGroup,
    addQuestion,
    removeQuestion,
    exportGroups,
    importGroups,
    soundEnabled,
    toggleSound,
    teamMode,
    toggleTeamMode,
    teamOf,
    teamColor,
    teamScores,
    turnFlowPrompt,
    TURN_FLOW_STEPS,
    isTimerActive,
    formattedTime,
    isCurrentPlayerFrozen,
    gameLog,
    SHOP_ITEMS,
    showShop,
    canOpenShop,
    openShop,
    closeShop,
    buyShopItem,
    shopItemAvailable,
    freezeTargets,
  }
}
