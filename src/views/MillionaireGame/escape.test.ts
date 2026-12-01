import test from 'node:test'
import assert from 'node:assert/strict'

import { escapeHtml, sanitizeImportError } from './escape.ts'

test('escapeHtml: 转义五类 HTML 特殊字符', () => {
  assert.equal(
    escapeHtml(`<img src=x onerror="alert('1')">&`),
    '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;',
  )
})

test('escapeHtml: & 先转义避免二次转义', () => {
  assert.equal(escapeHtml('a<b & c'), 'a&lt;b &amp; c')
})

test('escapeHtml: 普通文本原样返回', () => {
  assert.equal(escapeHtml('apple 苹果'), 'apple 苹果')
})

test('escapeHtml: 空字符串原样返回', () => {
  assert.equal(escapeHtml(''), '')
})

test('sanitizeImportError: 转义 HTML 特殊字符', () => {
  assert.equal(
    sanitizeImportError('<img src=x onerror=alert(1)>'),
    '&lt;img src=x onerror=alert(1)&gt;',
  )
})

test('sanitizeImportError: 超长信息截断并加省略号', () => {
  assert.equal(sanitizeImportError('a'.repeat(250), 200), 'a'.repeat(200) + '…')
})

test('sanitizeImportError: 短信息原样返回', () => {
  assert.equal(sanitizeImportError('解析失败', 200), '解析失败')
})
