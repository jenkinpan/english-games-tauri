function parts(version: string): number[] {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('无法识别正式版本号')
  return version.split('.').map(Number)
}

export function isNewerRelease(latest: string, current: string): boolean {
  const remote = parts(latest)
  const local = parts(current)
  for (let i = 0; i < remote.length; i++) {
    if (remote[i] !== local[i]) return remote[i] > local[i]
  }
  return false
}
