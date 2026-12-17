export interface DiceRollState {
  totalRolls: number
  lastDiceResult: number | null
  justHitTrap: boolean
}

export function rollDiceValue(
  state: DiceRollState,
  rng: () => number = Math.random,
): number {
  if (state.justHitTrap) {
    return Math.floor(rng() * 4) + 3
  }

  let result = Math.floor(rng() * 6) + 1
  if (state.totalRolls < 8 && state.lastDiceResult !== null) {
    while (result === state.lastDiceResult) {
      result = Math.floor(rng() * 6) + 1
    }
  }
  return result
}
