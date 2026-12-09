# Сборка APK (офлайн-игра, без Google)

Нужно: Node 20+, JDK 21, Android SDK (переменная ANDROID_HOME). Интернет нужен только на время сборки.

    bash scripts/build-apk.sh      # получится europa4.apk

Без своего компьютера: залей проект в GitHub → вкладка Actions → "Build APK" → Run workflow → скачай артефакт europa4-apk.

- Игра, 3D-модели, звуки и шрифты вшиты в APK — работает в режиме полёта.
- Внешние ссылки (Telegram) открываются только при наличии сети, без неё затемнены и неактивны.
- Нет Google Fonts, Firebase, аналитики и Play Services.
- Иконка: assets/make_icon.py (python3 assets/make_icon.py пересоздаёт PNG).
- Сборка релизная (release), подписана вашим ключом europa4.jks. Сохраните ключ: для обновлений нужен тот же.
