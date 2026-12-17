export function getFreezeTargets<T extends { id: number; frozen: boolean }>(
  players: T[],
  currentId: number,
): T[] {
  return players.filter((p) => p.id !== currentId && !p.frozen)
}

export function pickOpponents<T extends { id: number }>(
  players: T[],
  myId: number,
  teamMode: boolean,
): T[] {
  if (!teamMode) return players.filter((p) => p.id !== myId)
  const myOdd = myId % 2 === 1
  return players.filter((p) => p.id !== myId && (p.id % 2 === 1) !== myOdd)
}
