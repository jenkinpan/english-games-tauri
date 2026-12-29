function parts(version: string): number[] {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('无法识别正式版本号')
  return version.split('.').map(Number)
}

export function platformDownloadUrl(
  platform: string,
  assets: {
    name: string
    state: string
    size: number
    browser_download_url: string
  }[],
): string | undefined {
  const extensions: Record<string, string> = {
    android: '.apk',
    macos: '.dmg',
    windows: '.exe',
  }
  const extension = extensions[platform]
  if (!extension) return
  return assets.find(
    (asset) =>
      asset.state === 'uploaded' &&
      asset.size > 0 &&
      asset.name.endsWith(extension),
  )?.browser_download_url
}

export function isNewerRelease(latest: string, current: string): boolean {
  const remote = parts(latest)
  const local = parts(current)
  for (let i = 0; i < remote.length; i++) {
    if (remote[i] !== local[i]) return remote[i] > local[i]
  }
  return false
}
