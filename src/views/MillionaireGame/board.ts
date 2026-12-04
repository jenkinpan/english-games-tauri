import type { BoardCell, PathCell } from './types'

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

  return pathMap.map((pos, i) => {
    let type = 'normal'
    let content: string | number = i
    let status = 'unknown'

    if (i === 0) {
      status = 'start'
      content = 'fas fa-flag-checkered'
    } else if (i === totalCells - 1) {
      status = 'end'
      content = 'fas fa-trophy'
    } else if (i >= totalCells - 5) {
      if (rng() < 0.15) type = 'warp_win'
    } else if (i > 15 && rng() < 0.1) {
      type = 'freeze_spell'
    }

    return { id: i, r: pos.r, c: pos.c, type, content, status, eventClass: '' }
  })
}
