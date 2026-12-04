import type { Chest, ChestRewardDisplay } from './types'

export const CHEST_REWARD_MAP: Record<string, ChestRewardDisplay> = {
  lucky: {
    type: 'lucky',
    icon: '💎',
    name: '幸运宝石',
    desc: '发现魔法宝石，传送前进 2 格！',
    effectVal: '+2',
    effectUnit: '格',
    color: 'var(--ctp-green)',
    badgeBg: 'color-mix(in srgb,var(--ctp-green) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-green)',
    badgeText: '奖励',
  },
  shield: {
    type: 'shield',
    icon: '🛡️',
    name: '神圣护盾',
    desc: '获得魔法护盾！可以抵挡下一次陷阱或攻击。',
    effectVal: '×1',
    effectUnit: '护盾',
    color: 'var(--ctp-sapphire)',
    badgeBg: 'color-mix(in srgb,var(--ctp-sapphire) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-sapphire)',
    badgeText: '奖励',
  },
  again: {
    type: 'again',
    icon: '⚡',
    name: '魔力充盈',
    desc: '魔力涌动！获得额外行动机会；若本回合已有额外回合则改为前进 2 格。',
    effectVal: '+1',
    effectUnit: '回合',
    color: 'var(--ctp-yellow)',
    badgeBg: 'color-mix(in srgb,var(--ctp-yellow) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-yellow)',
    badgeText: '奖励',
  },
  bad: {
    type: 'bad',
    icon: '💣',
    name: '魔法陷阱',
    desc: '触发防御法阵，被击退 2 格！',
    effectVal: '-2',
    effectUnit: '格',
    color: 'var(--ctp-red)',
    badgeBg: 'color-mix(in srgb,var(--ctp-red) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-red)',
    badgeText: '惩罚',
  },
  freeze: {
    type: 'freeze',
    icon: '💀',
    name: '石化诅咒',
    desc: '被石化了，下回合无法行动。',
    effectVal: '-1',
    effectUnit: '回合',
    color: 'var(--ctp-blue)',
    badgeBg: 'color-mix(in srgb,var(--ctp-blue) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-blue)',
    badgeText: '惩罚',
  },
  freeze_spell: {
    type: 'freeze_spell',
    icon: '❄️',
    name: '寒冰锁链',
    desc: '获得石化术！选择一名对手将其石化一回合。',
    effectVal: '×1',
    effectUnit: '对手',
    color: 'var(--ctp-sky)',
    badgeBg: 'color-mix(in srgb,var(--ctp-sky) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-sky)',
    badgeText: '特殊',
  },
  attack: {
    type: 'attack',
    icon: '☄️',
    name: '陨石术',
    desc: '召唤陨石锁定最近的对手！对手后退 2 格。',
    effectVal: '-2',
    effectUnit: '对手',
    color: 'var(--ctp-mauve)',
    badgeBg: 'color-mix(in srgb,var(--ctp-mauve) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-mauve)',
    badgeText: '特殊',
  },
  empty: {
    type: 'empty',
    icon: '📦',
    name: '空宝箱',
    desc: '这个宝箱里什么都没有，回合结束。',
    effectVal: '0',
    effectUnit: '',
    color: 'var(--ctp-overlay1)',
    badgeBg: 'color-mix(in srgb,var(--ctp-overlay1) 20%,var(--ctp-surface0))',
    badgeColor: 'var(--ctp-overlay1)',
    badgeText: '无',
  },
}

export interface ChestPoolItem {
  gameType: string
  icon: string
  color: string
  label: string
  reward: ChestRewardDisplay
  weight: number
}

export function weightedRandom<T extends { weight: number }>(
  items: T[],
  rng: () => number = Math.random,
): T {
  const total = items.reduce((sum, i) => sum + i.weight, 0)
  let r = rng() * total
  for (const item of items) {
    r -= item.weight
    if (r <= 0) return item
  }
  return items[items.length - 1]
}

