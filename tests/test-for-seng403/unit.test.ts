// SENG 403 – Birim testleri. Kimlikler RAPOR.md dosyasındaki test durumlarıyla eşleşir.
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { gameStatus, parseUci } from '../../src/board/moves'
import { stageForRating, updateRating } from '../../src/core/rating'
import { gradeFromResult, isDue, newCard, review, type Grade } from '../../src/core/srs'
import { outcomeScore, pickPuzzle, type Puzzle } from '../../src/data/puzzles'
import { levelForRating } from '../../src/engine/opponent'
import { formatEval, whiteWinChance } from '../../src/engine/score'

describe('U01 aşama sınırları (BVA)', () => {
  it.each([
    [0, 0], [399, 0], [400, 1], [799, 1], [800, 2], [1199, 2],
    [1200, 3], [1599, 3], [1600, 4], [1999, 4], [2000, 5], [3200, 5],
  ])('puan %i → aşama %i', (rating, stage) => expect(stageForRating(rating)).toBe(stage))
})

describe('U02 rakip seviyesi sınırları (BVA)', () => {
  // Kural: rakibin gücü, oyuncunun puanını en çok 100 aşabilir
  it.each([
    [0, 'Acemi'], [599, 'Acemi'], [600, 'Başlangıç'], [899, 'Başlangıç'], [900, 'Gelişen'],
    [2199, 'İleri'], [2200, 'Uzman'], [2899, 'Uzman'], [2900, 'Tam güç'],
  ])('puan %i → %s', (rating, name) => expect(levelForRating(rating).name).toBe(name))
})

describe('U03 puan alt ve üst sınırı (BVA)', () => {
  const easy = { r: 100, rd: 70 }
  const hard = { r: 3200, rd: 70 }
  it('100 puandaki oyuncu kaybedince 100 altına inmez', () =>
    expect(updateRating({ r: 100, rd: 350 }, easy, 0).r).toBe(100))
  it('3200 puandaki oyuncu kazanınca 3200 üstüne çıkmaz', () =>
    expect(updateRating({ r: 3200, rd: 350 }, hard, 1).r).toBe(3200))
  it('belirsizlik (RD) 45 altına inmez', () =>
    expect(updateRating({ r: 1500, rd: 45 }, { r: 1500, rd: 70 }, 1).rd).toBe(45))
})

describe('U04 tekrar notu (karar tablosu + BVA 8 saniye)', () => {
  it.each([
    ['K1 çözemedi', { success: false, hints: 0, timeMs: 1000 }, 0],
    ['K1 çözemedi, ipucu da aldı', { success: false, hints: 2, timeMs: 1000 }, 0],
    ['K2 ipucuyla çözdü', { success: true, hints: 1, timeMs: 1000 }, 3],
    ['K3 ipucusuz, 7999 ms', { success: true, hints: 0, timeMs: 7999 }, 5],
    ['K4 ipucusuz, 8000 ms', { success: true, hints: 0, timeMs: 8000 }, 4],
    ['K5 süre bilinmiyor', { success: true, hints: 0 }, 4],
  ])('%s', (_ad, input, grade) => expect(gradeFromResult(input)).toBe(grade))
})

describe('U05 tekrar aralığı (denklik sınıfları)', () => {
  const DAY = 86_400_000
  it.each<[Grade, number]>([[3, 1], [4, 1], [5, 2]])('ilk doğru, not %i → %i gün', (g, days) => {
    const c = review(newCard(0), g, 0)
    expect([c.interval, c.due, c.reps]).toEqual([days, days * DAY, 1])
  })
  it.each<[Grade, number]>([[3, 3], [4, 6], [5, 6]])('ikinci doğru, not %i → %i gün', (g, days) =>
    expect(review(review(newCard(0), 4, 0), g, 0).interval).toBe(days))
  it('yanlış cevap 10 dakika sonra tekrar sorulur', () => {
    const c = review(review(newCard(0), 4, 0), 0, 0)
    expect([c.reps, c.lapses, c.due]).toEqual([0, 1, 600_000])
  })
  it('art arda yanlışta kolaylık 1.3 altına inmez', () => {
    let c = newCard(0)
    for (let i = 0; i < 20; i++) c = review(c, 0, 0)
    expect(c.ease).toBe(1.3)
  })
})

describe('U06 kartın zamanı geldi mi? (BVA)', () => {
  const card = { ...newCard(0), due: 1000 }
  it.each([[999, false], [1000, true], [1001, true]])('şimdi=%i → %s', (now, due) => expect(isDue(card, now)).toBe(due))
})

