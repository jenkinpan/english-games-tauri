import type { BoardCell, PathCell } from './types'
import { chooseShieldCandidate } from './rules'

export function buildPathMap(cols: number, rows: number): PathCell[] {
  const path: PathCell[] = []
  for (let r = 1; r <= rows; r++) {
    if (r % 2 !== 0) {
      for (let c = 1; c <= cols; c++) {
        path.push({ r, c })
      }
    } else {
      for (let c = cols; c >= 1; c--) {
        path.push({ r, c })
      }
    }
  }
  return path
}

export function generateBoardCells(
  pathMap: PathCell[],
  rng: () => number = Math.random,
): BoardCell[] {
  const totalCells = pathMap.length
  let consecutiveNegativeCount = 0
  let positiveCount = 0
  let negativeCount = 0
  let shieldCount = 0

  const cells = pathMap.map((pos, i) => {
    let type = 'normal'
    let content: string | number = i
    let status = 'unknown'
    let eventClass = ''

    if (i === 0) {
      status = 'start'
      content = 'fas fa-flag-checkered'
    } else if (i === totalCells - 1) {
      status = 'end'
      content = 'fas fa-trophy'
    } else {
      const r = rng()
      const isEarlyGame = i > 0 && i <= 25
      const isSafeZone = i > 0 && i <= 15
      const forceSafe = consecutiveNegativeCount >= 2
      const isWinningZone = i >= totalCells - 5

      if (isWinningZone && rng() < 0.15 && !forceSafe) {
        type = 'warp_win'
      } else if (isEarlyGame && rng() < 0.15 && !forceSafe) {
        type = 'shield'
      } else {
        if (isSafeZone) {
          if (r < 0.2) type = 'lucky'
          else if (r < 0.35 && !forceSafe) type = 'attack'
          else if (r < 0.45) type = 'again'
        } else {
          if (forceSafe) {
            if (r < 0.3) type = 'lucky'
            else if (r < 0.5) type = 'again'
            else type = 'normal'
          } else {
            const balanceForceSafe = negativeCount - positiveCount >= 3
            if (balanceForceSafe) {
              if (r < 0.35) type = 'lucky'
              else if (r < 0.55) type = 'again'
              else type = 'normal'
            } else if (r < 0.15) type = 'lucky'
            else if (r < 0.3) type = 'bad'
            else if (r < 0.4) {
              if (i >= 25) type = 'freeze'
            } else if (r < 0.5) type = 'freeze_spell'
            else if (r < 0.6) type = 'attack'
            else if (r < 0.65) type = 'again'
          }
        }
      }
    }

    const isNegative = ['bad', 'freeze', 'attack', 'freeze_spell'].includes(
      type,
    )
    if (isNegative) {
      consecutiveNegativeCount++
      negativeCount++
    } else {
      consecutiveNegativeCount = 0
      if (['shield', 'lucky', 'again', 'warp_win'].includes(type)) {
        positiveCount++
        if (type === 'shield') shieldCount++
      }
    }

    return { id: i, r: pos.r, c: pos.c, type, content, status, eventClass }
  })

  while (shieldCount < 2) {
    const cand = chooseShieldCandidate(cells, rng)
    if (!cand) break
    cand.type = 'shield'
    shieldCount++
  }

  return cells
}
