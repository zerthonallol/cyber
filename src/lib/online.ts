/**
 * Онлайн-функции (внешние ссылки вроде Telegram) работают только при наличии сети.
 * Без интернета они отключаются и затемняются, а сама игра работает полностью.
 */
export function initOnlineAwareness() {
  const root = document.documentElement;
  const update = () => root.classList.toggle('offline', !navigator.onLine);
  update();
  window.addEventListener('online', update);
  window.addEventListener('offline', update);

  // Любая внешняя ссылка: нет сети — не открываем.
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="http"]');
      if (a && !navigator.onLine) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );
}
