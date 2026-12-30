// SENG 403 – Entegrasyon testleri: oyun analizi + stub motor, bulmaca verisi + satranç kuralları.
import { Chess } from 'chess.js'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { halfGameForEstimate } from '../../src/core/placement'
import { STAGES } from '../../src/core/rating'
import { CURRICULUM } from '../../src/data/curriculum'
import { endgameById } from '../../src/data/endgames'
import { OPPONENT_LEVELS, pickOpponentMove } from '../../src/engine/opponent'
import { analyseGame } from '../../src/modules/play/analysis'

// Stub: gerçek Stockfish yerine testin verdiği sabit cevapları döndürür
type Reply = { cp?: number; mate?: number; best: string; lines?: { move: string; cp: number }[] }
const engine = vi.hoisted(() => ({ replies: [] as Reply[], calls: 0 }))
vi.mock('../../src/engine/engine', () => ({
  getEngine: () => ({
    analyse: async () => {
      const r = engine.replies[engine.calls++]
      return { bestMove: r.best, lines: r.lines ?? [{ move: r.best, cp: r.cp, mate: r.mate }] }
    },
  }),
}))
const reply = (...r: Reply[]) => {
  engine.replies = r
  engine.calls = 0
}
beforeEach(() => reply())

describe('E01 oyun analizi (stub motor)', () => {
  it("aptal matı: g4 büyük hata, Qh4# en iyi hamle", async () => {
    reply({ cp: 0, best: 'e2e4' }, { cp: 30, best: 'e7e5' }, { cp: -50, best: 'e2e4' }, { mate: 1, best: 'd8h4' })
    const a = await analyseGame(['f3', 'e5', 'g4', 'Qh4#'])
    expect(a.moves.map((m) => m.cls)).toEqual(['good', 'best', 'blunder', 'best'])
    expect(a.counts.w.blunder).toBe(1)
    expect(a.accuracy.b).toBeGreaterThan(a.accuracy.w)
    expect(engine.calls).toBe(4) // mat pozisyonu motora sorulmaz
  })

  // Kazanma yüzdesi kaybı eşikleri: 10 yanlışlık, 20 hata, 30 büyük hata
  const cpFor = (loss: number) => -Math.log(100 / (50 + loss) - 1) / 0.00368208
  it.each([
    [9.9, 'good'], [10.1, 'inaccuracy'], [19.9, 'inaccuracy'],
    [20.1, 'mistake'], [29.9, 'mistake'], [30.1, 'blunder'],
  ])('kayıp %d puan → %s (BVA)', async (loss, cls) => {
    reply({ cp: 0, best: 'd2d4' }, { cp: cpFor(loss), best: 'e7e5' })
    expect((await analyseGame(['e4'])).moves[0].cls).toBe(cls)
  })
})

const raw = JSON.parse(readFileSync(new URL('../../public/data/puzzles.json', import.meta.url), 'utf8')) as {
  themes: string[]
  puzzles: [string, string, string, number, number, number[]][]
}

describe('E02 bulmaca verisi + chess.js', () => {
  it('bütün bulmacaların hamleleri yasal, mat bulmacaları matla bitiyor', () => {
    const bad: string[] = []
    for (const [id, fen, moves, , , themes] of raw.puzzles) {
      try {
        const c = new Chess(fen)
        for (const m of moves.split(' ')) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
        if (themes.some((t) => /^mateIn\d$/.test(raw.themes[t])) && !c.isCheckmate()) bad.push(`${id}: mat değil`)
      } catch (e) {
        bad.push(`${id}: ${(e as Error).message}`)
      }
    }
    expect(raw.puzzles.length).toBeGreaterThan(11_000)
    expect(bad).toEqual([])
  }, 60_000)
})

describe('E03 seviye testi + oyunsonu verisi (BVA)', () => {
  it.each([
    [899, 'eg-kqk'], [900, 'eg-kp-key'], [1299, 'eg-kp-key'], [1300, 'eg-lucena'],
    [1699, 'eg-lucena'], [1700, 'eg-philidor'],
  ])('tahmin %i → %s, veride var', (est, id) => {
    expect(halfGameForEstimate(est)).toBe(id)
    expect(endgameById(id)).toBeDefined()
  })
})

describe('E04 aşama atlama sınavı + bulmaca verisi', () => {
  // Ekrandaki kural: aşamanın temalarından 12 bulmaca, "~hedef puan civarında" (hedef = aşama üst sınırı − 100)
  it.each([1, 2, 3, 4, 5])('aşama %i: hedef puanın ±150 çevresinde en az 12 bulmaca var', (stage) => {
    const target = STAGES[stage].max - 100
    const themes = new Set(CURRICULUM[stage].units.flatMap((u) => u.exam?.themes ?? []))
    const near = raw.puzzles.filter(
      ([, , , rating, , th]) => Math.abs(rating - target) <= 150 && (!themes.size || th.some((t) => themes.has(raw.themes[t]))),
    )
    expect(near.length).toBeGreaterThanOrEqual(12)
  })
})

describe('E05 rakibin hamle seçimi (stub motor)', () => {
  afterEach(() => vi.restoreAllMocks())
  const lines = [{ move: 'e2e4', cp: 50 }, { move: 'a2a3', cp: 0 }]
  const level = (name: string) => OPPONENT_LEVELS.find((l) => l.name === name)!
  it.each([
    ['Uzman', 0.999, 'e2e4'], // güçlü seviye her zaman en iyiyi oynar
    ['Acemi', 0, 'e2e4'],
    ['Acemi', 0.999, 'a2a3'], // zayıf seviye bazen kötü hamleyi seçer
  ])('%s, rastgele=%d → %s', async (name, random, move) => {
    vi.spyOn(Math, 'random').mockReturnValue(random)
    reply({ best: 'e2e4', lines })
    expect(await pickOpponentMove('', level(name))).toBe(move)
  })
})
