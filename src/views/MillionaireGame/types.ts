export interface PathCell {
  r: number
  c: number
}

export interface BoardCell {
  id: number
  r: number
  c: number
  type: string
  content: string | number
  status: string
  eventClass: string
}

export interface Player {
  id: number
  position: number
  frozen: boolean
  hasShield: boolean
  justHitTrap: boolean
  score: number
  coins: number
  canReroll: boolean
  style: Record<string, string | number>
}

export interface ShopItem {
  id: 'reroll' | 'shield' | 'freeze' | 'swap' | 'push'
  icon: string
  name: string
  desc: string
  cost: number
  color: string
}

export interface Question {
  id: string
  q: string
  a: string
  difficulty?: number
}

export interface QuestionGroup {
  id: string
  name: string
  questions: Question[]
  timerSeconds?: number
}

export interface ModalButton {
  text: string
  class?: string
  action?: () => void
}

export interface Chest {
  gameType: string
  icon: string
  color: string
  label: string
}

export interface ChestRewardDisplay {
  type: string
  icon: string
  name: string
  desc: string
  effectVal: string
  effectUnit: string
  color: string
  badgeBg: string
  badgeColor: string
  badgeText: string
}

export interface GameModal {
  show: boolean
  title: string
  body: string
  buttons: ModalButton[]
}
