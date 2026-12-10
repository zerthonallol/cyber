#!/usr/bin/env bash
# Сборка APK: нужны Node 20+, JDK 21, Android SDK (ANDROID_HOME) и интернет (только на время сборки).
# Результат: europa4.apk — работает без интернета, без Google-сервисов.
set -euo pipefail
cd "$(dirname "$0")/.."

npm install
node scripts/fetch-fonts.mjs
npm run build

[ -d android ] || npx cap add android
npx cap sync android

APP=android/app/src/main
# иконки
for d in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  mkdir -p "$APP/res/mipmap-$d"
  cp assets/icons/mipmap-$d/*.png "$APP/res/mipmap-$d/"
done
mkdir -p "$APP/res/mipmap-anydpi-v26" "$APP/res/values"
cat > "$APP/res/mipmap-anydpi-v26/ic_launcher.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@mipmap/ic_launcher_background"/>
  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
XML
cp "$APP/res/mipmap-anydpi-v26/ic_launcher.xml" "$APP/res/mipmap-anydpi-v26/ic_launcher_round.xml"
rm -f "$APP"/res/mipmap-*/ic_launcher_foreground.xml "$APP/res/drawable-v24/ic_launcher_foreground.xml" "$APP/res/drawable/ic_launcher_background.xml" 2>/dev/null || true

# горизонтальная ориентация
sed -i 's|<activity|<activity android:screenOrientation="sensorLandscape"|' "$APP/AndroidManifest.xml"
grep -q sensorLandscape "$APP/AndroidManifest.xml"

# полноэкранная активность
cp android-overrides/MainActivity.java "$APP/java/com/zerthonal/europa4/MainActivity.java"

# ---------- РЕЛИЗНАЯ сборка + подпись ----------
(cd android && ./gradlew assembleRelease)
UNSIGNED=$(ls android/app/build/outputs/apk/release/*.apk | head -1)

# ключ подписи: из секретов (KEYSTORE_BASE64, KS_PASS) или создаём новый
if [ -n "${KEYSTORE_BASE64:-}" ] && [ -n "${KS_PASS:-}" ]; then
  echo "$KEYSTORE_BASE64" | base64 -d > europa4.jks
else
  KS_PASS=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 20)
  keytool -genkeypair -v -keystore europa4.jks -alias europa4 -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" -dname "CN=Europa-4, O=Zerthonal Games, C=RU"
  mkdir -p keystore-out
  cp europa4.jks keystore-out/
  printf 'alias: europa4\npassword: %s\n' "$KS_PASS" > keystore-out/PASSWORD.txt
  echo "!!! Создан НОВЫЙ ключ подписи: keystore-out/. Сохрани его — для обновлений игры нужен тот же ключ."
fi

BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$BT/zipalign" -f -p 4 "$UNSIGNED" aligned.apk
"$BT/apksigner" sign --ks europa4.jks --ks-key-alias europa4 --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --out europa4.apk aligned.apk
"$BT/apksigner" verify europa4.apk
rm -f aligned.apk europa4.apk.idsig
echo "Готово: $(pwd)/europa4.apk (релиз, подписан)"
