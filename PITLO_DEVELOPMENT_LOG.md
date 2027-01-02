# PITLO Geliştirme Logu

Bu dosya PITLO güvenli hale getirme çalışmasının fazlarını, yapılan doğrulanmış düzeltmeleri, çalıştırılan kontrolleri ve owner onayı bekleyen işlemleri Türkçe olarak kaydeder. Gizli bilgi, API key, token veya `.env*` içeriği bu dosyaya yazılmamıştır.

## Başlangıç durumu

- Teknik değerlendirme raporu `PITLO_ANALYSIS.md` dosyasında hazırlandı (untracked).
- Doğrulama tabanı: `npm run typecheck`, `npm run lint`, `node --test src/lib/**/*.test.mjs` başlangıçta 32 test geçiyordu.
- Mevcut kirli/untracked dosyalar (`.agents/`, `.vscode/`, `skills-lock.json`, `PITLO_ANALYSIS.md`, `supabase/.temp/*`) silinmedi.
- `.env`, `.env.local`, `.env.example` içerikleri okunmadı/yazdırılmadı.

## Faz 1-2 — Ortam, MCP ve Skill kurulumu

- Repo-level `opencode.json` oluşturuldu:
  - `supabase-pitlo`: `https://mcp.supabase.com/mcp?project_ref=zrcjjisdqvzzowtpdjjd&read_only=true`
  - `paddle-sandbox`: `https://sandbox-mcp.paddle.com/mcp`
  - `paddle-live`: `https://mcp.paddle.com/mcp` (`disabled: true`)
  - `vercel`: `https://mcp.vercel.com`
  - `github`: `https://api.githubcopilot.com/mcp/`
  - `playwright`: local `npx -y @playwright/mcp@latest`
- `permissions` ile `.env*` okuma/düzenleme `deny`; `git push`, `git reset --hard`, `git clean`, `supabase db push/reset`, production Vercel deploy/env işlemleri ve GitHub/Vercel yazma araçları `deny`; güvenli test/typecheck/lint komutları `allow` yapıldı.
- `opencode mcp list` sonucu: `playwright` bağlı; `paddle-live` disabled; `github`, `paddle-sandbox`, `supabase-pitlo`, `vercel` OAuth girişi bekliyor (`needs authentication`).

## Faz 3 — Proje-özel Skill'ler

`.agents/skills/` altında 14 proje-özel Skill oluşturuldu; mevcut `paddle-*` Skill'lere dokunulmadı:

1. `nextjs-development`
2. `react-development`
3. `typescript-engineering`
4. `supabase-engineering`
5. `postgresql-and-rls`
6. `paddle-billing`
7. `application-security`
8. `saas-architecture`
9. `testing-and-quality-assurance`
10. `github-workflow`
11. `performance-optimization`
12. `technical-seo`
13. `code-review`
14. `production-readiness`

## Faz 4 — AGENTS.md

- Next.js 16 otomatik bloğu korunarak proje kuralları eklendi: gizli dosya yasağı, owner onayı gerektiren production işlemleri, commit/push yasağı, mimari ve test kuralları.

## Faz 5-7 — P0/P1/P2/P3 düzeltmeleri

### P0 — Güvenlik açıkları

- `src/middleware.ts` kaldırıldı; Next.js 16 `src/proxy.ts` eklendi. CSP nonce hem request hem response header'ına yazılıyor, Supabase connect-src host'ları env üzerinden türetiliyor, redirect yanıtlarına da güvenlik header'ları ekleniyor.
- `src/lib/supabase/middleware.ts` request header aktarımı `NextResponse.next({ request: { headers } })` ile düzeltildi.
- SSRF korumalı `readPublicHtmlPage` (`src/lib/security/public-url.ts`) eklendi: HTTPS zorunluluğu, IPv4/IPv6 özel/loopback/link-local/reserved aralık engeli (`net.BlockList`), DNS-pinned lookup, redirect/size/timeout/content-type kontrolleri, metin temizleme.
- `src/lib/actions/analysis.ts` güvenli sayfa okuyucuya geçirildi; Gemini ham hata gövdesi loglanmıyor; kota tüketimi atomik RPC'lere taşındı.

### P1 — Bütünlük ve billing

