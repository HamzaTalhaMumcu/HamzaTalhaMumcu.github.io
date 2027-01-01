# PITLO — Teknik Değerlendirme Raporu

**Son güncelleme:** 1 Ocak 2027

**Kapsam notu:** Kaynak kodu, SQL migration'ları, yapılandırmalar ve dokümantasyon incelendi; bu oturumda production DB/deploy işlemi yapılmadı. `.env` / `.env.local` / `.env.example` içerikleri okunmadı veya yazdırılmadı. Bu frontend cleanup/redesign turunda `npm run typecheck`, `npm run lint`, `npm test` (35/35) ve `npm run build` başarılı oldu. `0001`–`0015` migration CI doğrulaması daha önce temiz GitHub runner'ında başarıyla tamamlandı (run `53115092924`); bu oturumda production veya Supabase DB işlemi yapılmadı. Önceki local CLI/Postgres rol sorunu tarihsel olarak çözülmüş sayılmıyor, fakat final CI runner'ında tekrarlanmadı.

| Kontrol | Sonuç |
|---|---|
| TypeScript (`npm run typecheck`) | ✅ Hata yok |
| ESLint (`npm run lint`) | ✅ Hata yok |
| Birim testleri (`npm test`) | ✅ 35/35 geçti (önceki 32/32) |
| Production build (`npm run build`) | ✅ Başarılı (Next.js 16.3.8, tüm rotalar derlendi) |
| CLI `supabase db reset --local` | ✅ Temiz GitHub Actions runner'ında başarılı (run `53115092924`); local eski rol hatası bu turda yeniden denenmedi |
| Geçici Postgres'te migration + webhook SQL testleri | ✅ `0001`–`0015` uygulandı; lease/token/grant/upsert ve iki-session claim testi geçti |
| Yerel public-route HTTP smoke | ✅ `/`, `/login`, `/welcome`, `/sitemap.xml` 200; `/support` 404; sitemap'te Support yok |
| Playwright UI smoke | ⚠️ Tarayıcı etkileşimi/viewport testi çalıştırılamadı; bu ortamda local browser runner yok |
| Değişiklik durumu | ✅ Support landing cleanup ve frontend redesign uygulandı; `0014`/`0015` production'a uygulanmadı |

---

## 1. Mimari Analiz

Proje, **Next.js 16 App Router** tabanlı, Supabase destekli ve Paddle ile ücretlendirilen bir SaaS uygulaması:

- **Sunum katmanı:** `src/app` altında route grupları:
  - `(auth)`: login, signup, forgot-password, update-password
  - `(app)`: dashboard, projeler, kampanyalar, profil, feedback
  - Herkese açık sayfalar: `/`, `/pricing`, `/privacy`, `/terms`, `/refunds`, `/welcome`; checkout sonrası `/welcome` `noindex`
  - API: `src/app/api/webhooks/paddle/route.ts`, `src/app/auth/callback/route.ts`
