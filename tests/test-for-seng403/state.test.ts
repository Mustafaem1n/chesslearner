// SENG 403 – Durum geçişi ve karar tablosu testleri: hata defteri, günlük plan, seri, kayıt.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'satranc-ogretici:v1'
const MIN = 60_000
const DAY = 86_400_000
let disk: Map<string, string>

/** Uygulamanın yeniden açılmasını taklit eder: modüller sıfırlanır, "disk" kalır. */
async function openApp() {
  vi.resetModules()
  return { store: await import('../../src/core/store'), daily: await import('../../src/core/daily') }
}

beforeEach(() => {
  disk = new Map()
  // Fake: tarayıcı deposunun bellekte çalışan hafif sürümü
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
  })
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 30, 12))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('D01 hata defteri (durum geçişi)', () => {
  const add = (s: Awaited<ReturnType<typeof openApp>>['store']) => s.addMistake({ id: 'p:1', kind: 'puzzle', puzzleId: '1' })

  it('yok → bekliyor: yeni hata 20 dakika sonra sorulur', async () => {
    const { store } = await openApp()
    add(store)
    expect(store.getProfile().mistakes['p:1'].card.due).toBe(Date.now() + 20 * MIN)
  })
  it('1. doğru → 1 gün, 2. doğru → 6 gün, 3. doğru → defterden çıkar', async () => {
    const { store } = await openApp()
    add(store)
    store.reviewMistake('p:1', 4)
    expect(store.getProfile().mistakes['p:1'].card.due).toBe(Date.now() + DAY)
    store.reviewMistake('p:1', 4)
    expect(store.getProfile().mistakes['p:1'].card.due).toBe(Date.now() + 6 * DAY)
    store.reviewMistake('p:1', 4)
    expect(store.getProfile().mistakes['p:1']).toBeUndefined()
  })
  it('2 doğru + 1 yanlış → sayaç sıfırlanır, defterde kalır', async () => {
    const { store } = await openApp()
    add(store)
    store.reviewMistake('p:1', 4)
    store.reviewMistake('p:1', 4)
    store.reviewMistake('p:1', 0)
    const { card } = store.getProfile().mistakes['p:1']
    expect([card.reps, card.lapses]).toEqual([0, 1])
  })
  it('aynı hata ikinci kez eklenince kopya oluşmaz', async () => {
    const { store } = await openApp()
    add(store)
    add(store)
    expect(Object.keys(store.getProfile().mistakes)).toEqual(['p:1'])
    expect(store.getProfile().mistakes['p:1'].card.lapses).toBe(1)
  })
  it('geçersiz geçiş: olmayan hatayı tekrar etmek bir şeyi bozmaz', async () => {
    const { store } = await openApp()
    store.reviewMistake('yok', 4)
    expect(store.getProfile().mistakes).toEqual({})
  })
})

describe('D02 günlük plan (karar tablosu: süre × tekrar var mı)', () => {
  it.each([
    [15, false, ['warmup', 'lesson']],
    [15, true, ['warmup', 'review', 'lesson']],
    [30, false, ['warmup', 'lesson', 'weak', 'play']],
    [30, true, ['warmup', 'review', 'lesson', 'weak', 'play']],
    [45, false, ['warmup', 'lesson', 'weak', 'play', 'rush', 'openings']],
    [45, true, ['warmup', 'review', 'lesson', 'weak', 'play', 'rush', 'openings']],
  ] as const)('%i dk, tekrar=%s', async (minutes, hasDue, tasks) => {
    const { store, daily } = await openApp()
    store.updateProfile((p) => void (p.settings.dailyMinutes = minutes))
    if (hasDue) {
      store.addMistake({ id: 'p:1', kind: 'puzzle', puzzleId: '1' })
      vi.advanceTimersByTime(20 * MIN)
    }
    expect(daily.dailyPlan(store.getProfile()).map((t) => t.id)).toEqual(tasks)
  })
  it('zayıf alan, puanı en düşük beceridir', async () => {
    const { store, daily } = await openApp()
    store.updateProfile((p) => void (p.ratings.endgame.r = 500))
    expect(daily.weakestSkill(store.getProfile())).toBe('endgame')
  })
  it('tamamlanan görev ertesi gün sıfırlanır', async () => {
    const { store, daily } = await openApp()
    store.markDailyTask('warmup')
    store.markDailyTask('warmup')
    expect(daily.dailyDone(store.getProfile())).toEqual(['warmup'])
    vi.setSystemTime(new Date(2026, 11, 31, 0, 0, 1))
    expect(daily.dailyDone(store.getProfile())).toEqual([])
  })
})

describe('D03 gün serisi (denklik sınıfları + ay/yıl sınırı)', () => {
  const at = async (now: Date, days: string[]) => {
    const { store } = await openApp()
    vi.setSystemTime(now)
    const p = store.defaultProfile()
    p.stats.activeDays = days
    return store.streak(p)
  }
  it('hiç gün yok → 0', async () => expect(await at(new Date(2026, 11, 30), [])).toBe(0))
  it('bugün çalışılmadı, dün çalışıldı → seri sürer', async () =>
    expect(await at(new Date(2026, 11, 30), ['2026-12-28', '2026-12-29'])).toBe(2))
  it('dün de çalışılmadı → 0', async () => expect(await at(new Date(2026, 11, 30), ['2026-12-28'])).toBe(0))
  it('yıl sınırı: 31 Aralık → 1 Ocak', async () =>
    expect(await at(new Date(2027, 0, 1), ['2026-12-30', '2026-12-31', '2027-01-01'])).toBe(3))
  it('artık yıl: 29 Şubat → 1 Mart', async () =>
    expect(await at(new Date(2028, 2, 1), ['2028-02-28', '2028-02-29', '2028-03-01'])).toBe(3))
})

describe('D04 ilerlemenin saklanması (entegrasyon: store + localStorage)', () => {
  it('uygulama kapanıp açılınca ilerleme kalır', async () => {
    const a = await openApp()
    a.store.recordResult({ id: 'x', skills: ['tactics'], rating: 1200, score: 1 })
    const before = a.store.getProfile().ratings.tactics
    const b = await openApp()
    expect(b.store.getProfile().ratings.tactics).toEqual(before)
    expect(b.store.getProfile().stats.solved).toBe(1)
  })
  it('bozuk kayıt varsa uygulama çökmez, sıfırdan başlar', async () => {
    disk.set(KEY, '{bozuk json')
    const { store } = await openApp()
    expect(store.getProfile().ratings.tactics.r).toBe(800)
  })
  it.each([[2, false], [3, true]])('%i gün ara → belirsizlik artar mı: %s', async (days, grows) => {
    const a = await openApp()
    a.store.updateProfile((p) => void (p.ratings.tactics = { r: 1000, rd: 60 }))
    vi.advanceTimersByTime(days * DAY)
    const b = await openApp()
    expect(b.store.getProfile().ratings.tactics.rd > 60).toBe(grows)
  })
  it('ikincil beceri, birincilin yarısı kadar etkilenir', async () => {
    const { store } = await openApp()
    const d = store.recordResult({ id: 'x', skills: ['mates', 'tactics'], rating: 1200, score: 1 })
    expect(d.mates).toBeGreaterThan(0)
    expect(Math.abs(d.tactics! - d.mates! / 2)).toBeLessThanOrEqual(1)
  })
})