- `supabase/migrations/0014_security_and_integrity.sql` eklendi (production'a uygulanmadı):
  - `user_has_plan` trial-aware (`active`: son işlem `completed/paid`; `trialing`: son işlem `past_due/canceled` değilse erişim).
  - `authoritative_analysis_limit`, `consume_ai_generation`, `save_project_insights`, `save_hook_variants`, `create_draft_campaign` atomik RPC'leri.
  - `upsert_paddle_customer`/`upsert_paddle_subscription`: e-posta eşleştirmesi kaldırıldı; yalnız doğrulanmış `p_user_id` veya mevcut bağ kullanılıyor.
  - `claim_processed_webhook` / `release_processed_webhook` atomik idempotency.
  - Kampanya RLS zinciri `campaigns -> campaign_ad_sets -> campaign_ads -> projects` sahiplik doğrulamasıyla güçlendirildi.
  - `enforce_starter_feature_access` ve `enforce_full_brand_brain_access` downgrade-safe hale getirildi.
- `src/lib/billing/config.ts` ve testler SQL ile uyumlu hale getirildi; `hasExistingPaddleSubscription` ortak yardımcısı eklendi.
- `src/lib/actions/paddle-plan-upgrade.ts` etkin planı `resolvePaddleEntitledPlan` ile hesaplıyor.
- `src/lib/actions/campaigns.ts` `create_draft_campaign` RPC'sine geçirildi; ham DB hata mesajı sızıntıları (`projects.ts`, `brand.ts`, `feedback.ts`, `campaigns.ts`) güvenli mesaj + sunucu logu ile değiştirildi.
- `src/lib/paddle/process-webhook.ts`: atomik claim/release, transaction yaşam döngüsü event'leri (`created/billed/updated/ready/paid/completed/past_due/payment_failed/canceled/revised`), yapılandırılmamış item ve bağsız müşteri için güvenli log + 2xx davranışı.
- `src/lib/supabase/types.ts` yeni RPC ve `processed_webhooks` şemasıyla güncellendi.
- Dashboard `ai_usage.period_start` güncel ay kontrolü eklendi.

### P2/P3 — Frontend, config, CI, dokümantasyon

- `/pricing` ve `PlanUpgradeProvider` tekil `src/lib/paddle/client.ts` Paddle.js singleton'ını ve merkezi event dağıtımını kullanıyor.
- `sanitizeNextPath` (`src/lib/auth/redirect.ts`) login/signup ve `/auth/callback` akışına bağlandı; callback ham hata mesajı sızdırmıyor, AuthForm hata mesajlarını güvenli biçimde eşliyor.
- `sitemap.ts` sayfalarına `/pricing`, `/terms`, `/privacy`, `/refunds` eklendi.
- `next.config.ts` sabit `serverActions.allowedOrigins` kaldırıldı (preview deployment uyumu).
- `package.json` `test` script'i ve `engines.node >=24`; `supabase/config.toml` tamamlandı; `.gitignore` `supabase/.temp/` eklendi.
- `.github/workflows/ci.yml` typecheck/lint/test + migration sıra/konfigürasyon doğrulaması eklendi.
- `README.md`, `CHANGELOG.md`, `AGENTS.md` ve `docs/` seti (`architecture.md`, `database.md`, `integrations.md`, `deployment.md`, `testing.md`, `security.md`) güncellendi/oluşturuldu.

## Doğrulama sonuçları

| Komut | Sonuç |
| --- | --- |
| `npm run typecheck` | Başarılı (exit 0) |
| `npm run lint` | Başarılı (exit 0) |
| `npm test` | Başarılı — 35 test geçti, 0 hata |
| `npm run build` | Başarılı (Next.js 16.3.8, tüm rotalar derlendi) |

- Playwright MCP UI smoke testi: `playwright` server bağlı; ancak Chromium tarayıcısı ortamda kurulu olmadığı için (`/opt/google/chrome/chrome` yok) tarayıcı başlatılamadı. Bu nedenle UI smoke testi çalıştırılmadı; başarılı sayılmamalıdır. `npm run dev -- --port 3100` ile yerel sunucu başlatıldı ve `GET /` HTTP 200 döndü (proxy ve sayfa derlendi). Tarayıcı testi için ortamda `npx playwright install chromium` veya uygun Chrome kurulumu gerekir.

## Owner onayı bekleyen işlemler

1. **Production Supabase migration uygulaması:** `supabase/migrations/0014_security_and_integrity.sql` ve `0015_webhook_claim_leases.sql` incelenip onaylanmadan production'a uygulanmamalıdır. Mevcut migration history değiştirilmemelidir.
2. **Git commit/push:** Hiçbir commit veya push yapılmadı; kullanıcı talimatı bekleniyor.
3. **MCP OAuth girişleri:** `github`, `paddle-sandbox`, `supabase-pitlo`, `vercel` sunucuları için OpenCode `/mcps` üzerinden OAuth girişi (özellikle Supabase read-only ve Paddle sandbox erişimi) gerekli.
4. **Production Paddle işlemleri:** Gerçek subscription update/cancel/refund/plan değişikliği ve production deploy kesinlikle onay olmadan yapılmayacak.
5. **Vercel production env/deploy:** Production ortam değişkenleri ve deploy adımı owner onayına tabidir.

## 2027-01-01 — Açık bulguların güvenli düzeltmeleri

- `opencode.json`: blanket shell `allow` kaldırıldı; önceden onaylanan komutlar tam eşleşmeye daraltıldı.
- `0015_webhook_claim_leases.sql`: webhook claim durumu, beş dakikalık stale lease kurtarması ve claim-token doğrulamalı complete/release RPC'leri eklendi. Eşzamanlı aktif claim webhook retry'ı için 500 yanıtına dönüşür.
- `src/lib/paddle/process-webhook.ts` ve `src/lib/supabase/types.ts` yeni claim/complete/release sözleşmesine geçirildi.
- `src/lib/paddle/client.ts`: SDK init `null` döndürdüğünde promise temizlenip yeniden deneme açıldı.
- Downgrade sonrası mevcut kampanyayı görüntüleme/düzenleme engelleri route ve Server Action'dan kaldırıldı; yeni kampanya oluşturma plan kısıtı korundu.
- Review sırasında state-returning Server Action wrapper'larının `redirect()` kontrol akışını yutup `NEXT_REDIRECT` değerini kullanıcıya döndürebildiği bulundu; bu iki action'da kontrollü oturum hatasına çevrildi.
- Server/client hata loglarında ham hata objesi ve Paddle detail yerine kod/ad kullanıldı.
- Supabase CLI v3'ün reddettiği `[inbucket]` config bölümü `[local_smtp]` olarak düzeltildi. CI migration job'una isolated local Supabase `start` + `db reset --local` adımları eklendi; production migration job'u kapalı kaldı.
- `PITLO_ANALYSIS.md`, README, changelog ve `docs/` migration/izin durumlarıyla eşitlendi.

### Bu oturumda doğrulama

| Komut/kontrol | Sonuç |
| --- | --- |
| `npm run typecheck` | Başarılı |
| `npm run lint` | Başarılı |
| `npm test` | Başarılı — 35 test geçti; Node ESM type-detection uyarıları mevcut |
| `npm run build` | Başarılı — Next.js 16.3.8 |
| `opencode.json` JSON parse | Başarılı |
| `git diff --check` | Başarılı |
| Migration sıra kontrolü | Başarılı — `0001`–`0015` |
| Yerel Supabase `db reset --local` | Çalıştırılamadı — CLI config düzeltmesinden sonra Docker DB container'ı `exit 1` ile başladı (`DbSetupError`); CI job'u henüz çalıştırılmadı |

Production DB, deploy, Paddle canlı işlemi, commit veya push yapılmadı. `.env*` dosyaları okunmadı ya da yazdırılmadı.

## 2027-01-01 — Migration doğrulama engelinin kök neden incelemesi

- Migration zinciri `0001`–`0015` ve `0014`/`0015` webhook RPC sözleşmeleri kaynak üzerinden incelendi, ardından aşağıdaki geçici PostgreSQL testlerinde çalıştırıldı. `0015` aktif claim, beş dakikayı aşan stale claim devralımı ve yalnız güncel claim token'ıyla complete/release davranışını içeriyor.
- Migration denemeleri production'dan ayrı geçici kopya/container'larda yapıldı. Supabase CLI `3.2.0` container'ının gerçek yapılandırmasında Postgres imajı `POSTGRES_USER=supabase_admin` olarak gözlendi; CLI'nin bağlantı kontrolü `postgres` kullanıcısını istedi ve logda `FATAL: role "postgres" does not exist` görüldü. CLI `3.8.0` da rol/bağlantı uyumsuzluğunu gidermedi.
- CLI `3.8.0` denemesi `supabase/postgres:15.20.0.012` (3.42 GB) imajını çekti; Docker alanı 3.9 GB boşluktan 2 MB'a indi ve container loglarında `No space left on device` / `pg_wal/xlogtemp` hatası görüldü. Yalnız bu test sırasında çekilen, çalışan container'ı olmayan imaj silindi; disk alanı geri kazanıldı. `POSTGRES_USER=postgres` shell override'ı Supabase CLI'nin oluşturduğu container yapılandırmasını değiştirmedi. Geçici role bootstrap denemeleri de `supabase start`/migration reset'i başarıya ulaştırmadı.
- Webhook tarafında kaynak sözleşmesi ve DB davranışı izlendi: handler `busy` durumunu retryable hata yapıyor, `complete_processed_webhook` sonucu `false` ise eski claim sahibinin işlemini başarısız sayıyor ve release yalnız token ile deniyor. Transaction kayıtları `transaction_id` birincil anahtarına, subscription kayıtları provider subscription unique anahtarına upsert ediliyor; testlerde duplicate satır oluşmadı ve eşzamanlı claim'de tek sahip çıktı. Paddle'a para çekme/charge çağrısı webhook handler'ında yok.
- CLI'nin resmi `supabase db reset --local` komutu tamamlanmadı. Bunun yanında, aynı Supabase PostgreSQL 15.20.0.000 imajından oluşturulan geçici container'da image başlangıç işlemleri tamamlandıktan sonra `0001`–`0015` migration'larının tümü `psql --single-transaction` ile sıralı biçimde başarıyla uygulandı. İlk denemede image'ın `pgcrypto` extension'ını başlatma anında duplicate-key hatası alındı; image hazır olduktan sonra bekleyip yeniden çalıştırma başarılı oldu.
- Geçici DB assertions başarıyla doğruladı: ilk webhook claim `claimed`, aynı event'in eşzamanlı ikinci session claim'i `busy`; completed event `processed`; stale claim altı dakika geriye alındıktan sonra yeni token ile devralındı; eski token complete/release yapamadı, güncel token yapabildi; `authenticated` claim RPC'sini çağıramazken `service_role` çağırabiliyor; transaction ve subscription upsert'leri tek satır bırakıyor ve eski timestamp'li event güncel durumu ezmiyor. Webhook handler'ında ödeme/charge çağrısı olmadığı kaynak üzerinden ayrıca doğrulandı.
- Test migration'ları birer transaction içinde uyguladı; kasıtlı hata enjekte edilerek rollback davranışı ayrıca test edilmedi. CI migration job'unun başarılı olduğu da gözlenmedi. Dolayısıyla SQL migration ve kritik retry/idempotency davranışları geçici PostgreSQL üzerinde doğrulandı; CLI `db reset`/CI akışı yine ayrı bir üretim öncesi blokerdir.

### Bu aşamadaki uygulama doğrulaması

| Komut/kontrol | Sonuç |
| --- | --- |
| `npm run typecheck` | Başarılı |
| `npm run lint` | Başarılı |
| `npm test` | Başarılı — 35 test geçti; Node ESM module-type uyarıları var |
| `npm run build` | Başarılı — Next.js 16.3.8 |
| `git diff --check` | Başarılı |
| CLI `supabase db reset --local` | Başarısız — CLI/Postgres rol uyumsuzluğu |
| Geçici Postgres'te migration SQL | Başarılı — `0001`–`0015`, her dosya transaction içinde |
| Webhook/idempotency DB assertions | Başarılı — stale recovery, token sahipliği, grant sınırı, upsert tekrarı ve iki-session claim yarışı |

Bu nedenle PITLO production deploy'a hazır kabul edilmemelidir. `0014`/`0015` production'a uygulanmadı; canlı veritabanı, Paddle, deploy, commit ve push işlemi yapılmadı. SQL migration'ları geçici DB'de ve retry/idempotency davranışı test edildi; CLI migration reset/CI uyumluluğu çözülmeli ve production migration/deploy sıralaması owner onayıyla tamamlanmalıdır.

## 2027-01-01 — Son Supabase migration/CI doğrulama

- **CLI/major uyumu:** Resmi Supabase CLI `3.2.0` kaynakları incelendi; config PostgreSQL major `15` ile eşleşiyor. Mevcut `public.ecr.aws/supabase/postgres:15.20.0.000` imajı izole ve ağsız testte temiz bootstrap sonrası hem `postgres` hem `supabase_admin` rollerini oluşturdu; `postgres` oturumu başarılı oldu. Böylece önceki hata için yalnızca `POSTGRES_USER=supabase_admin` veya major sürüm uyumsuzluğu kök neden kabul edilmedi. Eski PGDATA/volume başlangıç durumu olası ama kanıtlanmış değil.
- **Resmi CLI denemesi:** `.env*` içermeyen, yalnız config ve migration'lardan oluşan geçici fixture kullanıldı. `supabase db reset --local`, stack çalışmadığı için önce beklenen şekilde durdu. Temiz izole stack `Initialising schema` sonrasında `DbSetupError: error running container: exit 1` verdi; filtrelenmiş debug çıktısında Realtime migration connection pool timeout'u (~14.952 sn) görüldü. Realtime/Storage kapalı ikinci deneyde GoTrue migration container'ı DB oturumu açmadan takılı kaldı; test süreci durduruldu ve yalnız bu deneyde oluşturulan container/volume/network temizlendi. Bu nedenle CLI migration reset başarılı doğrulanmadı.
- **Disk/Docker:** Başlangıç ve bitişte `/` üzerinde 4.7 GB boş alan vardı; imaj listesi değişmedi, yeni büyük imaj indirilmedi. Test sonrası container/volume/network kalmadı. Önceden mevcut PostgreSQL 15.20.0.000 imajı 1.54 GB olarak korundu.
- **CI:** Uzak workflow'un son run'ı `47624280678` başarılı olsa da yalnız CLI/config doğrulaması yaptı; `deploy` atlandı, migrations uygulanmadı. Tracked `supabase-migrations.yml` workflow'u artık contiguous migration check ve clean local `supabase start` + `supabase db reset` adımları içeriyor; bu değişiklik push edilmediği için GitHub üzerinde çalıştırılamadı. Workflow production deploy yapmıyor.
- **Rollback:** `0001`–`0015` için rollback denenmedi. Data-bearing tabloları drop etmek, `0002` `ad_request`/`0004`–`0008` quota verilerini veya `0009`–`0011` backfill/Paddle durumunu kaybettirebilir; `0003`/`0010` `NOT NULL` koşullarını geri koymak mevcut satırlarda başarısız olabilir. `0012`–`0015` geri alınması Paddle idempotency, claim ownership, RLS/grant ve entitlement garantilerini bozabilir. Üretimde reverse SQL yerine forward fix/owner kararlı backup restore gerekir.
- **Dokümantasyon:** `PITLO_ANALYSIS.md`, bu log ve `docs/deployment.md` güncellendi; üretim için yalnızca uygulanabilir manuel checklist eklendi.

### Bu aşamada gerçekten doğrulananlar

| Kontrol | Sonuç |
| --- | --- |
| Cached PostgreSQL 15.20.0.000 temiz image role probe | Başarılı — `postgres` ve `supabase_admin` var; `postgres` bağlantısı çalıştı |
| Supabase CLI 3.2.0 clean `start` | Başarısız — Realtime migration DB pool timeout'u, sonra `DbSetupError` |
| Supabase CLI `db reset` | Başarısız/ulaşılamadı — stack önce başlayamadı |
| Uzak workflow run `47624280678` | Job başarılı; yalnız config/CLI doğrulaması, migration uygulanmadı, deploy atlandı |
| Güncellenmiş workflow GitHub çalıştırması | Çalıştırılamadı — değişiklik remote'a gönderilmedi |
| Migration rollback | Test edilmedi |
| Önceki typecheck/lint/test/build ve geçici PostgreSQL/webhook testleri | Önceki rapordaki başarılı sonuçlar korundu; bu turda tekrarlanmadı |

Production DB, Paddle canlı ayarları, deploy, commit veya push yapılmadı. Güncel release-readiness: **production'a hazır değil**; official CLI reset/CI doğrulaması tamamlanmalı, migration rollback yerine kurtarma prosedürü onaylanmalı ve production pending migration durumu sahibi tarafından doğrulanmalıdır.

## 2027-01-01 — Güvenli test branch'inde gerçek CI doğrulaması

- Kullanıcının açık isteğiyle `test/supabase-migrations-cli-20270101` branch'i oluşturuldu ve yalnız `.github/workflows/supabase-migrations.yml`, `supabase/config.toml`, `0014` ve `0015` migration girdileri gönderildi. Son doğrulama commit'i `7c83e80`; `main` branch'ine dokunulmadı.
- GitHub Actions run [53114019302](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114019302) gerçek temiz runner'da CLI/config/major/sıra kontrolleri, `supabase start`, `supabase db reset` ve cleanup adımlarını geçti.
- Ek doğrulama run [53114425891](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114425891) 15 migration sürümünün `supabase_migrations.schema_migrations` tablosunda bulunduğunu; webhook lease kolonlarını, RLS flag/policy'lerini ve RPC grant sınırlarını doğruladı. SQL assertions claim/busy/processed, hatalı token reddi, doğru token tamamlaması, stale lease devralımı ve release sahipliğini çalıştırdı.
- Son run [53114746698](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114746698) iki sentetik kullanıcıyla gerçek project RLS görünürlüğünü sınadı; yalnız kullanıcının kendi proje satırı görüldü. Tüm doğrulama adımları ve `supabase stop --no-backup` başarılı; deploy işi her run'da atlandı.
- İlk iki geçici CI run'ı adım eklemek için kullanıldı; son run tüm mevcut assertions ile yeşil. `typecheck`, lint, unit test ve production build bu değişikliklerle ilgili olmadığı ve önceki turda geçtiği için tekrarlanmadı.
- Resmi temiz CI'da önceki role hatası ve local Realtime/Auth başlangıç hataları oluşmadı. Eski role hatasının kesin tarihsel kaynağı kanıtlanmış sayılmıyor; doğrulanan sonuç CLI 3.2.0 + PostgreSQL 15 clean runner uyumluluğudur.
- GitHub loglarında Node.js 20 deprecation uyarısı var; migration run'ı başarılı ve deploy'u etkilemiyor. Disk/Docker local test kaynakları temiz, production kaynaklarına dokunulmadı.

Bu CI kanıtı `0001`–`0015` migration'larının **temiz local Supabase test veritabanında** uygulanmasını ve temel webhook/RLS davranışlarını doğrular. Production migration geçmişi, production backup restore ve gerçek cutover doğrulanmış değildir; production'a geçiş için ayrıca owner onayı gerekir.

## 2027-01-01 — Final Supabase migration ve cleanup run

- Workflow cleanup assertion'ı `test/supabase-migrations-cli-20270101` branch'inde `6473194` commit'iyle eklendi ve push edildi; `main` değiştirilmedi.
- Final GitHub Actions run [53115092924](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53115092924) **başarılı**. CLI/config ve migration sırası kontrolü, temiz Supabase servis başlangıcı, `supabase db reset`, migration `0001`–`0015`, final schema/webhook/RLS testleri ve Docker cleanup adımı geçti.
- Cleanup assertion'ı project ID'li container, volume ve network kalmadığını doğruladı. Deploy işi **skipped** kaldı; production Supabase, Paddle veya Vercel'e işlem yapılmadı.
- Son yerel disk ölçümü `/workspaces` üzerinde 4.7 GB boş alan gösterdi; Docker container/volume listeleri boştu. Bu turda büyük image indirilmedi. Önceki typecheck/lint/35-test/build ve temporary PostgreSQL concurrency sonuçları korundu; tekrar çalıştırılmadı.
- Önceki nottaki “CI migration reset engeli açık” sonucu artık güncel değildir: temiz CI doğrulaması başarıyla kapandı. Yerel eski `role "postgres" does not exist` hatasının tarihsel kökü kesin olarak belirlenemedi ve temiz CI'da tekrarlanmadı.
- Rollback `0001`–`0015` test edilmedi; production migration durumu, backup restore, Paddle ayarları ve deploy sırası doğrulanmadı. **Release readiness:** migration CI kapısı geçti; production cutover için owner kontrollü önkoşullar hâlâ tamamlanmalı, dolayısıyla production release onayı verilmemelidir.

## 2027-01-01 — Supabase CLI Realtime timeout / issue #6775

- Supabase CLI [issue #6775](https://github.com/supabase/cli/issues/6775), Windows 11 + Docker Desktop ve CLI `2.118.0-beta.72` ile **experimental stack** için açılmıştır. Realtime `DB_HOST=host.docker.internal`, yayımlanmış DB portu `DB_PORT` ve `DB_IP_VERSION` olmadan başlamış; bu host IPv4 ve IPv6 adreslerine çözülürken container'da IPv6 route'u olmadığı için Realtime logunda `:enetunreach`, ardından yaklaşık 15 saniyelik DBConnection pool timeout'u görülmüştür. `ERL_AFLAGS=-proto_dist inet_tcp` DB socket ailesini sabitlemez. Issue'daki servisler Realtime `v2.134.5` ve Postgres `17.6.1.173` imajlarıdır; rapor edilen deneyde aynı Realtime imajı `DB_IP_VERSION=ipv4` ile başarılı olmuştur.
- Kök neden Supabase CLI'nın **experimental stack** servis yapılandırmasındadır. [PR #6777](https://github.com/supabase/cli/pull/6777) 2026-09-24'te merge edilmiş; stack Realtime tanımına `DB_IP_VERSION=ipv4` ve bunu doğrulayan test eklemiştir. Kaynak kontrolünde bu ayar CLI `v3.2.0` ve `v3.8.0` kodunda mevcuttur. `v3.8.0`, 2027-01-01 tarihinde son stable release'tir (`v3.9.0-beta.10` prerelease); dolayısıyla issue düzeltmesi desteklenen CLI sürümlerine dahil edilmiştir. Legacy `supabase start` yolunun Realtime tanımı ise DB'ye Docker ağındaki container adıyla bağlanır; issue'daki `host.docker.internal` topolojisiyle aynı değildir.
- PITLO test kaydı: `supabase/config.toml` `db.major_version=15` kullanıyor ve `[experimental] stack` etkin değil. İzole CLI `3.2.0` denemesinde yalnızca `DbSetupError` ile birlikte Realtime migration DB pool timeout'u (`14.952` sn) kaydedilmiş. **Gerçek Realtime container logu, kullanılan `DB_HOST`, `DB_PORT`, `DB_IP_VERSION`, IPv4/IPv6 çözümleme sonucu ve testteki Realtime imaj etiketi kayda alınmamış.** Bu yüzden test, #6775'in `:enetunreach` imzasıyla eşleştirilemez. O denemedeki Postgres imajı `15.20.0.000` olup issue'daki `17.6.1.173` ile farklıdır; Realtime imaj sürümü karşılaştırılamamaktadır.
- Checkout'taki `supabase/.temp/cli-latest` şu an `3.8.0` gösteriyor; bu metadata, önceki timeout denemesinin hangi binary ve image'larla çalıştığını kanıtlamaz. Paylaşımlı Docker hostundaki tüm container/network'leri listeleme izni verilmediği için mevcut canlı Realtime logu alınmadı; bu sınırı aşmak için tekrar denenmedi.
- **Karar:** Issue #6775 CLI bug'ı olarak upstream'de düzeltilmiştir, ancak PITLO timeout'unun aynı kök nedenden kaynaklandığı kanıtlanmamıştır. İzole test config'ine/servise `DB_IP_VERSION` override'ı eklenmedi ve ayar zorlanmadı. Yeniden üretim gerekirse yalnız benzersiz, izole stack üzerinde CLI/backend modu ve Realtime logları ile `DB_HOST`, `DB_PORT`, `DB_IP_VERSION` değerleri kaydedilip ardından IPv4 testi yapılmalıdır.

## 2027-01-01 — Support/Donation temizliği ve editorial-industrial frontend

- Başlangıçta aktif branch `test/supabase-migrations-cli-20270101`, HEAD `72e7dc4` idi. Worktree kullanıcıya ait çok sayıda unstaged/untracked değişiklik içeriyordu; bunlar korunup ayrı branch/commit/push yapılmadı.
- `/support` page ve erişim bağlantıları kaldırıldı; sitemap güncellendi. Donation-specific API/action/env/dependency bulunmadı. Genel `/feedback`, auth, Supabase, Paddle checkout/subscription/webhook, entitlement ve mevcut iş akışları korundu.
- Marketing, pricing/legal, auth/password, app shell/sidebar/mobile nav, dashboard/projects/campaigns, profile/billing, feedback, welcome, loading/error yüzeyleri ve responsive styling yenilendi. Design tokens/primitives/Pitora compatibility boundary `docs/design-system.md` içinde açıklandı; Pitora özelliği veya bağımlılığı eklenmedi.
- Final check'ler: `npm run typecheck` başarılı; `npm run lint` başarılı; `npm test` başarılı (35 test, 0 başarısız; Node ESM module-type uyarıları mevcut); CSS responsive/focus düzeltmelerinden sonra `npm run build` başarılı (Next.js 16.3.8, `/support` route listesinde yok); `git diff --check` başarılı.
- Önceki yerel HTTP smoke: `/`, `/login`, `/welcome`, `/sitemap.xml` 200; `/support` 404; sitemap Support içermiyor. Bu smoke test CSS-only son değişiklikten önceydi. Gerçek browser viewport/console/klavye ve login/signup/reset, campaign ve billing etkileşimleri test edilmedi; manuel kullanıcı testi gerekli.
- Son disk ölçümü: `/workspaces` 32 GB toplam, 26 GB kullanım, 4.5 GB boş; `.next` 361 MB, `node_modules` 490 MB. Build cache temizliği veya paket kaldırma yapılmadı.
- Commit/push/deploy yok; Supabase production DB, canlı Paddle ve gerçek kullanıcılar üzerinde işlem yapılmadı. CI migration branch'i ve önceden doğrulanmış migration çalışmaları değiştirilmedi.

**Kullanıcı testi kararı:** local build ve route kontrolleri nedeniyle arayüz manuel kullanıcı kabulüne hazır; responsive görsel doğrulama ve gerçek iş akışları kullanıcı/QA tarafından kontrol edilmeli. **Production release'e hazır olduğu iddia edilmemektedir**; production migration/backup, canlı Paddle ve owner onaylı cutover hâlâ ayrı kapılardır.

## 2027-01-01 — CI typecheck route type generation fix

- Actions run [53118692092](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53118692092) failed in `npm run typecheck`: `src/app/layout.tsx` referenced the global `LayoutProps<"/">` helper before Next.js generated route types in the fresh runner.
- Next.js 16 docs specify that `LayoutProps` is generated by `next dev`, `next build`, or `next typegen`, and recommend running `next typegen` before TypeScript in CI. Updated the `typecheck` script to run `next typegen && tsc --noEmit`.
- Validation after the change: `npm run typecheck`, `npm run lint`, and `npm test` passed (35 tests). `npm run build` was attempted but could not fetch Geist fonts from Google Fonts in this environment; this is a network-dependent build blocker, not a TypeScript or route-type failure.
- No commit, push, deployment, or production service changes were made.

## 2027-01-02 — Ücretsiz geliştirme altyapısı ve Playwright CLI

- Mevcut branch `main`; başlangıçta `supabase/.temp/cli-latest` ve `supabase/.temp/linked-project.json` kullanıcı değişiklikleri vardı. Bu iki dosyaya dokunulmadı; production, migration, payment, commit ve deploy işlemi yapılmadı.
- GitHub MCP `list_workflows`, Vercel MCP `get_git_deployment_context`, Supabase MCP proje/organizasyon okuması ve Paddle live MCP `account.get` read-only kontrolü başarılı. Vercel Hobby ve Supabase Free planları doğrulandı.
- `@playwright/cli@0.1.27` global kuruldu; Firefox ve yerel browser system dependencies kuruldu. Playwright MCP kurulmadı/kullanılmadı; `opencode.json` içindeki mevcut Playwright kaydı korunmuştur.
- `scripts/pitlo-playwright-smoke.js` ve `.agents/skills/playwright-cli/SKILL.md` eklendi; `docs/testing.md` ve QA skill CLI akışına geçirildi. `.vscode/mcp.json` içine Context7 `/mcp/oauth` kaydı eklendi; mevcut Supabase/Vercel girdileri değişmedi.
- Firefox ile local production build üzerinde Playwright CLI browser smoke: **23/23 kontrol geçti**. On route HTTP 200; pricing navigasyonu/yıllık buton; login/signup required-field UI; desktop/mobile overflow yok; screenshot üretildi; yerel console/page error ve beklenmeyen HTTP/network error yok. İki RSC abort navigasyon kaynaklı beklenen iptal; Vercel Analytics local script'i stub edildi.
- Login/signup geçerli kimlikle gönderilmedi; authenticated dashboard/customer akışı ve Paddle Sandbox ödeme akışı çalıştırılmadı. Gerçek ödeme yapılmadı. Kullanıcı Sentry'yi kapalı tutmayı seçti; Context7 OAuth/doküman çağrıları henüz tamamlanmadı.
- Resmî plan kanıtları ve kullanım limitleri `MCP_SETUP_REPORT.md` içinde. Sentry yeni organizasyonları 14 günlük Business trial ile başlattığından, kullanıcı Developer Free org/proje sağlamadan Sentry kaydı oluşturulmadı. Figma beklemede.
- Son doğrulama: `npm run typecheck` başarılı; `npm run lint` başarılı (uyarı yok); `npm test` başarılı (35/35, mevcut Node ESM module-type uyarıları); `npm run build` başarılı (Next.js 16.3.8); `node --check scripts/pitlo-playwright-smoke.js`, MCP JSON parse ve `git diff --check` başarılı. Playwright Firefox smoke 23/23 kontrol geçti.
- Kullanıcı yeni Sentry organizasyonunun ücretsiz Business trial özelliklerini etkinleştirmemek için Sentry'yi kapalı tutmayı seçti. Context7 OAuth'u VS Code'da elle tamamlayacak; bağlantı ve dört doküman çağrısı henüz doğrulanmış değil. Non-production auth/Paddle Sandbox test ortamı mevcut değil.

## 2027-01-02 — AI ve Paddle kritik hata incelemesi

- AI hatasının kök nedeni: varsayılan `gemini-2.5-flash-lite` 2026-10-20'de, fallback `gemini-2.0-flash-lite` ise 2026-06-01'de emekliye ayrılmıştı. Tam analiz ve ek hook üretimi `gemini-3.5-flash-lite` fallback'ine geçirildi; var olan `AI_MODEL` değeri ilk aday olarak korunuyor. `AI_PROVIDER_API_KEY`/`GEMINI_API_KEY` varlığı veya değerleri okunmadı. Provider isteklerine 45 saniye timeout ve yalnızca HTTP durumu/hata adı içeren güvenli log eklendi.
- Paddle uygulaması Production'a kilitli; checkout önizlemesi/ID/tutar/dönem/7 günlük trial doğrulaması kodda mevcut. Sonraki salt-okunur Paddle Live kontrolünde Starter/Pro/Advanced ürünleri ve altı aktif USD fiyatı kod hedefleriyle (aylık $19.99/$49.99/$99.99; yıllık $199.90/$499.90/$999.90; 7 günlük trial) eşleşti. **Gerçek checkout kök nedeni:** Live hesapta Paddle `default_url` boş; `pitlo.me` checkout domain'i approved. Paddle Checkout çalışması için varsayılan ödeme bağlantısı gerekir.
- Production checkout konfigürasyonunu değiştirmek için explicit owner approval olmadığından `https://www.pitlo.me/pricing` bağlantısı Paddle Dashboard'da ayarlanmadı. Kullanıcı Sandbox istemedi; hiçbir ödeme/transaction başlatılmadı. Vercel `/pricing` error cluster görünmedi; Hobby plan log retention yedi günlük geçmiş logu okumaya izin vermedi, son 50 dakikada eşleşen Paddle logu bulunmadı. Deployment env var değerleri okunmadı.
- Checkout akışının güvenli hata kayıtları iyileştirildi; raw provider payload, secret, müşteri verisi veya API çağrısı eklenmedi. Üretim/Sandbox ayarı, ürün/fiyat, abonelik, webhook, ödeme, DB, deploy, commit veya push işlemi yapılmadı.
- `npm run typecheck`, `npm run lint`, `npm test` (37/37), `npm run build` başarılı. Yerel Playwright CLI smoke 23/23 geçti; gerçek checkout/oturum ve ödeme testi çalıştırılmadı.
- Ayrıntı: [PITLO_BUGFIX_REPORT.md](./PITLO_BUGFIX_REPORT.md). Paddle Live checkout kök nedeni bulundu; owner'ın Paddle Dashboard'da default payment link ayarlaması gerekiyor. Production ayarı değiştirilmedi ve ödeme tamamlanmadı.

## 2027-01-02 — Paddle Live salt-okunur checkout ve webhook doğrulaması

- Production Paddle API kimlik doğrulaması başarılı; API ortamı `production`. Hesapta bir aktif `live_` client token var. Vercel `pitlo` Production hedefinde gerekli Paddle environment, client token, API key, signing/webhook secret ve plan Product/Price ID değişken adları mevcut. Hiçbir değer çözümlenmedi veya raporlanmadı; client token eşitliği ve webhook signing secret eşitliği doğrudan karşılaştırılmadı.
- Starter, Pro ve Advanced için altı Production Product ID ve Price ID, deployed pricing asset'leri ve Paddle kataloğuyla birebir eşleşti. USD fiyatları aylık $19.99/$49.99/$99.99, yıllık $199.90/$499.90/$999.90; hepsinde 7 günlük trial var.
- Altı ayrı `transactions.preview` çağrısının her biri doğru Price ID ve USD yapılandırmasıyla eşleşti; trial nedeniyle due-now toplamı sıfırdı. Preview salt okunurdur; transaction oluşturulmadı.
- Paddle Production hesabında `default_url` hâlâ boş. Aktif webhook destination doğru uygulama route'una (`/api/webhooks/paddle`) bağlı olsa da, uygulamanın işlediği on `transaction.*` olayı destination'a ekli değil. `transaction.paid`/`transaction.completed` olmadan aktif abonelik entitlement kontrolü gerekli son işlem durumunu göremeyebilir. Bu iki hesap ayarı Production etkili olduğundan salt-okunur talimata uyularak değiştirilmedi.
- Taze anonim Playwright browser'ında `https://www.pitlo.me/pricing` HTTP 200, üç planın aylık fiyatları ve üç Subscribe butonu görüldü. Butona basınca beklenen “Sign in or create an account before subscribing.” hatası çıktı. App POST'u ve Paddle ödeme/hesap mutasyonu gözlenmedi; `public.profitwell.com` dış origin'i engellendi. Browser bir console error ve bir warning bildirdi; kaynakları teşhis edilmedi ve console temiz olarak işaretlenmedi.
- Gerçek ödeme, transaction, abonelik, webhook, müşteri, katalog, environment veya deployment değişikliği yapılmadı. Full hosted checkout/abonelik doğrulaması owner'ın payment link ve webhook event ayarlarını düzeltmesinden sonra güvenli ve ödemesiz testle doğrulanmalıdır. Commit/push yok.
- Rapor güncellendi: [PITLO_BUGFIX_REPORT.md](./PITLO_BUGFIX_REPORT.md). Bu devam turunda yalnızca dokümantasyon değişti; `npm run typecheck`, `npm run lint`, `npm test` (37/37) ve `npm run build` tekrar çalıştırıldı ve geçti. Test runner mevcut Node ESM module-type uyarıları verdi. `git diff --check` final doğrulamasında yeniden çalıştırıldı.

## 2027-01-02 — Paddle Live son teknik doğrulama

- Salt-okunur Paddle Live kontrolü: authenticated API `production`; tek aktif client token `live_` prefix; aktif webhook `/api/webhooks/paddle`, API v1/platform, 10 transaction olayı ve subscription/customer olayları mevcut. `default_url` artık `https://www.pitlo.me/...`; `pitlo.me` approved ve Paddle docs `www` varyantına izin veriyor. Vercel Paddle variable adları `production` hedefli ve `decrypt=false`; hiçbir değer raporlanmadı.
- Webhook kod incelemesinde Vercel secret eşleşmesi okunmadan doğrulanamadı. Ayrıca destination'da mevcut `subscription.imported` ve `customer.imported` olaylarının processor switch'inde eksik olduğu görüldü; bunlar mevcut subscription/customer handler'larına bağlandı. SDK imzası sonrası event zarfı için eksik `eventId`, `eventType`, geçersiz `occurredAt` veya `data` kontrolü eklendi; geçersiz zarf DB claim'inden önce reddediliyor.
- Yalnızca local fake secret ve synthetic payload kullanan Paddle SDK testleri eklendi: doğru ham body HMAC, yanlış/eski imza, bozuk JSON, eksik envelope, 10 transaction + 9 subscription + customer event parse'ı ve bilinmeyen event. Entitlement testleri paid/completed kabulü ve unpaid/canceled reddini kapsıyor.
- `npm test`: 42/42 geçti; `npm run typecheck` geçti; değişen dosyalara ESLint geçti. Tam `npm run lint` ve production build, hem Turbopack hem Webpack denemesinde ortam worker'ı `SIGTERM` ile sonlandığından tamamlanamadı. Playwright UI kodu değişmediği için önceki 23/23 local smoke ve anonymous pricing kontrolü tekrar kullanılmak üzere rapora alındı.
- Production DB/Paddle'a hiçbir write yapılmadı; webhook gönderilmedi; checkout, transaction, müşteri, abonelik, payment, deploy, commit veya push yok. SQL idempotency ve entitlement davranışı koddan incelendi; gerçek RPC/eşzamanlı DB testi güvenli izole DB olmadığı ve DB yazımı yasak olduğu için yapılmadı. Son rapor: [PITLO_FINAL_PADDLE_VERIFICATION.md](./PITLO_FINAL_PADDLE_VERIFICATION.md). Eski bulgu özeti güncel durumla işaretlendi: [PITLO_BUGFIX_REPORT.md](./PITLO_BUGFIX_REPORT.md).

## 2027-01-02 — SIGTERM tekrar doğrulaması ve Production secret sınırları

- Tam `npm run lint` log dosyasına yönlendirilip süreç ilerlemesi izlenerek yeniden çalıştırıldı; exit 0, ESLint diagnostic yok. Tam `npm run build` de aynı şekilde exit 0; optimized compile, TypeScript, page-data toplama ve statik sayfalar başarıyla tamamlandı. Doğrudan Next.js build komutu da başarıyla tamamlandı; build ayarları, kaynak kodu ve test kapsamı değiştirilmedi.
- Önceki `SIGTERM` denemelerinin kanıtları karşılaştırıldı: cgroup memory limiti sınırsız, OOM/OOM-kill sayacı sıfır, disk alanı yeterli, başarılı build sırasında süreç RSS yaklaşık 720 MB. Yeni tam çalıştırmalar başarılı ve hata/diagnostic içermiyor; kod hatası veya OOM bulgusu yok. Eski sinyali gönderen dış süreç araçtan görülemediği için kesin sinyal kaynağı kanıtlanamadı; mevcut sonuç, önceki kesintilerin geçici yürütme/süreç denetimi kaynaklı olabileceğini düşündürüyor ama bu bir kesin atıf değil.
- Production secret'larının değerleri, hash/fingerprint'leri okunmadı veya raporlanmadı; herhangi bir secret değiştirilmedi. Önceden `decrypt=false` ile görülen Production variable adları varlık doğrulaması sağlıyor; webhook secret'ının Paddle destination secret'ıyla eşitliği ve checkout identity signing secret'ın en az 32 byte olması güvenli non-disclosing bir verifier olmadan **BLOCKED** kaldı.
- Production API/DB write, webhook gönderimi, checkout/ödeme/transaction/müşteri/abonelik oluşturma, environment değişikliği, deploy, commit veya push yapılmadı. Güncel ayrıntılı sonuç: [PITLO_FINAL_PADDLE_VERIFICATION.md](./PITLO_FINAL_PADDLE_VERIFICATION.md).
