# PITLO Paddle Live Teknik Doğrulama

**Tarih:** 2027-01-02
**Ortam:** Paddle Production / Live
**Güvenlik sınırı:** Hiçbir Production ayarı değiştirilmedi; Production veritabanına yazılmadı; webhook gönderilmedi; checkout/transaction/müşteri/abonelik oluşturulmadı; gerçek ödeme yapılmadı; secret ve token değerleri raporlanmadı.

## Sonuç özeti

Paddle Live checkout bağlantısı ve webhook olay abonelikleri artık Production hesabında mevcut. Webhook imza doğrulaması, event envelope kontrolü ve webhook handler kapsamı koddan incelendi; yerel, sahte payload testleri geçtikten sonra `subscription.imported` ve `customer.imported` olaylarının daha önce handler tarafından atlandığı bulundu ve ilgili event dispatch'i düzeltildi. Abonelik/transaction upsert ve entitlement kararları kod ve mevcut unit testleriyle doğrulandı.

Live checkout açılmadı ve Production DB'ye olay işlenmedi; bu iki akış kullanıcının yasakladığı transaction/DB yazımını gerektireceğinden uçtan uca doğrulama **BLOCKED**. `subscription.imported` / `customer.imported` dispatch ve envelope kontrolü düzeltmeleri yalnızca yerel worktree'de; commit, push veya deploy yapılmadı.

Önceki lint/build denemeleri `SIGTERM` ile kesilmişti. Sonraki tekrarda tam `npm run lint` ve `npm run build`, log dosyasına yönlendirip periyodik süreç ilerlemesi izlenerek exit 0 ile tamamlandı. Build compile, TypeScript, page-data ve statik sayfa üretim adımlarının tümü geçti. Önceden ölçülen cgroup OOM/OOM-kill sayaçları sıfır, cgroup memory limiti sınırsız, disk alanı yeterliydi; başarılı build sırasında gözlenen Next.js süreci yaklaşık 720 MB RSS'yi aşmadı. Mevcut kanıt kod hatası veya OOM göstermiyor; SIGTERM'in tam göndereni araç ortamında görünmediği için önceki kesintinin kesin sinyal kaynağı belirlenemedi. Kaynak kodu veya test kapsamı azaltılmadı.

## Durum tablosu

Her satırda durumlar yalnızca `PASS`, `FAIL`, `BLOCKED` veya `NOT TESTED` olarak kullanılmıştır.

### 1. Paddle webhook

