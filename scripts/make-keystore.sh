#!/usr/bin/env bash
# Upload keystore üretir ve GitHub Secret'larına girilecek 4 değeri yazdırır.
# Tablet/telefon kullanıcısı: GitHub Codespaces terminalinde `bash scripts/make-keystore.sh` çalıştır.
# Windows/Mac/Linux: JDK (keytool) kuruluysa aynı şekilde çalışır (Git Bash / WSL).
set -euo pipefail

OUT="${1:-upload.keystore}"
ALIAS="${ANDROID_KEY_ALIAS:-upload}"

if [ -e "$OUT" ]; then
  echo "HATA: $OUT zaten var. Üzerine yazmamak için durdum (silip tekrar dene)." >&2
  exit 1
fi
command -v keytool >/dev/null || { echo "HATA: keytool (JDK) bulunamadı." >&2; exit 1; }

# PKCS12'de depo ve anahtar parolası aynı olmalıdır: tek parola üretiriz.
if command -v openssl >/dev/null; then
  PASS="$(openssl rand -hex 12)"
else
  PASS="$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')"
fi

keytool -genkeypair -v -storetype PKCS12 \
  -keystore "$OUT" -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" \
  -dname "CN=Shadow Legion, OU=Games, O=emrekurbanci, C=TR" >/dev/null

B64="$(base64 -w0 "$OUT" 2>/dev/null || base64 "$OUT" | tr -d '\n')"

cat <<MSG

✅ Keystore oluşturuldu: $OUT

GitHub → repo → Settings → Secrets and variables → Actions → "New repository secret"
ile şu 4 secret'ı ekle (isim → değer):

ANDROID_KEYSTORE_PASSWORD
$PASS

ANDROID_KEY_PASSWORD
$PASS

ANDROID_KEY_ALIAS
$ALIAS

ANDROID_KEYSTORE_BASE64
$B64

⚠️  $OUT dosyasını ve parolayı güvenli bir yere YEDEKLE (örn. parola yöneticisi). Repoya ASLA ekleme
    (.gitignore *.keystore'u zaten dışarıda tutar). Kaybedersen Play Console'dan "upload key reset" gerekir.
MSG