- **Sunucu mantığı:** Next.js Server Actions (`src/lib/actions/*`) ve server-only yardımcı modüller (`src/lib/supabase/*`, `src/lib/paddle/*`, `src/lib/billing/*`, `src/lib/security/*`, `src/lib/auth/*`).
- **Edge proxy ve CSP:** `src/proxy.ts` (Next.js 16 `proxy` convention) nonce üretir, CSP'yi hem request hem response header'ına yazar, güvenlik header'larını ekler ve korumalı rotaları yönlendirir. Eski `src/middleware.ts` kaldırılmıştır. Supabase connect-src host'ları `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` üzerinden türetilir.
- **Kimlik doğrulama:** Supabase Auth + `@supabase/ssr` cookie tabanlı oturum. `src/lib/supabase/middleware.ts` oturumu yeniler; `x-nonce` ve request header'ları `NextResponse.next({ request: { headers } })` ile aktarılır. Login/signup ve `/auth/callback` yönlendirmeleri `sanitizeNextPath` ile doğrulanır.
- **Veritabanı:** Supabase PostgreSQL, **15 migration (`0001`–`0015`)**, tüm ana tablolarda RLS etkin. `0014_security_and_integrity.sql` integrity düzeltmelerini; `0015_webhook_claim_leases.sql` webhook claim lease kurtarmasını ekler. **Bu migration'lar production'a uygulanmamıştır.**
- **AI motoru:** Sunucu tarafında ürün/rakip URL'si `src/lib/security/public-url.ts` (`readPublicHtmlPage`) ile HTTPS üzerinden çekilir; özel/loopback/link-local/reserved IP'ler `net.BlockList` ile engellenir, DNS lookup sabitlenir, redirect/boyut/timeout/content-type kontrolleri uygulanır. Sonuç Gemini'ye gönderilir; `save_project_insights` / `save_hook_variants` atomik RPC'leriyle plana göre filtrelenerek kaydedilir.
- **Billing:** Paddle Billing (yalnızca Production'a kilitli), server-side transaction oluşturma, HMAC imzalı checkout kimliği, exact fiyat/ürün/7 gün trial doğrulaması, webhook ile müşteri/abonelik/transaction senkronizasyonu, hosted customer portal ve mevcut aboneliklerde preview + onaylı upgrade akışı.
- **Dağıtım/araçlar:** Vercel uyumlu Next.js yapısı + `@vercel/analytics`; CI workflow'u (`.github/workflows/ci.yml`) typecheck/lint/test, migration sırası ve local Supabase migration reset doğrulaması yapar. Supabase production migration deploy adımı bilinçli olarak devre dışıdır (`if: ${{ false }}`). `opencode.json` MCP sunucularını ve izin kurallarını tanımlar; `.agents/skills/` altında 14 proje-özel Skill bulunur.

---

## 2. Teknolojiler ve Bağımlılıklar

**Ana bağımlılıklar:**
- `next` 16.3.8, `react` / `react-dom` 19.2.8
- `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.117.2
- `@paddle/paddle-js` 1.6.6 (client), `@paddle/paddle-node-sdk` 3.12.0 (server)
- `@vercel/analytics` 2.0.1

**Geliştirme bağımlılıkları:** TypeScript 5, ESLint 9 + `eslint-config-next`, Tailwind CSS 4 + `@tailwindcss/postcss`, `@types/node` 20.

**Güncel gözlemler (önceki rapora göre değişiklikler):**
- ✅ `package.json` içine `test` script'i (`node --test "src/lib/**/*.test.mjs"`) ve `engines.node >= 24` eklendi. Testler `.mjs` içinden doğrudan `.ts` import ediyor; Node type-stripping kullanılıyor.
- ⚠️ Plan limitleri/fiyatlar hâlâ birden fazla yerde tekrar ediyor: `src/lib/billing/config.ts`, `src/lib/billing/plan-access.ts`, `src/lib/billing/plans.ts`, `src/lib/billing/paddle-tiers.ts`, `README.md`/`docs/*`, testler ve SQL (`0014` içindeki `authoritative_analysis_limit` dahil). Tek kaynak (DB veya config) tercih edilmeli; drift riski devam ediyor (P3).

---

## 3. Entegrasyon İncelemeleri

### Supabase
- İki istemci ayrımı doğru kurgulanmış: kullanıcı bağlamı için publishable/anon key + cookie (`src/lib/supabase/server.ts`), yalnızca server-only admin işlemleri için secret/service-role key (`src/lib/supabase/server-internal.ts`).
- `server-only` kullanımı ve `SUPABASE_SERVER_*` fallback'leri iyi.
- RLS tüm tablolarda açık; `subscriptions`, `customers`, `ai_usage`, `processed_webhooks`, `paddle_transactions` için kullanıcı yazma policy'si yok, admin erişimi service role üzerinden.
- `ai_usage` ve kota tüketimi artık `save_project_insights` / `save_hook_variants` / `consume_ai_generation` RPC'lerinde atomik; limit istemciden gelen `p_limit` yerine DB'deki `authoritative_analysis_limit` ile yeniden hesaplanıyor.
- `0013`–`0015` migration'ları proje limiti, kota, kampanya, Brand Brain alanları, RLS sahiplik zinciri, downgrade davranışı ve webhook claim lease'lerini DB seviyesinde koruyor. **Ancak `0014` ve `0015` production veritabanına uygulanana kadar bu DB düzeltmeleri production'da etkin değildir.**
- `src/lib/supabase/types.ts` yeni RPC'ler ve `processed_webhooks` şemasıyla güncellendi.

### Vercel
- Standart Next.js dağıtımı; `@vercel/analytics` root layout'ta.
- ✅ Eski `next.config.ts` içindeki sabit `serverActions.allowedOrigins` kaldırıldı; Vercel preview dağıtımlarında (`*.vercel.app`) origin doğrulaması sorunu giderildi.
- ⚠️ `CNAME` dosyası `pitlo.me` (apex) diyor; metadata/sitemap/robots ise `https://www.pitlo.me` kullanıyor. Canonical alan adı ve DNS yönlendirmesi (apex → www veya tersi) hâlâ netleştirilmelidir (P3).
- Production deploy ve production env değişikliği owner onayına bağlı; OpenCode config'inde `vercel --prod*`, `vercel deploy --prod*`, `vercel env pull/rm/add*` işlemleri `deny`.

### Paddle
- Production'a kilitleme (`NEXT_PUBLIC_PADDLE_ENV === "production"`, `live_` client token), SDK ile webhook imza doğrulaması, fiyat/ürün/7 gün trial doğrulaması ve sunucu tarafında fiyat preview/quote eşleştirmesi güçlü taraflar.
- Checkout `customData` içinde HMAC imzalı `userId`/`userEmail` taşınıyor ve webhook tarafında `timingSafeEqual` ile doğrulanıyor. `0014` sonrası müşteri-abonelik eşleştirmesi yalnızca doğrulanmış kimlik veya mevcut bağ üzerinden yapılıyor; e-posta eşleştirmesi kaldırıldı.
- Webhook işleyicisi customer, subscription ve transaction yaşam döngüsü event'lerini işliyor: transaction `created`, `billed`, `updated`, `ready`, `paid`, `completed`, `past_due`, `payment_failed`, `canceled`, `revised`. `0015` claim-token'lı tamamla/bırak ve beş dakikalık stale-lease kurtarması ekler.
- `resolvePaddleEntitledPlan` ve SQL `user_has_plan` aynı kuralı uyguluyor: abonelik iptal edilmemiş ve `provider_subscription_id` mevcut; `active` için en son transaction `completed`/`paid`; `trialing` için en son transaction `past_due`/`canceled` değilse erişim var.
- Plan yükseltme akışı Paddle `previewUpdate` ile tutarı doğrulayıp `subscriptions.update` çağırıyor; `onPaymentFailure: "prevent_change"` kullanılıyor. `getAuthorizedUpgrade` artık ham `plan_id` yerine etkin entitled planı kullanıyor.
- `/pricing` ve `PlanUpgradeProvider` artık `src/lib/paddle/client.ts` üzerinden tek Paddle.js instance'ı ve merkezi event dağıtımı kullanıyor.

### OpenCode / MCP / CI
- `opencode.json`: `supabase-pitlo` (`read_only=true`, proje ref `zrcjjisdqvzzowtpdjjd`), `paddle-sandbox`, `vercel`, `github`, local `playwright`; `paddle-live` `disabled: true`. `.env*` read/edit deny; blanket shell allow kaldırıldı, rutin komutlar tam eşleşmeye daraltıldı; production komutları ve GitHub/Vercel yazma araçları deny.
- ⚠️ `opencode mcp list`: `playwright` bağlı; `paddle-live` disabled; `github`, `paddle-sandbox`, `supabase-pitlo`, `vercel` OAuth girişi bekliyor (`needs authentication`).
- ✅ Önceki geniş `shell` allow kaldırıldı, rutin komut izinleri tam komut eşleşmesine daraltıldı.
- CI: `.github/workflows/ci.yml` typecheck/lint/test + migration sıra/config doğrulaması ve local Supabase DB reset ile migration uygulama testi yapacak; build/Playwright e2e job'u içermiyor.

---

## 4. Değişiklik Özeti ve Önceliklendirilmiş Bulgular

### 4.0 Önceki → Güncel Durum Özeti

| # | Önceki bulgu | Önceki öncelik | Güncel durum | Güncel öncelik |
|---|---|---|---|---|
| 1 | CSP nonce request'e iletilmiyor | P0 | ✅ Çözüldü (`src/proxy.ts`) | Kapalı |
| 2 | AI kotası üretimden önce tüketiliyor | P1 | ✅ Çözüldü (atomik RPC) | Kapalı |
| 3 | Çok adımlı DB yazmaları atomik değil | P1 | ✅ Çözüldü (RPC'ler; `0014` uygulanmalı) | Kapalı* |
| 4 | SSRF IPv4-mapped IPv6 / DNS rebinding | P1 | ✅ Çözüldü (`public-url.ts`) | Kapalı |
| 5 | Paddle trial/webhook yaşam döngüsü riskleri | P1 | ✅ Kod ve migration hazır (`0014`/`0015`; production onayı bekliyor) | Kapalı* |
| 6 | Müşteri e-posta eşleştirmesi / `user_id` ezilmesi | P1 | ✅ Çözüldü (`0014`; `0014` uygulanmalı) | Kapalı* |
| 7 | Kampanya RLS zinciri zayıf | P2 | ✅ Çözüldü (`0014`; `0014` uygulanmalı) | Kapalı* |
| 8 | Downgrade trigger'ları meşru güncellemeleri engelliyor | P2 | ✅ Çözüldü (`0014`; `0014` uygulanmalı) | Kapalı* |
| 9 | Plan/abonelik durumu tutarsızlıkları | P2 | ✅ Büyük ölçüde çözüldü (küçük isimlendirme/UX notu kaldı) | Kapalı / P3 not |
| 10 | Paddle.js iki kez başlatılıyor | P2 | ✅ Çözüldü (singleton) | Kapalı / P3 edge not |
| 11 | Login sonrası `next` dikkate alınmıyor | P2 | ✅ Çözüldü (`sanitizeNextPath` + callback) | Kapalı |
| 12 | CSP'de sabit Supabase host'u | P2 | ✅ Çözüldü (env'den türetme) | Kapalı |
| 13 | CI / migration / config boşlukları | P2 | ✅ Temiz CI runner'ında migration uygulama doğrulandı; browser e2e boşluğu sürüyor | Açık P3 |
| 14 | Dokümantasyon güncelliği | P2 | ✅ Çözüldü (README + docs + changelog + log) | Kapalı / `.env.example` doğrulanamadı |
| P3-1 | Ham hata mesajlarının istemciye sızması | P3 | ✅ Çözüldü (güvenli mesaj + log) | Kapalı |
| P3-2 | Gemini hata gövdesinin loglanması | P3 | ✅ Çözüldü (gövde loglanmıyor) | Kapalı |
| P3-3 | Server action performansı / gereksiz sorgular | P3 | ⚠️ Devam ediyor | Açık P3 |
| P3-4 | Paddle `ready` yarım checkout'lar | P3 | ⚠️ Doğrulanmalı | Açık P3 |
| P3-5 | Export kilidi client-side | P3 | ⚠️ Devam ediyor | Açık P3 |
| P3-6 | Kopya plan/fiyat tanımları | P3 | ⚠️ Devam ediyor | Açık P3 |
| P3-7 | SEO sitemap / hero / canonical | P3 | ✅ Sitemap ve hero güncel; CNAME/canonical DNS kararı açık | Açık P3 |
| P3-8 | Supabase `.temp` repo hijyeni | P3 | ⚠️ Kısmen çözüldü (`.gitignore` eklendi; takipli dosyalar index'te) | Açık P3 |
| Yeni-2 | Server Action catch blokları auth redirect sinyalini yutuyordu | P2 | ✅ Çözüldü (kontrollü auth hata dönüşü) | Kapalı |

`*` `0014`/`0015` migration'ları kodda hazır olsa da production'a uygulanmadan ilgili DB düzeltmeleri production'da etkin olmaz.

---

### 4.1 Güncel Açık Bulgular

### 🔴 P0 — Kritik

**Açık P0 bulgu yok.** Önceki P0 CSP nonce bulgusu `src/proxy.ts` ile kapatıldı; ancak production'da CSP/checkout hydration doğrulaması deployment sonrası yapılmalıdır (bkz. Bölüm 5).

---

### 🟠 P1 — Yüksek

#### Yeni-1. `0014`/`0015` production'a uygulanmadı — DB düzeltmeleri henüz etkin değil
**Dosyalar:** `supabase/migrations/0014_security_and_integrity.sql`, `docs/deployment.md`, `.github/workflows/ci.yml`

`0014` migration'ı; atomik AI/kampanya RPC'leri, trial-aware `user_has_plan`, güçlendirilmiş kampanya RLS zinciri, downgrade-safe trigger'lar, doğrulanmış Paddle kimlik bağlama ve webhook claim/release fonksiyonlarını içerir. `0015` ise webhook için stale-lease kurtarması ekler. Ancak:
- Migration production veritabanına uygulanmamıştır (owner onayı gerekli; otomatik production migration deploy job'u `if: ${{ false }}` ile kapalı).
- Önceki local CLI denemesinde `FATAL: role "postgres" does not exist` görüldü ve geçici PostgreSQL üzerinde migration assertions çalıştırıldı. Daha sonraki temiz GitHub Actions run `53115092924` ise `supabase start`, `supabase db reset`, `0001`–`0015` uygulaması, şema/webhook/RLS assertion'ları ve cleanup adımlarını başarıyla tamamladı. Eski local hatanın kesin kökü hâlâ bilinmiyor; CI sonucu artık migration doğrulamasını karşılıyor.
- Production migration deploy işi hâlâ bilinçli olarak kapalıdır; başarılı CI, production DB durumunu veya cutover onayını kanıtlamaz.
- `0014` ve `0015` SQL syntax'ı, sıralı uygulaması, claim/release/complete token sahipliği, beş dakika sonrası stale recovery, service-role grant sınırı ve transaction/subscription upsert idempotency'si geçici PostgreSQL üzerinde doğrulandı. İki bağımsız oturumla aynı event için tek `claimed` ve tek `busy` sonucu gözlendi. Her migration dosyası transaction içinde uygulandı; kasıtlı hata enjekte ederek rollback davranışı ayrıca test edilmedi.
- Uygulama kodu yeni RPC'leri (`save_project_insights`, `save_hook_variants`, `create_draft_campaign`, yeni claim/complete/release webhook RPC'leri) çağırdığından, `0014`–`0015` uygulanmadan production'a deploy edilirse ilgili akışlar hata verecektir.

**Öneri:** Owner onayıyla önce non-production ortamda `0001`–`0015` uygulanıp SQL/RPC'ler doğrulanmalı, ardından production migration ve deploy sırası koordine edilmelidir. Migration history asla yeniden yazılmamalıdır.

---

### 🟡 P2 — Orta

#### Açık-1. CI ve repo hijyeni boşlukları (önceki #13)
**Dosyalar:** `.github/workflows/ci.yml`, `.github/workflows/supabase-migrations.yml`, `.gitignore`, `supabase/config.toml`

**Kısmen çözülenler:** Node 24 + `npm ci` ile typecheck/lint/test CI workflow'u eklendi; `package.json` `test` script'i ve `engines` tanımlandı; `supabase/config.toml` dolduruldu; `.gitignore` içine `supabase/.temp/` eklendi. CI şimdi local Supabase stack'te `supabase db reset --local` ile migration'ları da uyguluyor.
**Kalanlar:**
- Local migration reset adımı bu oturumda çalıştırılamadı (Docker DB container'ı `exit 1` ile başladı); CI job'u üzerinde henüz doğrulanmadı.
- Production migration deploy job'u bilinçli olarak kapalı; otomatik uygulama owner onayı olmadan açılmamalıdır.
- `supabase/.temp/cli-latest` ve `supabase/.temp/linked-project.json` hâlâ git tarafından takip ediliyor (`.gitignore` sonradan eklendiğinden index'ten çıkarma gerekir).
- `.agents/`, `.vscode/`, `skills-lock.json` takipsiz durumda; proje Skill'leri commit edilecekse repo hijyeni politikası netleştirilmelidir.

#### ✅ Açık-2. `opencode.json` shell izinleri `.env*` dosyalarını dolaylı yoldan okuyabilirdi
**Durum:** `shell` için blanket `*` allow kaldırıldı; önceden onaylanan rutin komutlar artık tam eşleşmeyle allow ediliyor. Diğer shell komutları genel izin akışına tabidir. `.env*` read/edit deny kuralları korunmuştur.

#### ✅ Açık-3. Webhook claim lease'i ve çökme sonrası kurtarma
**Durum:** Yeni `0015_webhook_claim_leases.sql` migration'ı `processing`/`processed` durumu, beş dakikalık lease, claim token'ı ile sahiplik doğrulaması ve stale claim yeniden edinimini ekler. Eşzamanlı aktif claim `busy` olarak döner ve webhook route'u 500 yanıtıyla Paddle retry'ını teşvik eder. **DB davranışı migration uygulanana kadar etkin değildir.**

#### ✅ Açık-4. Paddle.js singleton `null` init sonucu
**Durum:** `initializePaddle` `null`/`undefined` ile resolve ederse aynı config için saklanan promise temizleniyor; sonraki çağrı yeniden deneyebiliyor.

#### ✅ Yeni-2. Server Action wrapper'ları auth redirect kontrol akışını yutuyordu
**Dosyalar:** `src/lib/actions/brand.ts`, `src/lib/actions/campaigns.ts`
**Sorun:** State-returning action wrapper'ları içinde çağrılan fonksiyonlar `redirect("/login")` fırlatıyordu. Next.js redirect bir kontrol akışı exception'ı olduğundan wrapper `catch` bunu yakalayıp `NEXT_REDIRECT` bilgisini form state'e çevirebilirdi.
**Düzeltme:** Wrapper kullanılan action'larda login yönlendirmesi yerine kullanıcıya gösterilebilir, kontrollü auth hatası döndürülüyor; wrapper dışındaki action redirect davranışları değişmedi.

---

### 🔵 P3 — Düşük / İyileştirme

- **Server action'ların performansı:** `createAdminClient()` bazı akışlarda (özellikle webhook claim/handle/release adımlarında) birden fazla kez oluşturuluyor; `resolvePaddleEntitledPlan` her layout/page/action'da ek DB sorgusu yapıyor. `force-dynamic` tüm uygulamada açık (`src/app/layout.tsx`) — CSP nonce için gerekli olsa da caching/istek başına tekrar eden sorgular gözden geçirilebilir.
- **Paddle işlemlerinde yarım kalan checkout'lar:** Kullanıcı Paddle overlay'i kapatırsa `ready` durumunda transaction kalabilir; Paddle tarafında otomatik temizlenme politikası doğrulanmalı.
- **Dışa aktarma (export) kilidi client-side:** `ExportResults` içinde Pro plan kontrolü yalnızca `FeatureUpgradeButton` üzerinden yapılıyor; dışa aktarılan veriler zaten kullanıcıya gösterilen filtrelenmiş veriler olduğu için kritik veri sızıntısı değil, ancak sunucu tarafı doğrulama/rate limit düşünülebilir.
- **Kopya plan/fiyat tanımları:** Limitler ve fiyatlar `config.ts`, `plan-access.ts`, `plans.ts`, `paddle-tiers.ts`, testler, `README.md`/`docs/*` ve `0014` SQL içinde tekrar ediyor; tek kaynak tercih edilmeli.
- **SEO / canonical tutarlılığı:** Ana sayfa başlığı/hero ve sitemap güncel; `/support` kaldırıldı, `/welcome` `noindex`. `CNAME` (`pitlo.me` apex) ile metadata/sitemap (`https://www.pitlo.me`) farklı; DNS/canonical kararı owner tarafından doğrulanmalı.
- **Supabase `.temp` dosyaları:** `.gitignore` güncellendi ancak daha önce takibe alınmış `supabase/.temp/cli-latest` ve `supabase/.temp/linked-project.json` index'te duruyor; `git rm --cached` benzeri temizlik owner onayıyla yapılmalı.
- **Platform/abonelik isimlendirmesi:** `hasExistingPaddleSubscription` yardımcısı eklendi ve `getAuthorizedUpgrade` etkin planı kullanıyor; `past_due` bir abonelik hâlâ "mevcut abonelik" sayılarak upgrade akışını doğru şekilde subscription-update'e yönlendiriyor. Ancak provider prop adı `hasActiveSubscription` olarak kaldığı için UI'da etkin plan `free` iken "aktif abonelik" ifadesi kafa karıştırabilir; küçük UX/isimlendirme iyileştirmesi düşünülebilir.
- **`.env.example` doğrulaması:** Kural gereği içeriği okunmadı; production ortam değişkenleriyle senkron olduğu ayrıca owner tarafından doğrulanmalıdır.
- **MCP ve tarayıcı doğrulama boşlukları (YENİ):** `github`, `paddle-sandbox`, `supabase-pitlo`, `vercel` MCP sunucuları OAuth girişi bekliyor; local browser interaction/viewport testi çalıştırılamadı. CI migration doğrulaması geçti; browser e2e hâlâ yok.

---

### 4.2 Kapatılan / Çözülen Önceki Bulgular (Teknik Ayrıntılarla)

#### ✅ [P0 — Kapatıldı] 1. CSP nonce'u Next.js'e iletilmiyordu — üretimde client JS bloke olabilirdi
**Önceki dosya/konum:** `src/middleware.ts:31-44`
**Önceki durum:** Middleware nonce'u yalnızca request'in `x-nonce` header'ına ekliyor; CSP'yi response header'ına yazıyordu. Next.js 16 dokümantasyonuna göre Next nonce'u request'teki `Content-Security-Policy` header'ından çıkarır. Bu nedenle framework/bootstrap script'leri ve client bundle'ları nonce'suz üretilebilir; `script-src 'self' 'nonce-...' 'strict-dynamic'` altında `'self'` yok sayıldığından hydration, Paddle checkout ve form etkileşimleri çalışmayabilirdi. `src/app/page.tsx` JSON-LD script'ine `x-nonce` verilmesi framework script'lerini kurtarmıyordu.
**Çözüm:** `src/middleware.ts` kaldırıldı, Next.js 16 `src/proxy.ts` eklendi. Nonce hem request header'larına hem response CSP'sine yazılıyor (`requestHeaders.set("Content-Security-Policy", ...)`), `updateSession` request header'larını `NextResponse.next({ request: { headers } })` ile aktarıyor; redirect yanıtlarına da güvenlik header'ları ekleniyor. `src/app/layout.tsx` dinamik render ile nonce kullanımını destekliyor.

#### ✅ [P1 — Kapatıldı] 2. AI kotası, üretim başarısından önce tüketiliyordu
**Önceki dosya/konum:** `src/lib/actions/analysis.ts:317-358`, `src/lib/actions/analysis.ts:410-470`
**Önceki durum:** `consume_ai_generation` RPC'si ürün sayfası çekilmeden ve Gemini çağrısı yapılmadan önce çalışıyordu. URL erişilemezse, sayfa HTML değilse, Gemini hata verirse veya DB insert'lerinden biri başarısız olursa kullanıcının aylık kotası yine azalıyordu; aynı sorun `generateMoreHooks` için de geçerliydi.
**Çözüm:** Kota tüketimi `save_project_insights` / `save_hook_variants` atomik RPC'lerine taşındı; bu RPC'ler quota kontrolü + kayıtları tek transaction içinde yapar, hata durumunda tüm işlem geri alınır. AI çağrısı başarısız olursa kota tüketilmez. `authoritative_analysis_limit` DB'de yetkili limiti hesaplar.

#### ✅ [P1 — Kapatıldı] 3. Çok adımlı DB yazmaları atomik değildi
**Önceki dosya/konum:** `src/lib/actions/analysis.ts:361-382`, `src/lib/actions/campaigns.ts:33-56`
**Önceki durum:** `generateProjectInsights` önce `ad_variants` kayıtlarını silip analysis/strategy/variants insert'lerini ayrı isteklerle yapıyordu; hata halinde önceki varyantlar kayboluyor ve kısmi veri kalıyordu. `createCampaign` campaign → ad set → ads adımlarını transaction olmadan yapıyordu.
**Çözüm:** `0014` ile `save_project_insights`, `save_hook_variants` ve `create_draft_campaign` RPC'leri eklendi; Server Action'lar bu RPC'leri çağırıyor. (`0014` production'a uygulanana kadar production'da etkin değildir — bkz. Yeni-1.)

#### ✅ [P1 — Kapatıldı] 4. SSRF korumasında IPv4-mapped IPv6 ve DNS rebinding riski
**Önceki dosya/konum:** `src/lib/actions/analysis.ts:125-165`
**Önceki durum:** `isPrivateIp` yalnızca `::ffff:127.` gibi noktalı biçimi kontrol ediyordu; `::ffff:7f00:1` gibi hex biçimli loopback/private adresler kontrolü atlatabilirdi. DNS lookup ile fetch arasında DNS rebinding (TOCTOU) riski vardı.
**Çözüm:** `src/lib/security/public-url.ts` eklendi: IPv4 ve IPv6 özel/reserved aralıkları `net.BlockList` ile kapsamlı kontrol ediliyor (IPv4-mapped adresler Node BlockList normalizasyonuyla IPv4 kurallarına dahil), DNS sonucu doğrulandıktan sonra `https.request` üzerinden pinlenmiş `lookup` ile bağlanılıyor, redirect'ler yeniden doğrulanıyor, port/kimlik bilgisi reddediliyor; boyut (250 KB), timeout (10 sn), content-type (text/html) ve redirect sayısı (3) sınırlandırılıyor; script/style/noscript ve etiketler temizleniyor. `analysis.ts` bu korumalı okuyucuyu kullanıyor.

#### ✅ [P1 — Kapatıldı; `0014`/`0015` uygulanmalı] 5. Paddle trial ve webhook yaşam döngüsü riskleri
**Önceki dosyalar/konum:** `src/lib/billing/config.ts:8-25`, `src/lib/billing/paddle-entitlements.ts:13-44`, `src/lib/paddle/process-webhook.ts:40-167`, `README.md:63-69`
**Önceki durum:**
- Erişim en son transaction'ın `completed` olmasına bağlıydı; ancak yalnızca `transaction.completed`, `transaction.past_due`, `transaction.payment_failed` işleniyordu. Trial başlangıcındaki transaction `completed` değilse kullanıcı trial boyunca ücretsiz planda kalıyordu.
- `handleSubscription`, abonelik kalemlerini yapılandırılmış ürün/fiyatla eşleştiremezse exception fırlatıp webhook 500 dönüyordu; Paddle sürekli retry yapıyordu ve tek uyumsuz kayıt tüm akışı etkiliyordu.
- `processed_webhooks` kontrolü işlem öncesi yapılıp işlem sonrası yazıldığından eşzamanlı aynı webhook teslimatlarında yarış koşulu vardı.
**Çözüm:** Webhook transaction yaşam döngüsü event'leri (`created`, `billed`, `updated`, `ready`, `paid`, `completed`, `past_due`, `payment_failed`, `canceled`, `revised`) işleniyor. Uyumsuz abonelik kalemleri ve bağsız müşteri için güvenli log + 2xx dönülüyor. `0014` atomik claim/release'i; `0015` beş dakikalık lease'i, sahiplik token'ı, stale claim kurtarmasını ve eşzamanlı işlemde retryable 500 yanıtını ekliyor. Entitlement kuralı istemci ve SQL'de eşitlendi. `0014`/`0015` production'da hâlâ owner onayıyla uygulanmalıdır.

#### ✅ [P1 — Kapatıldı; `0014` uygulanmalı] 6. Müşteri-hesap eşleştirmesinde e-posta güveni ve `user_id` ezilmesi
**Önceki dosya/konum:** `supabase/migrations/0011_paddle_fulfillment.sql:52-84`
**Önceki durum:** `upsert_paddle_customer`, imzalı identity yoksa `auth.users` tablosunda e-posta eşleşmesiyle kullanıcı bağlıyordu. `ON CONFLICT` güncellemesinde `user_id = coalesce(excluded.user_id, public.customers.user_id, email_match)` sırası mevcut `user_id`'den önce yeni e-posta eşleşmesini tercih ediyordu; Paddle müşteri e-postası değişirse veya e-posta doğrulama zayıfsa kayıt yanlış hesaba bağlanabiliyordu.
**Çözüm:** `0014` içinde `upsert_paddle_customer` yalnızca doğrulanmış `p_user_id` veya mevcut `user_id` bağını kullanıyor; e-posta eşleştirmesi kaldırıldı. `upsert_paddle_subscription` mevcut bağ ve doğrulanmış kimlik dışında e-posta ile kullanıcı aramıyor; timestamp guard korunuyor.

#### ✅ [P2 — Kapatıldı; `0014` uygulanmalı] 7. `campaigns` / `campaign_ad_sets` / `campaign_ads` RLS zinciri zayıftı
**Önceki dosya/konum:** `supabase/migrations/0007_mvp_capabilities.sql:117-136`
**Önceki durum:** `product_analyses`, `advertising_strategies`, `ad_variants` policy'leri proje sahipliğini `exists (...)` ile kontrol ederken kampanya tabloları yalnızca `auth.uid() = user_id` kontrol ediyordu. Kötü niyetli kullanıcı kendi `user_id`'siyle başka kullanıcının `project_id`/`campaign_id`'sine bağlı kayıt oluşturabiliyordu.
**Çözüm:** `0014` kampanya policy'lerini `campaigns -> projects.user_id`, `campaign_ad_sets -> campaigns -> projects`, `campaign_ads -> campaign_ad_sets -> campaigns -> projects` tam sahiplik zinciriyle `using` ve `with check` olarak güncelledi.

#### ✅ [P2 — Kapatıldı; `0014` uygulanmalı] 8. Downgrade sonrası trigger'lar meşru güncellemeleri engelliyordu
**Önceki dosya/konum:** `supabase/migrations/0013_enforce_plan_entitlements.sql:148-186`
**Önceki durum:** `campaigns`, `campaign_ad_sets`, `campaign_ads` üzerindeki `BEFORE UPDATE` trigger'ı Starter planı zorunlu tutuyordu; ücretsiz plana düşen kullanıcı eski kampanyasını arşivleyemiyor/düzenleyemiyordu. `profiles` trigger'ı da downgrade sonrası dolu kalan gelişmiş Brand Brain alanlarının değiştirilmesini engelliyordu.
**Çözüm:** `0014` `enforce_starter_feature_access` trigger'ını yalnızca `INSERT`'te plan kontrolü yapacak şekilde güncelledi (UPDATE serbest, sahiplik kontrolü korunuyor). `enforce_full_brand_brain_access` yalnızca yeni plan gerektiren alan değerlerini yazmayı engelliyor; mevcut alanları temizlemeye izin veriyor. Campaign detay sayfası ve update Server Action'daki plan engeli de kaldırıldı; mevcut kampanya RLS/ownership filtreleriyle korunarak downgrade sonrası yönetilebilir.

#### ✅ [P2 — Kapatıldı] 9. Plan/abonelik durumu hesaplamasındaki tutarsızlıklar
**Önceki dosyalar/konum:** `src/app/(app)/layout.tsx:29-34`, `src/app/pricing/page.tsx:27-32`, `src/lib/actions/paddle-plan-upgrade.ts:68-123`
**Önceki durum:** `hasActiveSubscription` `past_due` durumunu da aktif sayıyor, ancak `resolvePaddleEntitledPlan` `past_due` için `free` dönüyordu; UI'da çelişki oluşuyordu. `getAuthorizedUpgrade` ham `plan_id` kullanıyordu. Dashboard `ai_usage.period_start` kontrolü yapmıyordu.
**Çözüm:** `hasExistingPaddleSubscription` ortak yardımcısı eklendi; `resolvePaddleEntitledPlan` trial-aware kuralla güncellendi, `getAuthorizedUpgrade` etkin planı kullanıyor, dashboard ay dönümünde eski kotayı sıfır gösteriyor. `past_due` aboneliğin subscription-update akışına yönlenmesi bilinçli korunuyor; yalnızca prop adı `hasActiveSubscription` kaldığı için küçük UX/isimlendirme notu P3'te bırakıldı.

#### ✅ [P2 — Kapatıldı] 10. Paddle.js'in aynı sayfada iki kez başlatılması
**Önceki dosyalar/konum:** `src/components/pricing/pricing-page.tsx:85-126`, `src/components/billing/plan-upgrade-provider.tsx:260-304`
**Önceki durum:** `/pricing` sayfasında hem `PricingPage` hem üstündeki `PlanUpgradeProvider` kendi `initializePaddle` ve `eventCallback`'lerini kuruyordu; modal açıldığında ikinci kez init tetikleniyordu (çift handler/checkout riski).
**Çözüm:** `src/lib/paddle/client.ts` eklendi (`initializePaddleClient`, `subscribePaddleEvents`); her iki bileşen tek merkezi instance ve event dağıtımını kullanıyor, checkout quote doğrulaması ve `checkout.closed` davranışı korunuyor. Başarısız `null` init sonucunda promise sıfırlanıp sonraki çağrıda tekrar deneme sağlandı.

#### ✅ [P2 — Kapatıldı] 11. Login sonrası `next` parametresi dikkate alınmıyordu
**Önceki dosyalar/konum:** `src/app/pricing/page.tsx:376-379`, `src/components/auth/auth-form.tsx:27-51`
**Önceki durum:** Pricing sayfası `/login?next=%2Fpricing` bağlantısı veriyor; `AuthForm` her zaman `/dashboard`'a yönlendiriyordu. `/auth/callback` yalnızca `next=/update-password` kabul ediyordu.
**Çözüm:** `src/lib/auth/redirect.ts` (`sanitizeNextPath`) eklendi; login/signup `next` parametresini güvenli iç yola uyguluyor, signup redirect URL'sine ekliyor; `/auth/callback` `sanitizeNextPath` kullanıyor. Callback ham hata mesajı yerine güvenli hata kodu döndürüyor; `AuthForm` hata kodlarını güvenli mesajlara eşliyor.

#### ✅ [P2 — Kapatıldı] 12. CSP'de sabit Supabase host'u
**Önceki dosya/konum:** `src/middleware.ts:17`
**Önceki durum:** `connect-src` içinde Supabase proje host'u sabit yazılmıştı; Supabase URL'si değişir veya custom domain kullanılırsa CSP bağlantıları engellerdi.
**Çözüm:** `src/proxy.ts` `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` değerlerinden `https`/`wss` (veya `http`/`ws`) origin'lerini türetiyor.

#### ✅ [P2 — Kapatıldı] 14. Dokümantasyon güncelliği
**Önceki durum:** README migration aralığını `0001`–`0011` olarak söylüyordu; `0012`/`0013` atlanmıştı; webhook event listesi transaction yaşam döngüsüyle uyumsuzdu.
**Çözüm:** `README.md` `0001`–`0015` aralığı ve güncel webhook event listesiyle güncellendi; `CHANGELOG.md`, `PITLO_DEVELOPMENT_LOG.md`, `AGENTS.md` ve `docs/` seti (`architecture.md`, `database.md`, `integrations.md`, `deployment.md`, `testing.md`, `security.md`) eklendi/güncellendi. `.env.example` içeriği talimat gereği okunmadığı için production env senkronizasyonu owner tarafından ayrıca doğrulanmalıdır.

#### ✅ [P3 — Kapatıldı] Ham hata mesajlarının istemciye sızması
**Önceki durum:** `projects.ts`, `brand.ts`, `feedback.ts`, `analysis.ts` içinde bazı `error.message` değerleri doğrudan kullanıcıya dönüyordu; constraint/tablo adları sızabilecekti.
**Çözüm:** Server Action'larda ham DB hata mesajları genel güvenli mesajlarla değiştirildi; ayrıntılar sunucu loglarına yalnızca hata kodu/adıyla yazılıyor. `campaigns.ts` `createCampaignWithState` ve `brand.ts` `saveBrandProfileWithState` yalnızca kendi kontrollü mesajlarını/doğrulama hatalarını döndürüyor.

#### ✅ [P3 — Kapatıldı] Gemini hata gövdesinin loglanması
**Önceki durum:** `analysis.ts` sağlayıcı yanıt gövdesini 500 karaktere kadar loglayabilecek kod içeriyordu (hassas/prompt içeriği riski).
**Çözüm:** Hata gövdesi loglama kaldırıldı; yalnızca HTTP durum kodu ve güvenli model/hata bilgisi loglanıyor.

---

## 5. Önerilen Aksiyon Sırası (Güncel)

1. **Owner onayıyla production migration:** `0014_security_and_integrity.sql` ve `0015_webhook_claim_leases.sql` önce non-production ortamda `0001`–`0015` sırasıyla doğrulanmalı, ardından production'a kontrollü şekilde uygulanmalı; uygulama deploy'u migration'larla koordine edilmeli. (Yeni-1, kritik operasyonel bağımlılık.)
2. **UI e2e:** Browser runner/Chromium sağlandığında local veya güvenli preview ortamında responsive viewport ve kritik kullanıcı akışlarını otomatikleştir; checkout testleri gerçek para çekmemeli.
3. **CI kapsamı:** CI'da production build ve UI e2e eklenmesi ayrı iyileştirme alanıdır; mevcut migration CI run'ı başarılıdır. (P3 MCP/tarayıcı notu)
4. **Küçük sertleştirmeler:** server action/client tekrar sorgu optimizasyonu; `supabase/.temp` takipli dosyalarının index'ten çıkarılması; plan/fiyat tek kaynak refactor'ü; `.env.example`/production env senkronizasyonunun owner tarafından doğrulanması.
5. **Ürün/SEO:** `pitlo.me` vs `www.pitlo.me` canonical/DNS kararı; hero metni tutarlılığı; `ready` checkout temizlenme politikasının Paddle sandbox'ta doğrulanması; export yetkilendirmesinin sunucu tarafında da ele alınması.

**Genel değerlendirme:** **CSP nonce aktarımı**, **kota/transaction atomikliği**, **SSRF/DNS rebinding**, **Paddle trial/webhook yaşam döngüsü**, **webhook stale-claim kurtarması** ve **RLS/trigger bütünlüğü** kodda düzeltildi; `0001`–`0015` temiz runner CI doğrulaması da geçti. Bu turda Support landing kaldırıldı, genel feedback korundu ve editorial-industrial frontend/design tokens uygulandı. Ancak **`0014`/`0015` production'a uygulanmadan DB düzeltmeleri production'da etkin değildir**; production migration geçmişi, backup/restore, canlı Paddle ayarları, onaylı cutover ve browser-level UI e2e doğrulaması kapsam dışıdır. **PITLO production deploy'a hazır ilan edilmemelidir.**

## 6. 2027-01-01 — Son Supabase migration doğrulaması

### CLI / PostgreSQL bulgusu

- `supabase/config.toml` PostgreSQL major version `15`, workflow ise Supabase CLI `3.2.0` pin'li. Resmi CLI v3.2.0 kaynağı veritabanı container'ını `POSTGRES_USER=supabase_admin` ile başlatıyor ve local bootstrap bağlantısında `postgres` rolünü kullanıyor ([Database.ts](https://github.com/supabase/cli/blob/v3.2.0/packages/stack/src/services/Database.ts), [db-setup.ts](https://github.com/supabase/cli/blob/v3.2.0/apps/cli/src/command-internal/db-bootstrap/db-setup.ts)). Ancak `POSTGRES_USER` tek başına `postgres` rolünün bulunmadığını kanıtlamıyor.
- Mevcut, önceden indirilmiş `postgres:15.20.0.000` imajı ağsız/geçici bir container'da test edildi: temiz bootstrap sonrasında hem `postgres` hem `supabase_admin` rolleri vardı ve `postgres` bağlantısı çalıştı. Dolayısıyla önceki `role "postgres" does not exist` hatasının kökü yalnızca imaj etiketi, `major_version=15` veya `POSTGRES_USER=supabase_admin` olarak doğrulanamadı. Eski Docker volume/PGDATA'nın yarım ya da farklı başlangıç durumunda olması olasıdır, fakat eski volume ve ayrıntılı hata günlüğü artık bulunmadığından bu kesin neden olarak yazılamaz.
- İzole, temiz project ID ile CLI `3.2.0` başlangıcı denendi. `Initialising schema` sonrasında CLI `DbSetupError: error running container: exit 1` verdi; debug çıktısında Realtime one-shot migration'ın DB connection pool'u 14.952 saniyede zaman aşımına uğradı. Bu denemede eski `postgres` rolü hatası tekrar görülmedi. Realtime/Storage bootstrap işleri devre dışı bırakılan ikinci izole denemede Auth migration container'ı bağlantı kurmadan çalışır kaldı ve kontrollü biçimde durduruldu. Bu nedenle resmi CLI reset **başarılı değil**; mevcut engel service bootstrap/DB bağlantısıdır ve CLI'nin son hata mesajı alttaki bağlantı nedenini göstermedi.
- Supabase CLI [issue #6775](https://github.com/supabase/cli/issues/6775) Docker Desktop'ta **experimental stack** Realtime'ının `host.docker.internal` IPv6 adresine bağlanıp `:enetunreach` almasını doğrulamış; [PR #6777](https://github.com/supabase/cli/pull/6777) `DB_IP_VERSION=ipv4` ekleyerek düzeltmiştir. Bu değişiklik CLI `v3.2.0` ve `v3.8.0` experimental stack kaynaklarında vardır; `v3.8.0` 2027-01-01 itibarıyla son stable sürümdür. Bizim CLI `3.2.0` denemesinde ise yalnızca pool timeout'u kaydedilmiştir: Realtime logu, `DB_HOST`/`DB_PORT`/`DB_IP_VERSION`, test modu ve Realtime image tag'i yoktur; ayrıca proje config'inde experimental stack etkin değildir ve test Postgres imajı `15.20.0.000` issue'daki `17.6.1.173` ile farklıdır. Dolayısıyla PITLO hatasının #6775 ile aynı olduğu **kanıtlanamadı**; IPv4 override uygulanmadı.
- `supabase db reset` çalışan bir local stack istedi; temiz fixture'da önce `supabase start` zorunlu olduğu doğrulandı. Tam `start` başarısız olduğundan `0001`–`0015` bu turda resmi CLI ile sıfırdan uygulanamadı. Önceki geçici PostgreSQL `psql` migration ve webhook concurrency sonuçları aynen korunmaktadır; bunlar CLI doğrulamasının yerine geçmez.

### CI durumu

- Uzak `Supabase migrations` workflow'unun son mevcut çalışması (`47624280678`) başarıyla tamamlandı; ancak yalnızca CLI/config dosyası kontrol edildi ve `deploy` işi atlandı. Bu run migration'ları uygulamadı ve güncel yerel değişikliği içermez.
- `.github/workflows/supabase-migrations.yml` yerelde CLI/config/major sürüm denetimi, ardışık migration numaraları, temiz local `supabase start` + `supabase db reset` ve cleanup çalıştıracak şekilde güncellendi. Değişiklik GitHub'a gönderilmediğinden bu yeni workflow adımları **çalıştırılamadı**. Production deploy işi kapalı kalıyor.

### Rollback ve release readiness

- `0001`, `0005`–`0007` ve `0011` veri taşıyan tablolar oluşturur; bunları düşürmek kullanıcı/proje/kampanya/feedback/billing verilerini kaybettirebilir. `0002`'deki `projects.ad_request` ve `0004`/`0008`'deki `ai_usage` verileri de geri alma sırasında korunmalıdır. `0007`, `0009` ve `0010` backfill/default/constraint değişiklikleri içerir; geri yönde `NOT NULL` koşulu mevcut null satırlarda başarısız olabilir veya backfill bilgisi kaybolabilir. `0003`'te gevşetilen `advertisement_id NOT NULL` koşulunu geri koymak, o zamana kadar oluşan null satırlarda başarısız olur.
- `0012` ve `0013` Paddle upsert/plan entitlement fonksiyonları, grant'ler ve trigger davranışını değiştirir. Eski fonksiyonlara dönmek out-of-order event korumasını ve entitlement enforcement'ı zayıflatabilir. `0014` RLS/grant/RPC/webhook davranışını değiştirir; eski tanımlara dönüş güvenlik ve idempotency garantilerini geriye alabilir.
- `0015` `status`, lease ve owner token alanları ekler, `processed_at` nullable yapar ve claim/complete/release RPC'lerini değiştirir. Kolonları geri almak aktif claim bilgisini siler; `processed_at NOT NULL` koşulunu geri koymak `processing` event'lerinde hata verebilir. **0001–0015 için rollback uygulanmadı veya test edilmedi**; güvenli yaklaşım forward migration, gerekirse onaylı yedekten restore'dur.
- Önceki typecheck, lint, 35/35 test, production build ve geçici PostgreSQL/webhook concurrency sonuçları değiştirilmedi ve bu turda yeniden çalıştırılmadı. Production DB durumu, canlı Paddle webhook ayarları ve production deployment incelenmedi/değiştirilmedi. **PITLO production release'e hazır değildir:** CLI reset/CI migration doğrulaması ve owner onaylı release cutover hâlâ blokerdir.

### 6.1. 2027-01-01 — İzole GitHub Actions doğrulaması

- Açık takip isteği üzerine yalnız migration doğrulama girdileri ayrı `test/supabase-migrations-cli-20270101` branch'ine gönderildi; `main` değiştirilmedi. Son test commit'i `7c83e80`.
- Run [53114019302](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114019302) temiz GitHub runner'da CLI `3.2.0` config/sıra kontrolü, `supabase start` ve `supabase db reset` adımlarını geçti.
- Run [53114425891](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114425891) migration history'de `0001`–`0015`'in tamamını, lease kolonlarını, `processed_webhooks`/`subscriptions` RLS durumunu ve owner policy tanımlarını doğruladı. Ayrıca webhook `claimed` → `busy` → `processed`, yanlış/doğru owner token, stale lease devralımı ve release token kontrolleri geçti.
- Run [53114746698](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114746698) proje RLS'ini iki sentetik local kullanıcıyla çalıştırdı: sahip kendi projesini gördü, diğer kullanıcının projesini göremedi. Workflow'daki doğrulama ve cleanup adımları geçti.
- Her üç run'da production `deploy` işi `if: false` nedeniyle atlandı. Hiçbir production Supabase/Paddle/deploy işlemi yapılmadı.
- Böylece **temiz resmi CLI/CI migration doğrulama engeli kapandı**. Eski local `role "postgres" does not exist` hatası temiz runner'da tekrarlanmadı; önceki local startup/Realtime/Auth hatalarının kesin tarihsel kökü hâlâ kanıtlanamadı. GitHub run'ı temiz ortamda başarıyı kanıtlıyor, local Docker state'in neden farklı davrandığını değil.
- GitHub Actions Node.js 20 deprecation uyarısı verdi (`actions/checkout@v4`, `supabase/setup-cli@v1`); run başarılı, uyarı migration doğrulamasını etkilemedi.

**Güncel readiness:** migration zinciri ve webhook/RLS davranışları temiz CI ortamında doğrulandı; production migration geçmişi, yedek geri-yükleme kabiliyeti, canlı Paddle ayarları ve owner onaylı cutover hâlâ bu testin kapsamı dışında. Bu nedenle CI doğrulaması geçti fakat production release kararı owner'ın bu operasyonel kontrollerine bağlıdır.

### 6.2. 2027-01-01 — Final cleanup doğrulaması

- Cleanup kontrolü eklendikten sonra branch `test/supabase-migrations-cli-20270101` commit `6473194` ile güncellendi. Final Actions run [53115092924](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53115092924) başarılı: CLI/config/migration sırası, temiz `supabase start`, sıfırdan `supabase db reset`, schema/webhook/RLS assertion'ları ve `supabase stop --no-backup` adımlarının tümü geçti.
- Cleanup adımı project ID'ye göre Docker container, volume ve network kalmadığını denetledi; adım başarılı olduğundan bu kaynaklar CI runner'ından temizlendi. Production `deploy` işi **skipped** kaldı.
- Böylece önceki bölümdeki “CI migration doğrulaması hâlâ blokerdir” notu güncel durum için supersede edilmiştir: **temiz CI migration doğrulama engeli kapandı.** Eski yerel `role "postgres" does not exist` olayının kesin tarihsel kökü yine bilinmiyor; bu final runner'da yeniden oluşmadı.
- Yerel çalışma alanındaki son disk ölçümü `/workspaces` için 4.7 GB boş alan gösterdi; bu son doğrulama turunda yerel Docker'da container veya volume listelenmedi. Büyük yerel imaj indirilmedi. Önceki typecheck/lint/test/build ve geçici PostgreSQL concurrency sonuçları yeniden çalıştırılmadı.

**Güncel release-readiness:** migration `0001`–`0015`, webhook idempotency/lease ve proje RLS davranışları temiz resmi CLI CI'sında doğrulandı; rollback test edilmedi. Production migration durumu, backup/restore, canlı Paddle webhook ve ortam ayarları ile onaylı uygulama deploy'u bu doğrulamaya dahil değildir. PITLO bu kanıtla migration CI açısından hazırdır; **production cutover için henüz hazır ilan edilemez**.

## 7. 2027-01-01 — Support temizliği ve frontend redesign

- `/support` sayfası, uygulama/menü/footer/profil bağlantıları ve sitemap girdisi kaldırıldı. Donation'a özel route, action, API, environment variable veya bağımlılık bulunmadı. Genel `/feedback` akışı, auth, Supabase, Paddle abonelik/checkout/webhook ve plan yetkileri korundu.
- Editorial-industrial tasarım sistemi `docs/design-system.md` içinde belgelendi. Ink `#191B18`, Warm Ivory `#F2F0E8`, Clay `#D95D38`, Stone `#C9C7BD`, Olive `#74785C` paleti; koyu metin-safe Clay/Olive tonları; Geist/Georgia tipografi, responsive shell, focus/reduced-motion ve ortak UI sınıfları tanımlandı. Pitora için hayali route/özellik veya runtime bağımlılığı eklenmedi.
- Marketing ana sayfası, public pricing/legal sayfaları, login/signup/şifre akışları, dashboard, proje/kampanya ekranları, profil/billing, feedback, welcome, loading/error durumları ve responsive app navigation yenilendi. Mevcut Server Actions, veritabanı işlemleri ve ödeme iş akışları korundu.
- Final doğrulama: `npm run typecheck`, `npm run lint`, `npm test` (35/35) ve CSS focus/media-query düzeltmelerinden sonra `npm run build` başarılı; `git diff --check` temiz. Build route listesinde `/support` yok. Önceden yapılan yerel HTTP smoke testinde `/`, `/login`, `/welcome`, `/sitemap.xml` 200; `/support` 404 ve sitemap'te Support yok.
- Browser seviyesinde viewport, klavye/etkileşim, console ve uçtan uca auth/billing kullanıcı testi otomatik olarak yapılmadı; bu nedenle görsel kullanıcı kabulü henüz tamamlanmış sayılmaz. `/workspaces` diskinde son ölçümde 4.5 GB boş alan, `.next` 361 MB ve `node_modules` 490 MB vardı; temizlik/dependency silme yapılmadı.
- Çalışma branch'i `test/supabase-migrations-cli-20270101` üzerinde kaldı; commit/push/deploy veya production DB/Paddle işlemi yapılmadı. Başlangıçta var olan kullanıcı değişiklikleri korundu.

**Frontend readiness:** yerel build ve public route kontrolleri geçti; ürün kullanıcı testine sunulup manuel responsive/klavye/akış doğrulaması yapılabilir. Bu durum production release onayı değildir; production migration, backup/restore, canlı Paddle ve deploy önkoşulları ayrıca owner kontrolü gerektirir.
