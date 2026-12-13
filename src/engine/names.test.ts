import { describe, expect, it } from 'vitest'
import { uniqueName } from './names'

describe('unique names', () => {
  it('a new name already taken gets "(copy)" and then a growing number', () => {
    expect(uniqueName('Crypt', ['Cellar'])).toBe('Crypt')
    expect(uniqueName('Crypt', ['crypt '])).toBe('Crypt (copy)')
    expect(uniqueName('Crypt', ['Crypt', 'Crypt (copy)'])).toBe('Crypt (copy 2)')
    expect(uniqueName('Crypt', ['Crypt', 'Crypt (copy)', 'Crypt (copy 2)'])).toBe('Crypt (copy 3)')
  })

  it('a copy of a copy counts from the original name', () => {
    expect(uniqueName('Crypt (copy)', ['Crypt', 'Crypt (copy)'])).toBe('Crypt (copy 2)')
    expect(uniqueName('Crypt (copy 2)', ['Crypt (copy 2)'])).toBe('Crypt (copy)')
  })
})