export function buildChestPool(
  positions: number[],
  myPosition: number,
  hasShield: boolean,
): ChestPoolItem[] {
  const maxPos = Math.max(...positions)
  const avgPos =
    positions.reduce((s, v) => s + v, 0) / Math.max(1, positions.length)
  const isTrailing = positions.length > 1 && maxPos - myPosition >= 4
  const isLeading = positions.length > 1 && myPosition - avgPos >= 5

  const w = (trail: number, normal: number, lead: number): number =>
    isTrailing ? trail : isLeading ? lead : normal

  return [
    {
      gameType: 'empty',
      icon: 'fas fa-question',
      color: 'var(--ctp-overlay1)',
      label: '空宝箱 (无事发生)',
      reward: CHEST_REWARD_MAP.empty,
      weight: w(8, 15, 18),
    },
    {
      gameType: 'lucky',
      icon: 'fas fa-gem',
      color: 'var(--ctp-green)',
      label: '幸运宝石 (前进2格)',
      reward: CHEST_REWARD_MAP.lucky,
      weight: w(35, 25, 10),
    },
    {
      gameType: hasShield ? 'lucky' : 'shield',
      icon: 'fas fa-shield-alt',
      color: 'var(--ctp-sapphire)',
      label: hasShield ? '魔法宝石 (前进2格)' : '神圣护盾 (抵挡伤害)',
      reward: hasShield ? CHEST_REWARD_MAP.lucky : CHEST_REWARD_MAP.shield,
      weight: w(20, 15, 8),
    },
    {
      gameType: 'again',
      icon: 'fas fa-bolt',
      color: 'var(--ctp-yellow)',
      label: '魔力充盈 (额外回合)',
      reward: CHEST_REWARD_MAP.again,
      weight: w(22, 18, 10),
    },
    {
      gameType: 'bad',
      icon: 'fas fa-bomb',
      color: 'var(--ctp-red)',
      label: '魔法陷阱 (后退2格)',
      reward: CHEST_REWARD_MAP.bad,
      weight: w(10, 20, 28),
    },
    {
      gameType: 'freeze',
      icon: 'fas fa-skull',
      color: 'var(--ctp-blue)',
      label: '石化诅咒 (暂停一回合)',
      reward: CHEST_REWARD_MAP.freeze,
      weight: w(5, 10, 16),
    },
    {
      gameType: 'attack',
      icon: 'fas fa-meteor',
      color: 'var(--ctp-mauve)',
      label: '陨石术 (砸向榜首对手)',
      reward: CHEST_REWARD_MAP.attack,
      weight: w(14, 10, 6),
    },
    {
      gameType: 'freeze_spell',
      icon: 'fas fa-snowflake',
      color: 'var(--ctp-sky)',
      label: '寒冰锁链 (石化一名对手)',
      reward: CHEST_REWARD_MAP.freeze_spell,
      weight: w(18, 12, 6),
    },
  ]
}

export function pickThreeChests(
  pool: ChestPoolItem[],
  rng: () => number = Math.random,
): Chest[] {
  const positiveTypes = ['shield', 'lucky', 'again']
  const negativeTypes = ['bad', 'freeze', 'attack']
  const chests: Chest[] = []
  let attempts = 0

  while (chests.length < 3 && attempts < 100) {
    attempts++
    const poolItem = weightedRandom(pool, rng)
    if (
      poolItem.gameType !== 'lucky' &&
      poolItem.gameType !== 'empty' &&
      chests.some((c) => c.gameType === poolItem.gameType)
    )
      continue

    chests.push({
      gameType: poolItem.gameType,
      icon: poolItem.icon,
      color: poolItem.color,
      label: poolItem.label,
    })
  }

  const hasPositive = chests.some((c) => positiveTypes.includes(c.gameType))
  if (!hasPositive && chests.length === 3) {
    chests[Math.floor(rng() * 3)] = {
      gameType: 'lucky',
      icon: 'fas fa-gem',
      color: 'var(--ctp-green)',
      label: '幸运宝石 (前进2格)',
    }
  }

  const negCount = chests.filter((c) =>
    negativeTypes.includes(c.gameType),
  ).length
  if (negCount > 1) {
    for (let i = 0; i < chests.length; i++) {
      if (negativeTypes.includes(chests[i].gameType)) {
        chests[i] = {
          gameType: 'again',
          icon: 'fas fa-bolt',
          color: 'var(--ctp-yellow)',
          label: '魔力充盈 (额外回合)',
        }
        break
      }
    }
  }

  return chests
}
