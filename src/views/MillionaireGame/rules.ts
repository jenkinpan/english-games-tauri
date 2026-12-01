export function getFreezeTargets<T extends { id: number; frozen: boolean }>(
  players: T[],
  currentId: number,
): T[] {
  return players.filter((p) => p.id !== currentId && !p.frozen)
}

export function chooseShieldCandidate<
  T extends { type: string; status: string },
>(cells: T[], rng: () => number = Math.random): T | null {
  const candidates = cells.filter(
    (c) => c.type === 'normal' && c.status !== 'start' && c.status !== 'end',
  )
  if (candidates.length === 0) return null
  const idx = Math.min(
    candidates.length - 1,
    Math.floor(rng() * candidates.length),
  )
  return candidates[idx]
}
