import test from 'node:test'
import assert from 'node:assert/strict'
import { isNewerRelease, platformDownloadUrl } from './releaseVersion'

test('只提供当前平台已上传且非空的安装包', () => {
  const asset = {
    name: 'game.dmg',
    state: 'uploaded',
    size: 100,
    browser_download_url: 'mac-url',
  }
  assert.equal(platformDownloadUrl('android', [asset]), undefined)
  assert.equal(platformDownloadUrl('ios', [asset]), undefined)
  assert.equal(platformDownloadUrl('macos', [asset]), 'mac-url')
  const apk = { ...asset, name: 'game.apk', browser_download_url: 'apk-url' }
  assert.equal(
    platformDownloadUrl('android', [{ ...apk, state: 'starter' }]),
    undefined,
  )
  assert.equal(platformDownloadUrl('android', [{ ...apk, size: 0 }]), undefined)
  assert.equal(platformDownloadUrl('android', [asset, apk]), 'apk-url')
  assert.equal(
    platformDownloadUrl('windows', [
      { ...asset, name: 'game.exe', browser_download_url: 'win-url' },
    ]),
    'win-url',
  )
})

test('只对严格更高的正式版本提示更新', () => {
  assert.equal(isNewerRelease('3.7.0', '3.8.0'), false)
  assert.equal(isNewerRelease('3.8.0', '3.8.0'), false)
  assert.equal(isNewerRelease('3.10.0', '3.9.12'), true)
  assert.equal(isNewerRelease('4.0.0', '3.10.1'), true)
  assert.throws(() => isNewerRelease('latest', '3.8.0'))
})
