import type { Player, ShopItem } from './types'

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'reroll',
    icon: 'fas fa-redo',
    name: '再投一次',
    desc: '下一次掷骰后可选择重投点数',
    cost: 5,
    color: 'var(--ctp-yellow)',
  },
  {
    id: 'shield',
    icon: 'fas fa-shield-alt',
    name: '魔法护盾',
    desc: '立即获得一个护盾，抵挡下一次伤害',
    cost: 8,
    color: 'var(--ctp-sapphire)',
  },
  {
    id: 'freeze',
    icon: 'fas fa-snowflake',
    name: '寒冰锁链',
    desc: '选择一名对手将其石化一回合',
    cost: 12,
    color: 'var(--ctp-sky)',
  },
  {
    id: 'swap',
    icon: 'fas fa-people-arrows',
    name: '移形换位',
    desc: '与任意对手交换位置',
    cost: 10,
    color: 'var(--ctp-mauve)',
  },
  {
    id: 'push',
    icon: 'fas fa-arrow-left',
    name: '击退术',
    desc: '让一名对手后退 2 格',
    cost: 8,
    color: 'var(--ctp-peach)',
  },
]

export function canBuyItem(
  item: ShopItem,
  player: Player,
  players: Player[],
): boolean {
  if (player.coins < item.cost) return false
  switch (item.id) {
    case 'reroll':
      return !player.canReroll
    case 'shield':
      return !player.hasShield
    case 'freeze':
      return players.some((pl) => pl.id !== player.id && !pl.frozen)
    case 'swap':
    case 'push':
      return players.some((pl) => pl.id !== player.id)
  }
}
