import { describe, it, expect } from 'vitest'
import { sanitize } from '@/lib/security'

describe('sanitize', () => {
  it('allows safe HTML tags', () => {
    const result = sanitize('<strong>bold</strong> and <em>italic</em>')
    expect(result).toContain('<strong>bold</strong>')
    expect(result).toContain('<em>italic</em>')
  })

  it('strips script tags (XSS prevention)', () => {
    const result = sanitize('<script>alert("xss")</script>Hello')
    expect(result).not.toContain('<script>')
    expect(result).toContain('Hello')
  })

  it('strips onclick handlers (XSS prevention)', () => {
    const result = sanitize('<p onclick="alert(1)">click me</p>')
    expect(result).not.toContain('onclick')
    expect(result).toContain('click me')
  })

  it('strips img tags with onerror (XSS prevention)', () => {
    const result = sanitize('<img src=x onerror="alert(1)">')
    expect(result).not.toContain('<img')
    expect(result).not.toContain('onerror')
  })

  it('strips iframe tags', () => {
    const result = sanitize('<iframe src="evil.com"></iframe>Safe text')
    expect(result).not.toContain('<iframe')
    expect(result).toContain('Safe text')
  })

  it('allows br and p tags', () => {
    const result = sanitize('<p>paragraph</p><br />')
    expect(result).toContain('<p>')
    expect(result).toContain('<br')
  })
})
