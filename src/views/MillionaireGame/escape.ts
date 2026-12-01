export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function sanitizeImportError(raw: string, maxLen = 200): string {
  const truncated = raw.length > maxLen ? raw.slice(0, maxLen) + '…' : raw
  return escapeHtml(truncated)
}