| Kontrol | Durum | Kanıt / not |
|---|---|---|
| Aktif endpoint adresi | PASS | Paddle Live'da aktif destination `https://www.pitlo.me/api/webhooks/paddle`; API version 1 ve `platform` traffic source. |
| İmza kaynağı | PASS | Route `paddle-signature` header'ını alıyor, gövdeyi `request.text()` ile ham olarak okuyor ve `PADDLE_NOTIFICATION_WEBHOOK_SECRET` ile Node SDK `webhooks.unmarshal(rawBody, secret, signature)` çağırıyor. |
| Paddle imza formatı | PASS | SDK, `ts=<unix>;h1=<hex>` header'ından timestamp'i alıyor; HMAC-SHA256 girdisi `${ts}:${rawBody}`; karşılaştırma sabit-zamanlı ve timestamp toleransı 5 saniye. Kod, [Paddle imza doğrulama dokümanı](https://developer.paddle.com/webhooks/about/signature-verification/) ile uyumlu. |
| Sahte payload ile geçerli / geçersiz / eski imza | PASS | İzole Node testlerinde yalnızca sabit, yerel test secret'ı kullanıldı. Geçerli HMAC kabul edildi; imza uyuşmazlığı, değiştirilmiş ham body ve 10 saniyelik stale timestamp reddedildi. Paddle API'ye istek gönderilmedi. |
| Bozuk JSON / eksik event envelope alanları | PASS | Bozuk JSON SDK tarafından reddediliyor. Yeni envelope guard `eventId`, `eventType`, geçerli `occurredAt` ve object `data` alanlarını kontrol edip eksik alanlarda DB işlemi öncesi hata veriyor; sahte testlerde eksikler reddedildi. |
| Header/body ön doğrulaması ve HTTP hata davranışı | PASS | İmza veya boş body yoksa route `400` döndürüyor. İmza/parsing/envelope/handler hataları safe error adıyla loglanıp `500` döndürüyor; başarısız doğrulama `2xx` olarak onaylanmıyor. |
| On `transaction.*` olayı | PASS | Live destination on olayın tamamına abone: `created`, `billed`, `updated`, `ready`, `paid`, `completed`, `past_due`, `payment_failed`, `canceled`, `revised`. Kodun her biri `handleTransaction`'a yönlendiriliyor. SDK sahte payload testi on event tipinin tamamını parse etti. |
| `subscription.*` kapsamı | PASS | Destination `activated`, `canceled`, `created`, `imported`, `past_due`, `paused`, `resumed`, `trialing`, `updated` olaylarına abone. Kod bunları `handleSubscription`'a yönlendiriyor. |
| Customer imported olayı | PASS | Destination `customer.imported` olayına abone. İncelemede bu olayın daha önce handler'a yönlendirilmediği bulundu; `customer.imported` artık `handleCustomer`'a gidiyor. |
| Eksik event type / beklenmeyen event | PASS | Eksik `eventType` envelope guard'da reddediliyor. Geçerli envelope'lu bilinmeyen event SDK tarafından generic event olarak parse ediliyor; processor'ın default branch'i event-specific DB upsert yapmadan claim'i tamamlayıp ack ediyor. Bu davranış koddan incelendi; production veya gerçek DB'de tetiklenmedi. |
| Duplicate ve sırasız event idempotency kodu | PASS | `processed_webhooks.event_id` anahtarı ve `0015_webhook_claim_leases.sql` atomik claim, 5 dakikalık lease, claim-token kontrollü complete/release kullanıyor. RPC upsert'leri Paddle resource ID'si ve `occurredAt` ile eski event'leri sınırlandırıyor. |
| Duplicate/eşzamanlı webhook DB entegrasyon testi | BLOCKED | Gerçek DB tekrar testi yapılmadı; Production DB'ye yazma yasak ve izole local DB kullanılmadı. |
| Production webhook secret eşleşmesi | BLOCKED | Vercel Production'da değişken adı mevcut; secret değeri okunmadı ve Paddle destination secret'ıyla karşılaştırılmadı. Yerel imza testleri gerçek secret'ı doğrulamaz. |

### 2. Checkout ve Production yapılandırması

| Kontrol | Durum | Kanıt / not |
|---|---|---|
| Production environment değişken adları | PASS | Vercel `pitlo` projesinde gereken Paddle variable adları `production` hedefli. Listelemede `decrypt=false` kullanıldı; değerler açılmadı. |
| Production API key / environment uyumu | PASS | Salt-okunur Paddle API root `production` ortamı ve authenticated caller döndürdü. API key değeri raporlanmadı. |
| Aktif client token biçimi | PASS | Paddle Live'da tek aktif client token var ve prefix kontrolü `live_` olarak doğrulandı. Token değeri döndürülmedi. |
| Client token deployment ile birebir eşitliği | BLOCKED | Değerleri çözmeden Vercel'deki token ile Paddle account token'ının tam eşitliği karşılaştırılmadı. Önceki public asset kontrolü deployed token'ın `live_` prefix ve Production marker taşıdığını doğrulamıştı. |
| Checkout identity signing secret minimum uzunluğu/eşleşmesi | BLOCKED | Variable adı Production'da mevcut; secret değeri/uzunluğu açılmadı. Kod en az 32 byte ister; deployed secret'ın koşulu sağladığı bu testte doğrulanmadı. |
| Product/Price ID ve tutar eşleşmesi | PASS | Live kataloğu, deployed pricing asset'leri ve önceki altı salt-okunur price preview aynı ID, USD tutarı, dönem ve 7 günlük trial ile eşleşti. |
| Default payment link ve onaylı domain | PASS | Güncel payment link HTTPS `www.pitlo.me/pricing`, query/credentials içermiyor. Paddle Live `pitlo.me` domain'ini approved gösteriyor; Paddle dokümanı onaylı apex domain'in kendisini veya `www` sürümünü kabul ediyor. [Paddle default payment link dokümanı](https://developer.paddle.com/build/transactions/default-payment-link/). |
| Pricing sayfasının checkout giriş noktası olması | PASS | `https://www.pitlo.me/pricing` önceki güvenli tarayıcı testinde HTTP 200 verdi; sayfa Paddle.js'i başlatıyor ve local fiyat/teklif kontrolünü koruyor. |
| Plan/price/period, trial ve preview doğrulamaları | PASS | Server action oturum/email, plan anahtarı, aylık/yıllık dönem, tam Product/Price ID, USD tutar, 7 günlük trial ve Paddle preview toplamını karşılaştırıyor. Bir transaction oluşturma çağrısı kodda yalnızca bu doğrulamalardan sonra; çağrı çalıştırılmadı. |
| Gerçek hosted checkout açılması | NOT TESTED | Butonun checkout transaction oluşturmasını gerektiren yol bilerek çağrılmadı. |

Production kataloğundaki eşleşmeler:

| Plan | Product ID | Dönem | Price ID | USD |
|---|---|---|---|---:|
| Starter | `pro_01m955jsgg97znvze1zvv01283` | Aylık | `pri_01m955yevqhxejcfj15xw4frhf` | $19.99 |
| Starter | `pro_01m955jsgg97znvze1zvv01283` | Yıllık | `pri_01m9563s2rv4fpxv0xsjfwfq3j` | $199.90 |
| Pro | `pro_01m9565evn2h9vv085advwmb3c` | Aylık | `pri_01m9566sjyzkezphe9vnk7r8jj` | $49.99 |
| Pro | `pro_01m9565evn2h9vv085advwmb3c` | Yıllık | `pri_01m9568ay79qyt2tejpnjdqzx6` | $499.90 |
| Advanced | `pro_01m9568xn3tg67xztwngyps9f9` | Aylık | `pri_01m956ag5a28z09yr2852yhm8h` | $99.99 |
| Advanced | `pro_01m9568xn3tg67xztwngyps9f9` | Yıllık | `pri_01m956c5wgzqmggn684sazptxy` | $999.90 |

### 3. Abonelik, entitlement ve yetkilendirme

| Kontrol | Durum | Kanıt / not |
|---|---|---|
| `transaction.completed` / `transaction.paid` sonrası active erişim kodu | PASS | TypeScript entitlement helper ve SQL `user_has_plan` active subscription için en son transaction status'unu `completed` veya `paid` gerektiriyor. Unit testi iki başarı durumunu kapsıyor. |
| `completed` / `paid` sonrası gerçek DB entitlement roundtrip | BLOCKED | Üretim veya test DB'sine subscription/transaction yazılmadı. |
| `transaction.payment_failed` / `transaction.past_due` | PASS | Paddle dokümanına göre subscription renewal payment failure transaction ve subscription'ı `past_due` durumuna getirir; handler iki olayı da kaydeder, active/trialing entitlement `past_due` için reddedilir. |
| `transaction.canceled` | PASS | Transaction `canceled` kaydedilir; active için `paid/completed` şartı sağlanmaz, trialing için `canceled` açıkça reddedilir. |
| Trial erişimi ve 7 gün | PASS | Trialing subscription, iptal/borç durumuna düşmedikçe erişebilir. Checkout validation 7 günlük trial'ı doğruluyor; altı Live price'ın trial süresi 7 gün. |
| Plan ve subscription DB eşlemesi kodu | PASS | Subscription event'i configured item'dan tier/price/product/status çözüp timestamp korumalı RPC'ye yazar; transaction event'i status/currency/total/subscription ID'yi RPC'ye yazar. |
| Paddle event'inden DB'ye gerçek plan/status roundtrip | BLOCKED | Hiçbir Production DB satırı okunmadı veya değiştirilmedi; gerçek event roundtrip yapılmadı. |
| Yetkisiz kullanıcı premium erişimi — code/unit | PASS | Checkout server action authenticated user ve email ister; analysis sunucuda kullanıcıyı ve `resolvePaddleEntitledPlan` sonucunu kontrol eder; SQL quota RPC `auth.uid()`/user ID eşitliğini zorunlu kılar. |
| Yetkisiz session / premium feature E2E | BLOCKED | Geçerli non-production test hesabı ve isolated auth/DB stack kullanılmadı. |

### 4. Test sonuçları

| Test | Durum | Sonuç |
|---|---|---|
| `npm test` | PASS | 42 test, 0 failure. Yeni webhook testleri sahte imza, stale/invalid signature, raw body değişikliği, eksik envelope alanları, 10 transaction ve 9 subscription dahil 22 event tipinin SDK parse'ını kapsıyor. Node ESM module-type uyarıları var. |
| `npm run typecheck` | PASS | TypeScript `tsc --noEmit` başarılı. |
| Değişen dosyalara ESLint | PASS | Route, webhook processor/helper/tests ve entitlement testleri lint'ten geçti. |
| Tam `npm run lint` | PASS | Son `npm run lint` çalışması exit 0 ile tamamlandı; ESLint diagnostic üretmedi. Önceki `SIGTERM` tekrarları izlenen yeni çalışmada tekrarlanmadı. |
| Production build (`npm run build`) | PASS | Son `npm run build` exit 0 ile tamamlandı: optimized compile, TypeScript, page-data ve statik sayfa üretimi başarılı. |
| Önceki `SIGTERM` denemelerinin kesin kaynağı | BLOCKED | İzlenen tam lint/build tekrarları başarılı; build sırasında kod hatası yok, gözlenen RSS yaklaşık 720 MB, önceki cgroup OOM/OOM-kill sayaçları sıfır ve cgroup memory limiti sınırsızdı. Kanıt kaynak kodu veya OOM kaynaklı bir arızayı desteklemiyor; ancak önceki SIGTERM'i gönderen dış süreç/araç bilgisi erişilebilir olmadığından kesin kaynak ve olası geçici CPU/süreç denetimi etkisi kanıtlanamadı. Mevcut çalıştırma engeli giderildi, kesin tarihsel neden doğrulanamadı. |
| Playwright local smoke | PASS | Önceki Firefox smoke 23/23 kontrol geçti; public route, pricing UI, auth form ve anonymous redirect doğrulandı. UI kodu bu doğrulama turunda değişmedi. |
| Playwright Live pricing/anonymous button | PASS | Önceki güvenli kontrol `/pricing` 200, üç aylık fiyat ve üç Subscribe butonu doğruladı; anonim tıklama sign-in hatası verdi. App POST veya Paddle payment/account mutation olmadı. Bir console error ve warning görüldü; kaynakları teyit edilmedi. |
| Playwright hosted checkout | NOT TESTED | Gerçek checkout açmak transaction oluşturma yoluna gidebileceğinden özellikle başlatılmadı. |
| Production Paddle/DB write ve webhook delivery | NOT TESTED | Hiçbir write, ödeme, checkout, transaction, müşteri, abonelik veya webhook gönderimi yapılmadı. |
| Yerel düzeltmelerin Production deployment durumu | BLOCKED | Bu doğrulama sırasında deploy/commit/push yapılmadı; yeni event dispatch ve envelope guard'ın canlı deployment'a alındığı iddia edilmiyor. |
| `git diff --check` | PASS | Final rapor ve development log güncellendikten sonra çalıştırıldı. |

## Son sorular

1. **Paddle Live entegrasyonu teknik olarak hazır mı?**
   Paddle hesabının checkout linki, domain, event subscriptions, Production API auth ve katalog doğrulandı. Yerel kod düzeltmeleri ve static/unit kontroller de geçti; ancak canlı deployment, secret eşleşmesi, DB event roundtrip ve checkout açılması doğrulanmadı. Bu nedenle uçtan uca Production readiness **BLOCKED**, tam olarak sertifikalanmış değil.

2. **Webhook abonelik durumlarını doğru güncelliyor mu?**
   İlgili transaction ve subscription event'leri handler'a yönlendiriliyor; import event'leri de düzeltildi. Entitlement statik kod ve unit seviyesinde tutarlı. Gerçek DB durum geçişleri **BLOCKED**; canlı webhook gönderimi veya DB yazımı yapılmadı.

3. **Checkout akışında kalan bir engel var mı?**
   Güncel Live default payment link mevcut ve onaylı domain ile uyumlu; kataloğa ait altı price eşleşmesi doğrulandı. Kodda bilinen bir yapılandırma engeli kalmadı. Hosted checkout transaction oluşturacağı için açılmadı; bu nedenle gerçek checkout sonucu **NOT TESTED**.

4. **Hangi testler geçti, hangileri başarısız oldu?**
   Typecheck, 42 unit test, tam `npm run lint`, tam `npm run build`, local Playwright smoke ve anonim Live pricing kontrolü geçti. Son lint/build çalışmaları exit 0; test assertion failure yok. Hosted checkout ve DB/webhook uçtan uca testleri çalıştırılmadı.

5. **Gerçek kullanıcıya açılmadan önce yapılması gereken başka bir işlem var mı?**
   Yerel webhook düzeltmelerini normal onaylı release akışıyla deploy edin; deploy sonrası health/notification teslimatlarını izleyin. Secret değerlerini göstermeden deployment webhook secret'ının destination secret ile eşleşmesini ve checkout-signing secret'ın 32-byte minimumunu doğrulayın. E2E ödeme testi bu doğrulama kapsamında yapılmadı ve yapılmamalıdır.
