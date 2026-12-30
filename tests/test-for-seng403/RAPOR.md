# SENG 403 Test Tasarımı: Satranç Öğretici

## 1. Projenin tanıtımı

Satranç Öğretici, oyuncunun seviyesini bir testle ölçen ve ona uygun ders, bulmaca ve antrenman veren Türkçe bir web uygulaması (https://chesslearner.vercel.app). React 19 ve TypeScript ile yazıldı, sunucusu yok. İlerleme tarayıcıda (`localStorage`) saklanıyor, rakip olarak Stockfish motoru kullanılıyor.

**Test edilen sürüm:** `main` dalı, commit `4bb77bd`
**Ortam:** macOS, Node 25.8, Vitest 4.1.12; sistem testleri Chromium tabanlı bir tarayıcıda
**Testlerin dayanağı:** README, PLAN.md ve ekranda kullanıcıya gösterilen kurallar
**Kapsam dışı:** ders metinlerinin içeriği, performans/yük testi, mobil görünüm, gerçek kullanıcılarla kullanılabilirlik testi

## 2. Sonuç özeti

| | Tasarlanan | Çalıştırılan | Geçen | Kalan |
|---|---|---|---|---|
| Birim (U01–U11, D01–D03) | 90 | 90 | 90 | 0 |
| Entegrasyon (D04, E01–E05) | 27 | 27 | 26 | 1 |
| Sistem (S01–S13) | 13 | 13 | 5 | 8 |
| **Toplam** | **130** | **130** | **121** | **9** |

- Çalıştırma oranı: 130 ÷ 130 = **%100**
- Geçme oranı: 121 ÷ 130 = **%93**
- Bulunan hata: **9** (4 yüksek, 2 orta, 3 düşük önemde)
- Projede önceden 234 test vardı, hepsi geçiyor. Bu sayıya dahil değiller.

**Karar: yayına hazır değil.** Yüksek önemde dört hata açık.

## 3. Hangi teknik, nerede, neden

| Teknik | Hafta | Nerede | Neden |
|---|---|---|---|
| Risk analizi | 12b | Test sırası | Her şey test edilemez, önce kullanıcıya en çok zarar verecek yerler |
| Statik test | 6 | Kod ve PLAN.md | Belge ile kod arasındaki farkları program çalışmadan bulur |
| Denklik sınıfları | 7 | U05, U08–U10, D03 | Çok sayıda girdiyi az sayıda sınıfla temsil eder |
| Sınır değer analizi | 7 | U01–U04, U06, U09, U10, E01, E03 | Uygulama puan ve süre eşikleriyle dolu, hatalar eşiklerde çıkar |
| Karar tablosu | 7 | U04, U07, U11, D02 | Sonuç birden çok koşulun birleşimine bağlı |
| Durum geçişi | 7 | D01 | Hata defterindeki kart, cevaplara göre durum değiştirir |
| Birim testi + stub/fake | 3, 10 | U, D, E01, E05 | Motorun cevabı ve saat sabitlenir, test hep aynı sonucu verir |
| Entegrasyon testi | 10 | D04, E01–E05 | Parçalar tek tek doğru olsa da birleşince bozulabilir |
| Sistem testi | 11 | S01–S13 | Kullanıcının gördüğü gerçek davranışı kontrol eder |
| Hata tahmini | 9 | S01, S03, S08–S11 | Bozuk dosya, internetsiz açılış gibi unutulan durumlar |
| Branch coverage | 9 | Bölüm 8 | Hangi kodun hiç test edilmediğini gösterir |
| Mutasyon testi | 9 | Bölüm 8 | Testlerin gerçekten hata yakalayıp yakalamadığını ölçer |
| Kabul senaryoları | 12a | Bölüm 9 | Kuralları kullanıcının diliyle yazar |

Kullanılmayanlar: MC/DC (kritik sistemler için), yük testi (sunucu yok).

## 4. Risk analizi

Risk = Olasılık (O) × Etki (E), her biri 1–3.

| # | Risk | O | E | Seviye | Puanın nedeni | Testler |
|---|---|---|---|---|---|---|
| R1 | Kullanıcı ilerlemesini kaybeder | 2 | 3 | **6** | Tek kopya tarayıcıda. Yedek yükleme dışarıdan dosya alıyor | D04, S07–S10 |
| R2 | Oyun sonucu yanlış kaydedilir | 2 | 3 | **6** | Oyun çok farklı şekillerde bitebilir | U09, S01, S02 |
| R3 | Seviye yanlış ölçülür | 2 | 3 | **6** | Bütün dersler ve bulmacalar bu puana göre seçilir | U01–U03, E03, S06 |
| R4 | Çevrimdışı açılmaz | 2 | 2 | **4** | README söz veriyor, denemesi kolay unutulur | S11 |
| R5 | Tekrar zamanı yanlış hesaplanır | 2 | 2 | **4** | Tarih hesabı, ay ve yıl sınırları | U04–U06, D01–D03 |
| R6 | Oyun analizi yanlış ya da takılıyor | 2 | 2 | **4** | Kullanıcı istediği PGN'i yapıştırabilir | E01, S03, S04 |
| R7 | Bozuk bulmaca | 1 | 2 | **2** | Veri Lichess'ten hazır geliyor | E02 |
| R8 | Yanlış metin | 2 | 1 | **2** | Veri kaybettirmez | S05, S12, S13 |

## 5. Statik test bulguları

| # | Bulgu |
|---|---|
| ST-1 | PLAN.md'ye göre Aşama 1 puanı 0–800, kodda ve ekranda 400–800 |
| ST-2 | PLAN.md'ye göre hatalar 1, 3 ve 7 gün sonra tekrar gelir. Uygulama 20 dakika, 1 gün ve 6 gün kullanıyor |
| ST-3 | Yedek yüklerken yalnızca `version` ve `ratings` alanlarının varlığına bakılıyor, içerikleri kontrol edilmiyor (`SettingsPage.tsx:23`) → BUG-01 |
| ST-4 | Hamleden sonraki kontrol, geçmişi olmayan yeni bir tahtada yapılıyor, bu yüzden tekrar görülemiyor (`PlayPage.tsx:119` ve `149`) → BUG-02 |
| ST-5 | Oyun analizinde hata yakalama yok (`AnalysisView.tsx:25`) → BUG-05 |
| ST-6 | Vite 8.3.5'te bilinen kritik bir açık var (GHSA-p4f5-76q4-ffq7). Yalnızca ağa açılmış geliştirme sunucusunu etkiler |

ST-1 ve ST-2'de testler uygulamanın ekranda gösterdiği kurala göre yazıldı. PLAN.md güncellenmeli.

## 6. Otomatik test durumları

Kod: `unit.test.ts`, `state.test.ts`, `integration.test.ts`

| ID | Test edilen | Teknik | Girdi → beklenen sonuç | Adet | Sonuç |
|---|---|---|---|---|---|
| U01 | Puandan aşama bulma | BVA | 399→0, 400→1, 799→1, 800→2 … 1999→4, 2000→5 | 12 | Geçti |
| U02 | Puana uygun rakip | BVA | 599→Acemi, 600→Başlangıç … 2899→Uzman, 2900→Tam güç | 9 | Geçti |
| U03 | Puanın alt/üst sınırı | BVA | 100'de kaybedince 100, 3200'de kazanınca 3200, RD en az 45 | 3 | Geçti |
| U04 | Cevabın notu | Karar tablosu, BVA | Aşağıdaki tablo; 7999 ms→5, 8000 ms→4 | 6 | Geçti |
| U05 | Tekrar aralığı | EP | 1. doğru→1–2 gün, 2. doğru→3–6 gün, yanlış→10 dakika | 8 | Geçti |
| U06 | Kartın zamanı geldi mi | BVA | 1 ms önce→hayır, tam zamanında→evet, 1 ms sonra→evet | 3 | Geçti |
| U07 | Bulmaca skoru | Karar tablosu | İpucusuz→1, ipucuyla→0,6, çözemedi→0 | 4 | Geçti |
| U08 | Hamle metni | EP | `e2e4`, `e7e8q` geçerli; boş, `e2e9`, `e7e8k`, `E2E4` geçersiz | 12 | Geçti |
| U09 | Beraberlik türleri | EP, BVA | Yetersiz taş, üçlü tekrar, 99 yarım hamle→sürer, 100→berabere | 4 | Geçti |
| U10 | Bulmaca seçimi | EP, BVA | Boş havuz→yok; ±150 puan: 850/1150 seçilir, 849/1151 seçilmez | 5 | Geçti |
| U11 | Değerlendirme metni | Karar tablosu | +150 beyazda `+1.5`, siyahta `-1.5`; mat `M3` / `-M3` | 6 | Geçti |
| D01 | Hata defteri | Durum geçişi | Aşağıdaki tablo | 5 | Geçti |
| D02 | Günlük plan | Karar tablosu | 15/30/45 dakika × tekrar var/yok → görev listesi | 8 | Geçti |
| D03 | Gün serisi | EP | Dün çalışıldı→sürer, bir gün boş→0, 31 Aralık→1 Ocak, 29 Şubat | 5 | Geçti |
| D04 | İlerlemeyi saklama | Entegrasyon | Kapat-aç→ilerleme kalır, bozuk kayıt→çökmeden baştan başlar | 5 | Geçti |
| E01 | Oyun analizi | Stub, BVA | Kayıp 9,9→iyi, 10,1→yanlışlık, 20,1→hata, 30,1→büyük hata | 7 | Geçti |
| E02 | 11.454 bulmaca + chess.js | Entegrasyon | Bütün hamleler yasal, mat bulmacaları matla bitiyor | 1 | Geçti |
| E03 | Seviye tahmini + oyunsonu verisi | BVA | 899→Vezir matı, 900→Kilit kareler … 1700→Philidor | 6 | Geçti |
| E04 | Atlama sınavı + bulmaca verisi | Entegrasyon | Her aşamada hedef puanın ±150 çevresinde en az 12 bulmaca var | 5 | **1 kaldı** (Aşama 5: 0 bulmaca) |
| E05 | Rakibin hamle seçimi | Stub | Uzman hep en iyiyi, Acemi bazen zayıf hamleyi oynar | 3 | Geçti |

**U04 karar tablosu**

| | K1 | K2 | K3 | K4 | K5 |
|---|---|---|---|---|---|
| Çözdü mü? | H | E | E | E | E |
| İpucu aldı mı? | – | E | H | H | H |
| Süre | – | – | 8 sn'den kısa | 8 sn ve üstü | bilinmiyor |
| **Not** | 0 | 3 | 5 | 4 | 4 |

**D01 durum geçişi**

| Durum | Doğru | Yanlış | Aynı hata yine eklenirse |
|---|---|---|---|
| Defterde yok | Değişmez | – | → 0 doğru (20 dakika sonra sorulur) |
| 0 doğru | → 1 doğru (1 gün) | 0 doğru | 0 doğru, kopya oluşmaz |
| 1 doğru | → 2 doğru (6 gün) | → 0 doğru | → 0 doğru |
| 2 doğru | → defterden çıkar | → 0 doğru | → 0 doğru |

Test edilen geçişler: doğru yol (0→1→2→çıkar), 2 doğrudan sonra yanlış, 0 doğrudayken tekrar ekleme ve defterde olmayan kart. Tablodaki diğer geçişler test edilmedi.

## 7. Sistem testleri

Uygulamanın üretim derlemesi tarayıcıda açıldı. Tıklamalar ve form girişleri bir betikle yapıldı. S01, S02 ve S06'da rakip hep aynı hamleleri oynasın diye motorun yerine stub kullanıldı; S03 ve S04'te gerçek Stockfish çalıştı.

| ID | Adımlar | Beklenen | Gerçekleşen | Sonuç |
|---|---|---|---|---|
| S01 | Motora karşı oyna, atları ileri geri oynayıp aynı pozisyonu 3 kez oluştur | Oyun berabere biter, `1/2-1/2` kaydedilir | "Üçlü tekrar — berabere" yazıyor ama oyun bitmiyor. "Terk et" ile çıkınca `0-1` kaydediliyor | **Kaldı** BUG-02 |
| S02 | Aynı ekranda 4 hamlede mat et | "Kazandın", `1-0` kaydedilir | Beklendiği gibi | Geçti |
| S03 | Oyun analizi: `[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]` ile başlayan PGN'i yapıştır | Analiz ya da anlaşılır hata mesajı | "Oyun analiz ediliyor…" ekranı kapanmıyor. Konsol: `Invalid move: Kd2` | **Kaldı** BUG-05 |
| S04 | `1. f3 e5 2. g4 Qh4#` yapıştır | g4 büyük hata, Qh4# en iyi | Beklendiği gibi | Geçti |
| S05 | Hız taktiği (rekor 0): 1 doğru, 3 yanlış | "Yeni rekor!" | "En iyi skorun: 1" | **Kaldı** BUG-07 |
| S06 | Seviye testinin 12. sorusunu tahmin 1316 iken kaybet | "Sonuçları gör" düğmesi | Lucena'nın yerine yeni oyunsonu (Kilit kareler, 0/14) açıldı, düğme yok | **Kaldı** BUG-03 |
| S07 | Geçerli yedek dosyası yükle | "İlerleme yüklendi", puanlar gelir | Beklendiği gibi | Geçti |
| S08 | İçinde `merhaba` yazan dosya yükle | Hata mesajı, ilerleme korunur | Beklendiği gibi | Geçti |
| S09 | `{"version":2,"ratings":{}}` yükle | Hata mesajı, ilerleme korunur | Beklendiği gibi | Geçti |
| S10 | `{"version":1,"ratings":{}}` yükle, Müfredat'ı aç | Hata mesajı, ilerleme korunur | "İlerleme yüklendi" yazdı, sonra boş sayfa. Yeniden açınca da boş | **Kaldı** BUG-01 |
| S11 | Uygulamayı ilk kez aç, bağlantıyı kes, sayfayı yeniden aç | Uygulama açılır (README: "çevrimdışı çalışır") | Boş sayfa | **Kaldı** BUG-04 |
| S12 | S05'in sonunda başlığa bak (süre bitmedi) | Üç hata yapıldığını söyler | "Süre doldu!" | **Kaldı** BUG-08 |
| S13 | S04'teki gibi başlıksız PGN'de sayfa başlığına bak | "İçe aktarılan oyun" | "? – ?" | **Kaldı** BUG-09 |

## 8. Testler ne kadar iyi?

**Coverage** (hesaplama kodu: `core`, `engine`, `board/*.ts`, `puzzles.ts`, `analysis.ts`)

| | Önce (234 test) | Sonra (351 test) |
|---|---|---|
| Statement | %20 | %61 |
| Branch | %19 | %60 |

Kalan kısmın çoğu motor bağlantısı (`engine.ts`) ve ses (`sound.ts`). İkisi de tarayıcı istiyor. Ekran bileşenleri (`.tsx`) bu ölçüme dahil değil.

**Mutasyon testi:** Kodun kopyasına elle seçilmiş 20 küçük hata kondu (`>=` yerine `>`, 0,5 yerine 1 gibi).

| | Yakalanan | Skor |
|---|---|---|
| Önceki testler | 0 / 20 | %0 |
| Yeni testler | 19 / 20 | **%95** |

Mutantlar yeni testlerin hedeflediği dosyalardan seçildi. Skor bütün projeyi temsil etmez.

**Yaşayan mutant:** seviye testinde adımın küçülme oranı `0.72` → `0.95`. PLAN.md yalnızca "adım her soruda küçülür" diyor, oran vermiyor. Yani mutant da kurala uyuyor. Önce gereksinim netleşmeli.

## 9. Kabul senaryoları

```gherkin
Feature: Motora karşı oyun ve ilerleme

  Scenario: Üçlü tekrar beraberliktir                      # S01, kaldı
    Given motora karşı oyunda aynı pozisyon iki kez oluşmuş
    When aynı pozisyon üçüncü kez oluşur
    Then oyun "Berabere" sonucuyla biter
    And oyun geçmişinde sonuç "1/2-1/2" görünür

  Scenario Outline: Yedek dosyası yükleme                  # S07–S10
    Given taktik puanım 1200
    When "<dosya>" dosyasını yüklerim
    Then "<mesaj>" mesajını görürüm
    And taktik puanım <puan> olur
    Examples:
      | dosya                     | mesaj             | puan |
      | puanı 1777 olan yedek     | İlerleme yüklendi | 1777 |
      | JSON olmayan dosya        | Dosya okunamadı   | 1200 |
      | puanları eksik olan yedek | Dosya okunamadı   | 1200 |   # kaldı

  Scenario: Seviye testi 12 soruda biter                   # S06, kaldı
    Given seviye testinin 12. sorusundayım
    When soruyu tamamlarım
    Then sonuçlarımı görebilirim
```

## 10. Hata raporları

Hepsinin ortamı: commit `4bb77bd`, üretim derlemesi, Chromium tabanlı tarayıcı, macOS. Durum: Yeni. Adımlar ve sonuçlar için belirtilen teste bakın.

| ID | Başlık | Test | Önem | Öncelik | Gerekçe |
|---|---|---|---|---|---|
| BUG-01 | Puanları eksik yedek dosyası uygulamayı kalıcı olarak boş sayfaya çeviriyor | S10 | Yüksek | Orta | Kayıtlı ilerleme bozuluyor. Ama uygulamanın kendi ürettiği yedekte olmaz |
| BUG-02 | Üçlü tekrarda oyun bitmiyor, çıkınca yenilgi kaydediliyor | S01 | Yüksek | Yüksek | Yanlış sonuç kaydediliyor, normal oyunda karşılaşılabilir |
| BUG-03 | Seviye testinin son sorusu cevaptan sonra değişiyor | S06 | Yüksek | Yüksek | Yeni kullanıcının ilk deneyimi. Tahmin 900, 1300 ya da 1700'e yakınsa oluyor |
| BUG-04 | İlk ziyaretten sonra çevrimdışı açılmıyor | S11 | Yüksek | Orta | README'deki özellik çalışmıyor, internet gelince düzeliyor |
| BUG-05 | Özel pozisyonla başlayan PGN'de analiz sonsuza kadar bekliyor | S03 | Orta | Orta | Özellik kullanılamıyor, sayfayı değiştirerek çıkılabiliyor |
| BUG-06 | Aşama 5 atlama sınavı 3100 puan hedefliyor, en zor bulmaca 2920 | E04 | Orta | Orta | Sınav söylenen seviyede bulmaca veremiyor |
| BUG-07 | Rekor kırılınca "Yeni rekor!" görünmüyor | S05 | Düşük | Orta | Skor doğru kaydediliyor, yalnızca mesaj yanlış |
| BUG-08 | Üç hatayla biten hız taktiğinde "Süre doldu!" yazıyor | S12 | Düşük | Düşük | Yalnızca metin |
| BUG-09 | Başlıksız PGN'de sayfa başlığı "? – ?" | S13 | Düşük | Düşük | Yalnızca metin |

**Örnek ayrıntılı rapor: BUG-02**

- **Adımlar:** 1) Motora karşı → Beyaz → Oyunu başlat. 2) `Nf3`, `Ng1`, `Nf3`, `Ng1` oyna; rakip `Nf6`, `Ng8`, `Nf6`, `Ng8` oynar. 3) Ekrana bak. 4) "Terk et"e bas.
- **Beklenen:** 2. adımdan sonra oyun berabere biter. Kaynak: üçlü tekrar kuralı ve ekrandaki "Üçlü tekrar — berabere" yazısı.
- **Gerçekleşen:** Oyun açık kalıyor. "Terk et"ten sonra "Kaybettin" yazıyor ve `0-1` kaydediliyor.
- **Neden:** Kontrol, hamle geçmişi olmayan bir tahtada yapılıyor (ST-4). U09 geçiyor, çünkü kuralın kendisi doğru. Hata iki parçanın birleştiği yerde.

**Düzeltmeden sonra:** ilgili kalan test tekrar çalıştırılır (onay testi), ardından otomatik testlerin hepsi (regresyon). BUG-02 için ayrıca S02.

## 11. Testleri çalıştırma

```bash
npm install
npx vitest run tests/test-for-seng403
```

E02 bütün bulmacaları oynattığı için yaklaşık 20 saniye sürer. **E04 (Aşama 5) bilerek kalıyor:** BUG-06 düzelince geçecek.

Coverage için bir kez ek paket gerekir:

```bash
npm install --no-save @vitest/coverage-v8@4.1.12
npx vitest run --coverage --coverage.reportOnFailure
```
