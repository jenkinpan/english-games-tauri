import test from 'node:test'
import assert from 'node:assert/strict'

import { escapeHtml } from './escape.ts'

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
