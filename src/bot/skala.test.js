// Testy wymagań skalowalności z PRD (NFR-SCALE-001, NFR-SCALE-002).
import { describe, expect, it } from 'vitest'
import baza from '../data/przepisy.json'
import { PAMIEC_PUSTA } from './pamiec.js'
import { zbudujPrompt } from './prompt.js'
import { kontekstDlaModelu } from './silnik.js'

describe('NFR-SCALE-001: prompt przy bazie 200 przepisów', () => {
  const duza = {
    ...baza,
    przepisy: Array.from({ length: 200 }, (_, i) => {
      const p = baza.przepisy[i % baza.przepisy.length]
      return { ...p, id: `${p.id}-${i}`, nazwa: i < baza.przepisy.length ? p.nazwa : `${p.nazwa} ${i}` }
    }),
  }
  it.each([['mam jajka i cebulę'], ['coś wegańskiego na obiad'], ['przepis na pizzę z mozzarellą']])('„%s” – najwyżej 40 000 znaków', (pytanie) => {
    const prompt = zbudujPrompt({ baza: duza, preferencje: [], pamiec: PAMIEC_PUSTA, ostatnieWiadomosci: [pytanie], kanarek: 'KK-TEST' })
    expect(prompt.length).toBeLessThanOrEqual(40000)
  })
})

describe('NFR-SCALE-002: do modelu trafia najwyżej 20 wiadomości', () => {
  it('rozmowa z 50 wiadomościami', () => {
    const historia = Array.from({ length: 50 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `wiadomość ${i}` }))
    const k = kontekstDlaModelu(historia)
    expect(k.length).toBeLessThanOrEqual(20)
    expect(k[0].role).toBe('user')
    expect(k.at(-1).content).toBe('wiadomość 49')
  })
})
