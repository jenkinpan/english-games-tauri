<template>
  <div class="millionaire-container">
    <DragBar />
    <div class="container">
      <header class="rounded-xl">
        <div class="header-left">
          <BackHomeButton variant="inline" />
          <div class="divider-vertical"></div>
          <h1><i class="fas fa-hat-wizard"></i> 魔法大富翁：巅峰对决</h1>
        </div>

        <div class="header-right">
          <button
            class="btn btn-blue btn-sm"
            @click="toggleSound"
            :title="soundEnabled ? '点击静音' : '点击开启声音'"
          >
            <i
              :class="soundEnabled ? 'fas fa-volume-up' : 'fas fa-volume-mute'"
            ></i>
            {{ soundEnabled ? '声音' : '静音' }}
          </button>
          <button
            class="btn btn-sm"
            :class="teamMode ? 'btn-green' : 'btn-gray'"
            :disabled="players.length !== 4"
            :style="{ opacity: players.length === 4 ? 1 : 0.45 }"
            @click="toggleTeamMode"
            :title="
              players.length === 4 ? '2v2 战队模式' : '战队模式需 4 名玩家'
            "
          >
            <i class="fas fa-users"></i>
            {{ teamMode ? '战队模式' : '个人模式' }}
          </button>
          <button
            class="btn btn-yellow btn-sm"
            :disabled="!canUndo"
            :style="{ opacity: canUndo ? 1 : 0.45 }"
            @click="undo"
            title="撤销上一次掷骰 (U)"
          >
            <i class="fas fa-undo"></i> 撤销
          </button>
          <button
            class="btn btn-peach btn-sm"
            :disabled="!canOpenShop"
            :style="{ opacity: canOpenShop ? 1 : 0.45 }"
            @click="openShop"
            title="魔法商店：消耗金币购买道具"
          >
            <i class="fas fa-store"></i> 商店
          </button>
          <button class="btn btn-mauve btn-sm" @click="showSettings = true">
            <i class="fas fa-book"></i> 题库管理
          </button>
          <button class="btn btn-red btn-sm" @click="confirmReset">
            <i class="fas fa-redo"></i> 重置
          </button>
        </div>
      </header>

      <div class="game-container">
        <div class="board-container">
          <div class="board">
            <div
              v-for="(cell, index) in boardCells"
              :key="index"
              :ref="
                (el) => {
                  if (el) cellRefs[index] = el
                }
              "
              :class="['cell', cell.status, cell.eventClass]"
              :style="{ gridRow: cell.r, gridColumn: cell.c }"
            >
              <i
                v-if="
                  typeof cell.content === 'string' &&
                  cell.content.startsWith('fas')
                "
                :class="cell.content"
              ></i>
              <span v-else>{{ cell.content }}</span>
            </div>

            <div
              v-for="player in players"
              :key="player.id"
              :class="[
                'player-token',
                'p' + player.id,
                { frozen: player.frozen, current: player.id === currentPlayer },
              ]"
              :style="player.style"
            >
              <div class="token-body">
                <i :class="getPlayerIcon(player.id)"></i>
                <span class="token-base"></span>
              </div>
            </div>
          </div>
        </div>

        <div class="control-panel">
          <div class="panel-box">
            <h2 class="panel-title"><i class="fas fa-users"></i> 魔法小队</h2>

            <div
              class="turn-flow-card"
              :class="'turn-flow-card--' + turnFlowPrompt.tone"
            >
              <div class="turn-flow-main">
                <div class="turn-flow-icon">
                  <i :class="turnFlowPrompt.icon"></i>
                </div>
                <div class="turn-flow-copy">
                  <div class="turn-flow-title">{{ turnFlowPrompt.title }}</div>
                  <div class="turn-flow-action">
                    {{ turnFlowPrompt.action }}
                  </div>
                  <div class="turn-flow-detail">
                    {{ turnFlowPrompt.detail }}
                  </div>
                </div>
              </div>
              <div class="turn-flow-steps" aria-label="当前回合流程">
                <div
                  v-for="(step, idx) in TURN_FLOW_STEPS"
                  :key="step"
                  class="turn-flow-step"
                  :class="{
                    active: idx === turnFlowPrompt.stepIndex,
                    done: idx < turnFlowPrompt.stepIndex,
                  }"
                >
                  <span class="turn-flow-dot">{{ idx + 1 }}</span>
                  <span class="turn-flow-step-label">{{ step }}</span>
                </div>
              </div>
            </div>

            <div
              style="
                display: flex;
                gap: 10px;
                justify-content: center;
                margin-bottom: 10px;
              "
            >
              <button
                class="btn btn-green"
                @click="confirmChangePlayerCount(1)"
                title="增加玩家"
                style="width: auto"
              >
                <i class="fas fa-plus"></i>
              </button>
              <button
                class="btn btn-red"
                @click="confirmChangePlayerCount(-1)"
                title="减少玩家"
                style="width: auto"
              >
                <i class="fas fa-minus"></i>
              </button>
            </div>
            <div
              v-if="teamMode && players.length === 4"
              style="
                display: flex;
                justify-content: space-around;
                margin-bottom: 8px;
                padding: 6px 8px;
                border-radius: 8px;
                background: var(--ctp-surface0);
                font-size: 0.85rem;
                font-weight: bold;
              "
            >
              <span style="color: var(--ctp-red)">
                <i class="fas fa-flag"></i> 战队A: {{ teamScores.A }}
              </span>
              <span style="color: var(--ctp-blue)">
                <i class="fas fa-flag"></i> 战队B: {{ teamScores.B }}
              </span>
            </div>
            <div class="player-list">
              <div
                v-for="p in players"
                :key="p.id"
                :class="[
                  'player-row',
                  {
                    active: p.id === currentPlayer,
                    'frozen-row': p.frozen,
                  },
                ]"
              >
                <span
                  style="font-size: 1.2rem; width: 25px; text-align: center"
                >
                  <i
                    v-if="p.id === currentPlayer"
                    class="fas fa-hand-point-right"
                    style="color: var(--ctp-yellow)"
                  ></i>
                </span>
                <div class="player-info">
                  <span :class="['mini-icon', 'p' + p.id]">
                    <i :class="getPlayerIcon(p.id)"></i>
                  </span>
                  <b>玩家 {{ p.id }}</b>
                  <span
                    v-if="teamMode && players.length === 4"
                    :style="{
                      marginLeft: '6px',
                      fontSize: '0.75rem',
                      padding: '1px 6px',
                      borderRadius: '6px',
                      background: `color-mix(in srgb,${teamColor(p.id)} 25%,var(--ctp-surface0))`,
                      color: teamColor(p.id),
                    }"
                  >
                    队{{ teamOf(p.id) }}
                  </span>
                  <i
                    v-if="p.hasShield"
                    class="fas fa-shield-alt"
                    style="
                      color: var(--ctp-sapphire);
                      margin-left: 8px;
                      font-size: 0.9rem;
                    "
                    title="护盾保护中"
                  ></i>
                  <i
                    v-if="p.canReroll"
                    class="fas fa-redo"
                    style="
                      color: var(--ctp-yellow);
                      margin-left: 6px;
                      font-size: 0.85rem;
                    "
                    title="持有再投一次"
                  ></i>
                </div>
                <span
                  style="
                    margin-left: auto;
                    font-size: 0.85rem;
                    color: var(--ctp-subtext1);
                    display: flex;
                    flex-direction: column;
                    align-items: flex-end;
                    line-height: 1.2;
                  "
                >
                  <span style="color: var(--ctp-yellow); font-weight: bold">
                    <i class="fas fa-trophy"></i> {{ p.score }}
                  </span>
                  <span style="color: var(--ctp-peach); font-weight: bold">
                    <i class="fas fa-coins"></i> {{ p.coins }}
                  </span>
                  <span v-if="p.frozen" style="color: var(--ctp-blue)">
                    <i class="fas fa-skull"></i> 石化
                  </span>
                  <span v-else>格: {{ p.position }}</span>
                </span>
              </div>
            </div>
          </div>

          <div class="panel-box">
            <h2 class="panel-title">
              <i class="fas fa-dice-d20"></i> 命运骰子
            </h2>

            <div v-if="isCurrentPlayerFrozen" class="frozen-turn-banner">
              <i class="fas fa-skull"></i>
              玩家 {{ currentPlayer }} 石化中，本回合将跳过
            </div>

            <div class="scene" @click="rollDice">
              <div
                class="cube"
                :class="{ rolling: isRolling }"
                :style="diceStyle"
              >
                <div class="cube__face cube__face--1">1</div>
                <div class="cube__face cube__face--2">2</div>
                <div class="cube__face cube__face--3">3</div>
                <div class="cube__face cube__face--4">4</div>
                <div class="cube__face cube__face--5">5</div>
                <div class="cube__face cube__face--6">6</div>
              </div>
            </div>
            <p
              style="
                text-align: center;
                color: var(--ctp-subtext1);
                font-size: 0.9rem;
              "
            >
              {{ diceMsg }}
            </p>
          </div>

          <div class="panel-box log-panel-box">
            <h2 class="panel-title"><i class="fas fa-scroll"></i> 战报</h2>
            <div class="event-log" role="log" aria-live="polite">
              <div
                v-if="gameLog.length === 0"
                style="
                  text-align: center;
                  color: var(--ctp-overlay0);
                  font-size: 0.85rem;
                  margin-top: 8px;
                "
              >
                暂无记录
              </div>
              <div
                v-for="(entry, idx) in gameLog"
                :key="idx"
                class="log-entry"
                :class="{ 'log-entry-latest': idx === 0 }"
              >
                {{ entry }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ──────────── 题库管理 ──────────── -->
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :class="{ show: showSettings }"
    >
      <div class="modal-content" style="max-width: 900px; height: 600px">
        <h2 style="color: var(--ctp-mauve); margin-bottom: 20px">
          <i class="fas fa-book-reader"></i> 题库管理系统
        </h2>

        <div class="settings-layout">
          <div class="settings-sidebar">
            <div class="sidebar-header">
              <span>我的题库</span>
              <div style="display: flex; gap: 4px">
                <button
                  class="btn btn-blue"
                  style="width: auto; padding: 4px 8px; font-size: 0.8rem"
                  @click="exportGroups"
                  title="导出全部题库为 JSON"
                >
                  <i class="fas fa-file-export"></i>
                </button>
                <button
                  class="btn btn-yellow"
                  style="width: auto; padding: 4px 8px; font-size: 0.8rem"
                  @click="importGroups"
                  title="从 JSON 导入题库"
                >
                  <i class="fas fa-file-import"></i>
                </button>
                <button
                  class="btn btn-green"
                  style="width: auto; padding: 4px 8px; font-size: 0.8rem"
                  @click="createGroup"
                >
                  <i class="fas fa-plus"></i>
                </button>
              </div>
            </div>
            <div class="group-list">
              <div
                v-for="g in questionGroups"
                :key="g.id"
                class="group-item"
                :class="{ active: currentGroupId === g.id }"
                @click="currentGroupId = g.id"
              >
                <span class="group-name-display">{{ g.name }}</span>
                <div
                  v-if="currentGroupId === g.id"
                  style="display: flex; gap: 5px"
                >
                  <i
                    class="fas fa-trash trash-icon"
                    @click.stop="deleteGroup(g.id)"
                    title="删除分组"
                  ></i>
                </div>
              </div>
            </div>
          </div>

          <div class="settings-main" v-if="currentGroup">
            <div class="questions-header">
              <div
                style="flex: 1; display: flex; align-items: center; gap: 15px"
              >
                <input
                  type="text"
                  v-model="currentGroup.name"
                  class="group-name-edit-input"
                  placeholder="分组名称"
                />
                <span
                  style="
                    color: var(--ctp-overlay1);
                    font-size: 0.9rem;
                    font-weight: bold;
                    white-space: nowrap;
                  "
                >
                  {{ currentGroup.questions.length }} 题
                </span>
                <label
                  style="
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    color: var(--ctp-overlay1);
                    font-size: 0.85rem;
                    white-space: nowrap;
                  "
                  title="本分组每题答题时限"
                >
                  <i class="fas fa-stopwatch"></i>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    v-model.number="currentGroup.timerSeconds"
                    style="
                      width: 60px;
                      padding: 4px 6px;
                      border-radius: 6px;
                      border: 1px solid var(--ctp-surface2);
                      background: var(--ctp-surface0);
                      color: var(--ctp-text);
                      font-size: 0.85rem;
                    "
                  />
                  秒
                </label>
              </div>
              <button
                class="btn btn-green"
                style="width: auto"
                @click="addQuestion"
              >
                <i class="fas fa-plus"></i> 添加题目
              </button>
            </div>

            <div class="questions-list">
              <div
                v-if="currentGroup.questions.length === 0"
                style="
                  text-align: center;
                  color: var(--ctp-overlay1);
                  margin-top: 50px;
                "
              >
                暂无题目，点击右上角添加
              </div>
              <div
                v-for="(q, idx) in currentGroup.questions"
                :key="q.id"
                class="question-row"
              >
                <span
                  style="
                    font-weight: bold;
                    color: var(--ctp-overlay1);
                    padding-top: 5px;
                  "
                >
                  {{ idx + 1 }}.
                </span>
                <input v-model="q.q" class="inp-q" placeholder="输入题目..." />
                <input v-model="q.a" class="inp-a" placeholder="输入答案..." />
                <div
                  style="
                    display: flex;
                    gap: 2px;
                    align-items: center;
                    padding: 0 4px;
                  "
                  title="题目难度 (影响积分)"
                >
                  <i
                    v-for="n in 3"
                    :key="n"
                    :class="
                      n <= (q.difficulty || 1) ? 'fas fa-star' : 'far fa-star'
                    "
                    :style="{
                      cursor: 'pointer',
                      fontSize: '0.95rem',
                      color:
                        n <= (q.difficulty || 1)
                          ? 'var(--ctp-yellow)'
                          : 'var(--ctp-overlay0)',
                    }"
                    @click="q.difficulty = n"
                  ></i>
                </div>
                <button
                  class="btn btn-red"
                  style="width: auto; padding: 5px 10px"
                  @click="removeQuestion(idx)"
                >
                  <i class="fas fa-times"></i>
                </button>
              </div>
            </div>
          </div>
          <div
            class="settings-main"
            v-else
            style="
              justify-content: center;
              align-items: center;
              color: var(--ctp-overlay1);
            "
          >
            请在左侧选择一个分组
          </div>
        </div>

        <div style="margin-top: 20px; display: flex; justify-content: flex-end">
          <button
            class="btn btn-blue"
            style="width: auto"
            @click="showSettings = false"
          >
            <i class="fas fa-check"></i> 完成设置
          </button>
        </div>
      </div>
    </div>

    <!-- ──────────── 魔法商店 ──────────── -->
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :class="{ show: showShop }"
    >
      <div class="modal-content shop-modal">
        <div class="shop-header">
          <h2><i class="fas fa-store"></i> 魔法商店</h2>
          <div class="shop-coins">
            <i class="fas fa-coins"></i>
            <strong>{{
              players.find((p) => p.id === currentPlayer)?.coins ?? 0
            }}</strong>
            <span>金币</span>
          </div>
        </div>
        <p class="shop-subtitle">
          玩家 {{ currentPlayer }} 的回合 · 答对题目 (难度×3) 即可获得金币
        </p>

        <div class="shop-grid">
          <div
            v-for="item in SHOP_ITEMS"
            :key="item.id"
            class="shop-item"
            :class="{
              affordable:
                (players.find((p) => p.id === currentPlayer)?.coins ?? 0) >=
                  item.cost &&
                !(
                  item.id === 'shield' &&
                  players.find((p) => p.id === currentPlayer)?.hasShield
                ) &&
                !(
                  item.id === 'reroll' &&
                  players.find((p) => p.id === currentPlayer)?.canReroll
                ) &&
                !(
                  item.id === 'freeze' &&
                  players.filter((p) => p.id !== currentPlayer && !p.frozen)
                    .length === 0
                ),
            }"
            :style="{ '--item-color': item.color }"
            @click="buyShopItem(item.id)"
          >
            <div class="shop-item-icon">
              <i :class="item.icon"></i>
            </div>
            <div class="shop-item-name">{{ item.name }}</div>
            <div class="shop-item-desc">{{ item.desc }}</div>
            <div class="shop-item-cost">
              <i class="fas fa-coins"></i> {{ item.cost }}
            </div>
            <div
              v-if="
                item.id === 'shield' &&
                players.find((p) => p.id === currentPlayer)?.hasShield
              "
              class="shop-item-locked"
            >
              已持有护盾
            </div>
            <div
              v-else-if="
                item.id === 'reroll' &&
                players.find((p) => p.id === currentPlayer)?.canReroll
              "
              class="shop-item-locked"
            >
              已持有再投
            </div>
            <div
              v-else-if="
                item.id === 'freeze' &&
                players.filter((p) => p.id !== currentPlayer && !p.frozen)
                  .length === 0
              "
              class="shop-item-locked"
            >
              无可选目标
            </div>
            <div
              v-else-if="
                (players.find((p) => p.id === currentPlayer)?.coins ?? 0) <
                item.cost
              "
              class="shop-item-locked"
            >
              金币不足
            </div>
          </div>
        </div>

        <div style="display: flex; justify-content: center; margin-top: 20px">
          <button class="btn btn-gray" style="width: auto" @click="closeShop">
            <i class="fas fa-times"></i> 关闭
          </button>
        </div>
      </div>
    </div>

    <!-- ──────────── 通用事件弹窗 ──────────── -->
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :class="{ show: gameModal.show }"
    >
      <div class="modal-content">
        <div class="modal-header-row">
          <h2
            style="color: var(--ctp-yellow); margin: 0; font-size: 1.8rem"
            v-html="gameModal.title"
          ></h2>

          <div v-if="isTimerActive" class="timer-display-header">
            <i class="fas fa-stopwatch"></i> {{ formattedTime }}s
          </div>
        </div>

        <div
          style="
            font-size: 1.2rem;
            min-height: 80px;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            line-height: 1.6;
          "
          v-html="gameModal.body"
        ></div>
        <div
          style="
            margin-top: 25px;
            display: flex;
            gap: 15px;
            justify-content: center;
          "
        >
          <button
            v-for="(btn, index) in gameModal.buttons"
            :key="index"
            :class="['btn', btn.class]"
            style="width: auto; padding: 10px 25px; font-size: 1rem"
            @click="btn.action"
            v-html="btn.text"
          ></button>
        </div>
      </div>
    </div>

    <!-- ──────────── 宝箱选择弹窗 - 三屏设计 ──────────── -->
    <div
      class="modal chest-scene-modal"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :class="{ show: chestModal.show }"
    >
      <div class="chest-scene">
        <!-- star bg -->
        <div class="chest-stars-bg">
          <div
            v-for="n in 40"
            :key="'s' + n"
            class="chest-star-p"
            :style="{
              width: 1.5 + Math.sin(n * 7.3) * 1.2 + 'px',
              height: 1.5 + Math.sin(n * 7.3) * 1.2 + 'px',
              left: 10 + ((n * 17) % 80) + '%',
              top: 5 + ((n * 23) % 90) + '%',
              '--d': 2 + (n % 3) + 's',
              '--dl': (n % 3) * 1.5 + 's',
              background: [
                'var(--ctp-lavender)',
                'var(--ctp-blue)',
                'var(--ctp-teal)',
                'var(--ctp-mauve)',
                'var(--ctp-yellow)',
                'var(--ctp-pink)',
              ][n % 6],
            }"
          ></div>
        </div>
        <div class="chest-ambient"></div>

        <!-- ═══ SCREEN 1: 选择宝箱 ═══ -->
        <div
          class="chest-screen"
          :class="{ 'chest-screen-hidden': chestPhase !== 'pick' }"
        >
          <div class="chest-runes">
            <span class="chest-rune">✦</span><span class="chest-rune">✧</span
            ><span class="chest-rune">✦</span>
          </div>
          <div class="chest-title-main">神秘宝箱</div>
          <p class="chest-title-sub">选择你命运的宝箱，开启魔法奖励</p>

          <div class="chests-row-new">
            <div
              v-for="(_chest, idx) in chestModal.chests"
              :key="idx"
              class="cw-new"
              :class="{
                'cw-selected': selectedChest === idx && chestPhase === 'pick',
                'cw-dimmed':
                  selectedChest >= 0 &&
                  selectedChest !== idx &&
                  chestPhase === 'pick',
              }"
              @click="selectChest(idx)"
            >
              <div
                class="chest-aura-new"
                :style="{
                  background: [
                    'var(--ctp-mauve)',
                    'var(--ctp-yellow)',
                    'var(--ctp-teal)',
                  ][idx],
                }"
              ></div>
              <div class="chest-svg-wrap">
                <ChestSvg
                  :theme="idx"
                  :selected="selectedChest === idx && chestPhase === 'pick'"
                />
              </div>
              <div
                class="clabel-new"
                :style="{
                  color: [
                    'var(--ctp-mauve)',
                    'var(--ctp-yellow)',
                    'var(--ctp-teal)',
                  ][idx],
                }"
              >
                {{ ['魔法宝箱', '黄金宝箱', '秘法宝箱'][idx] }}
              </div>
            </div>
          </div>

          <div class="chest-divider"><span>✦ 每回合仅可选择一次 ✦</span></div>
        </div>

        <!-- ═══ SCREEN 2: 开启中 ═══ -->
        <div
          class="chest-screen"
          :class="{ 'chest-screen-hidden': chestPhase !== 'opening' }"
          @click="skipChestOpening"
        >
          <div class="chest-open-stage">
            <div class="chest-open-wrap">
              <!-- Expanding rings -->
              <div
                class="chest-open-ring"
                :style="{
                  borderColor:
                    [
                      'var(--ctp-mauve)',
                      'var(--ctp-yellow)',
                      'var(--ctp-teal)',
                    ][selectedChest] || 'var(--ctp-mauve)',
                }"
              ></div>
              <div
                class="chest-open-ring chest-open-ring-2"
                :style="{
                  borderColor:
                    [
                      'var(--ctp-mauve)',
                      'var(--ctp-yellow)',
                      'var(--ctp-teal)',
                    ][selectedChest] || 'var(--ctp-mauve)',
                }"
              ></div>

              <!-- White flash burst -->
              <div class="chest-open-flash"></div>

              <!-- Sparkle particles -->
              <span
                v-for="n in 24"
                :key="'sp' + n"
                class="chest-burst-spark"
                :style="{
                  '--ang': n * 15 + 'deg',
                  '--dist': 58 + (n % 6) * 22 + 'px',
                  '--dl': (n % 5) * 0.07 + 's',
                  '--sz': 5 + (n % 4) + 'px',
                  background: [
                    'var(--ctp-mauve)',
                    'var(--ctp-yellow)',
                    'var(--ctp-teal)',
                    'var(--ctp-green)',
                    'var(--ctp-lavender)',
                    'var(--ctp-pink)',
                  ][n % 6],
                }"
              ></span>

              <div class="chest-open-svg">
                <ChestSvg :theme="selectedChest" variant="open" />
              </div>
            </div>
            <div class="chest-open-label">✦ 正在开启... ✦</div>
            <div class="chest-open-dots">
              <span class="chest-dot" style="animation-delay: 0s"></span>
              <span class="chest-dot" style="animation-delay: 0.4s"></span>
              <span class="chest-dot" style="animation-delay: 0.8s"></span>
            </div>
            <div class="chest-skip-hint">点击任意处跳过</div>
          </div>
        </div>

        <!-- ═══ SCREEN 3: 奖励展示 ═══ -->
        <div
          class="chest-screen"
          :class="{ 'chest-screen-hidden': chestPhase !== 'reward' }"
        >
          <div
            v-if="chestReward"
            class="chest-reward-card"
            :style="{
              '--rc-glow':
                'color-mix(in srgb,' + chestReward.color + ' 22%,transparent)',
            }"
          >
            <div class="chest-rc-badge">{{ chestReward.icon }}</div>
            <div
              class="chest-rc-type"
              :style="{
                background: chestReward.badgeBg,
                color: chestReward.badgeColor,
              }"
            >
              {{ chestReward.badgeText }}
            </div>
            <div class="chest-rc-name">{{ chestReward.name }}</div>
            <div class="chest-rc-desc">{{ chestReward.desc }}</div>
            <div class="chest-rc-effect">
              <div class="chest-rc-val" :style="{ color: chestReward.color }">
                {{ chestReward.effectVal }}
              </div>
              <div class="chest-rc-unit">{{ chestReward.effectUnit }}</div>
            </div>
            <button
              class="chest-btn-continue"
              :style="{
                color: chestReward.color,
                borderColor: chestReward.color,
              }"
              @click="handleRewardContinue"
            >
              继续前进 ↻
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ──────────── 删除确认弹窗 ──────────── -->
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :class="{ show: showDeleteGroupConfirm }"
    >
      <div class="modal-content" style="max-width: 400px; text-align: center">
        <h2 style="color: var(--ctp-red)">
          <i class="fas fa-exclamation-triangle"></i> 确认删除?
        </h2>
        <p>此操作将永久删除该分组及其所有题目，无法恢复。</p>
        <div
          style="
            display: flex;
            gap: 20px;
            justify-content: center;
            margin-top: 20px;
          "
        >
          <button class="btn btn-gray" @click="showDeleteGroupConfirm = false">
            取消
          </button>
          <button class="btn btn-red" @click="confirmDeleteGroup">
            确认删除
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import DragBar from '@/components/DragBar.vue'
import BackHomeButton from '@/components/BackHomeButton.vue'
import { useGameLogic } from './script'
import ChestSvg from './ChestSvg.vue'

const {
  boardCells,
  cellRefs,
  players,
  currentPlayer,
  diceMsg,
  isRolling,
  diceStyle,
  showSettings,
  gameModal,
  showDeleteGroupConfirm,

  // 宝箱相关
  chestModal,
  chestPhase,
  chestReward,
  selectedChest,
  selectChest,
  handleRewardContinue,
  skipChestOpening,

  // 题库相关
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

  // 商店
  SHOP_ITEMS,
  showShop,
  canOpenShop,
  openShop,
  closeShop,
  buyShopItem,
} = useGameLogic()
</script>

<style scoped src="./style.css"></style>

<style>
.millionaire-container .q-text {
  font-size: clamp(1.4rem, 5vw, 3rem);
  overflow-wrap: anywhere;
  color: var(--ctp-text);
  font-weight: bold;
  margin-bottom: 25px;
  line-height: 1.1;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.millionaire-container .modal-q-box {
  text-align: center;
  padding: 20px;
  background: var(--ctp-surface0);
  border-radius: 12px;
  margin: 10px 0;
}

.millionaire-container .a-text {
  font-size: 4.5rem;
  color: var(--ctp-yellow);
  font-weight: bold;
}
</style>
