# ANTEP TELDOLAP

React + Vite + Supabase ile hazırlanmış web uygulaması.

## 1) Supabase SQL kurulumu

İlk veritabanı tablolarını daha önce oluşturduğunuz için yalnızca `supabase/02_app_setup.sql` dosyasının tamamını Supabase SQL Editor'a yapıştırıp **Run** yapın.

Bu dosya:
- Güvenli sipariş oluşturma fonksiyonu ekler.
- Ürün fiyatını ve stok miktarını sunucuda doğrular.
- Veresiye siparişini müşteri hesap hareketine ekler.
- Ürün fotoğrafları için Storage alanını ve yönetici izinlerini kurar.
- İlk yönetici hesabının rolünü tekrar doğrular.

## 2) GitHub'a dosyaları yükleme

Bu ZIP dosyasını bilgisayarında çıkar. GitHub'daki `antep-teldolap` deposunda **Add file → Upload files** seçeneğine gir. ZIP'in içindeki dosya ve klasörleri (zip dosyasının kendisini değil) sürükleyip bırak. `src` ve `supabase` klasörleri korunmalı. En altta **Commit changes** seç.

## 3) Vercel'e bağlama

Vercel → Add New → Project bölümünde GitHub deposu `antep-teldolap` seçilir.

Framework: Vite (otomatik algılanmalı)
Build command: `npm run build`
Output directory: `dist`

Environment Variables ekle:
- `VITE_SUPABASE_URL` = `https://smfmxtvxtqlsirczzxbo.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = Supabase panelindeki `sb_publishable_...` anahtarı

Ardından Deploy.

## 4) İlk yönetici

Supabase Authentication bölümünde `attorer27@gmail.com` kullanıcısının oluşturulmuş olması gerekir. SQL kurulum dosyası bu hesabı admin yapar. Yönetici girişini test edin.

## Önemli güvenlik notları

- Publishable key tarayıcıda kullanılmak üzere tasarlanmıştır. `sb_secret_` veya `service_role` anahtarlarını asla Vercel'e `VITE_` değişkeni olarak koymayın ve kimseyle paylaşmayın.
- Müşteri kendi hesabını oluşturabilir. Yönetici rolü yalnızca güvenilir SQL işlemiyle verilir.
- Sipariş verme fonksiyonu fiyat ve stok kontrolünü sunucu tarafında yapar.
- Bu ilk sürüm temel iş akışıdır. Gerçek müşterilere açmadan önce test siparişi, iptal durumunda stok iadesi, e-posta doğrulaması ve yedekleme süreçlerini kontrol edin.