describe('U07 bulmaca skoru (karar tablosu)', () => {
  it.each([
    ['ipucusuz çözdü', { success: true, hints: 0, mistakes: 0 }, 1],
    ['ipucuyla çözdü', { success: true, hints: 1, mistakes: 0 }, 0.6],
    ['çözemedi', { success: false, hints: 0, mistakes: 1 }, 0],
    ['ipucuna rağmen çözemedi', { success: false, hints: 2, mistakes: 1 }, 0],
  ])('%s', (_ad, o, score) => expect(outcomeScore(o)).toBe(score))
})

describe('U08 hamle metni (denklik sınıfları)', () => {
  it.each(['e2e4', 'a1h8', 'e7e8q', 'e7e8n'])('geçerli: %s', (s) => expect(() => parseUci(s)).not.toThrow())
  it.each(['', 'e2', 'e2e9', 'i2e4', 'e7e8k', 'E2E4', ' e2e4', 'e2e4\n;x'])('geçersiz: %j', (s) =>
    expect(() => parseUci(s)).toThrow())
})

describe('U09 oyun sonu durumları (denklik sınıfları + BVA 50 hamle)', () => {
  it('yetersiz taş', () =>
    expect(gameStatus(new Chess('8/8/4k3/8/8/3K4/8/8 w - - 0 1'))).toEqual({ kind: 'draw', reason: 'insufficient' }))
  it('üçlü tekrar (hamle geçmişi varken)', () => {
    const c = new Chess()
    for (const s of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) c.move(s)
    expect(gameStatus(c)).toEqual({ kind: 'draw', reason: 'repetition' })
  })
  it('99 yarım hamle: oyun sürer', () =>
    expect(gameStatus(new Chess('8/8/4k3/8/8/3K4/8/R7 w - - 99 80')).kind).toBe('playing'))
  it('100 yarım hamle: berabere', () =>
    expect(gameStatus(new Chess('8/8/4k3/8/8/3K4/8/R7 w - - 100 80'))).toEqual({ kind: 'draw', reason: 'fifty-move' }))
})

describe('U10 bulmaca seçimi (denklik sınıfları + BVA)', () => {
  const p = (id: string, rating: number, userMoves = 1, themes = ['fork']): Puzzle => ({
    id, rating, themes, skill: 'tactics', fen: '', moves: Array<string>(userMoves * 2).fill('e2e4'),
  })
  it('boş havuz → null', () => expect(pickPuzzle([], { rating: 1000 })).toBeNull())
  it('hepsi görülmüş → null', () => expect(pickPuzzle([p('a', 1000)], { rating: 1000, exclude: ['a'] })).toBeNull())
  it('tema uymuyor → null', () => expect(pickPuzzle([p('a', 1000)], { rating: 1000, themes: ['pin'] })).toBeNull())
  it('hamle sayısı üst sınırı: 2 kabul, 3 ret', () => {
    expect(pickPuzzle([p('a', 1000, 2)], { rating: 1000, maxUserMoves: 2 })?.id).toBe('a')
    expect(pickPuzzle([p('a', 1000, 3)], { rating: 1000, maxUserMoves: 2 })).toBeNull()
  })
  it('puan aralığı ±150: 850 ve 1150 seçilebilir, 849 ve 1151 seçilmez', () => {
    const pool = [p('alt', 850), p('orta', 1000), p('ust', 1150), p('disAlt', 849), p('disUst', 1151)]
    const got = new Set(Array.from({ length: 300 }, () => pickPuzzle(pool, { rating: 1000 })!.id))
    expect([...got].sort()).toEqual(['alt', 'orta', 'ust'])
  })
})

describe('U11 değerlendirme metni (karar tablosu: sıra × skor türü)', () => {
  it.each([
    [{ cp: 150 }, 'w', '+1.5'], [{ cp: 150 }, 'b', '-1.5'],
    [{ mate: 3 }, 'w', 'M3'], [{ mate: 3 }, 'b', '-M3'], [{ cp: 0 }, 'w', '0.0'],
  ] as const)('%j, sıra %s → %s', (l, turn, text) => expect(formatEval(l, turn)).toBe(text))
  it('eşit pozisyonda beyazın şansı %50, matta %100', () => {
    expect(whiteWinChance({ cp: 0 }, 'w')).toBe(0.5)
    expect(whiteWinChance({ mate: 2 }, 'w')).toBe(1)
    expect(whiteWinChance({ mate: 2 }, 'b')).toBe(0)
  })
})
