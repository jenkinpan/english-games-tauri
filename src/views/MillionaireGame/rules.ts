export function getFreezeTargets<T extends { id: number; frozen: boolean }>(
  players: T[],
  currentId: number,
): T[] {
  return players.filter((p) => p.id !== currentId && !p.frozen)
}
