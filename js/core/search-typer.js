// Анимация плейсхолдера в строке поиска: печатает случайные названия фильмов по буквам.
(() => {
  const input = document.querySelector('.search__input');
  if (!input) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const DEFAULT = input.placeholder;
  const PREFIX = '';
  let titles = [
    'Интерстеллар', 'Начало', 'Матрица', 'Бойцовский клуб', 'Зелёная миля',
    'Побег из Шоушенка', 'Криминальное чтиво', 'Дюна', 'Оппенгеймер', 'Брат',
    'Иван Васильевич меняет профессию', 'Властелин колец', 'Тёмный рыцарь',
    'Во все тяжкие', 'Игра престолов', 'Паразиты', 'Джокер', 'Унесённые призраками',
  ];

  // Подтягиваем актуальные названия из TMDB, если получится
  if (typeof tmdb === 'function') {
    tmdb('/trending/all/week').then(d => {
      const fresh = (d.results || []).map(i => i.title || i.name).filter(t => t && t.length <= 40);
      if (fresh.length >= 5) titles = fresh;
    }).catch(() => {});
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const paused = () => document.activeElement === input || input.value !== '' || document.hidden;
  let last = '';

  function pick() {
    let t;
    do { t = titles[Math.floor(Math.random() * titles.length)]; } while (t === last && titles.length > 1);
    return (last = t);
  }

  async function waitWhilePaused() {
    if (!paused()) return false;
    input.placeholder = DEFAULT;
    while (paused()) await sleep(300);
    return true;
  }

  async function loop() {
    await sleep(1500);
    while (true) {
      await waitWhilePaused();
      const text = PREFIX + pick();
      let interrupted = false;

      for (let i = PREFIX.length; i <= text.length; i++) {
        if (paused()) { interrupted = true; break; }
        input.placeholder = text.slice(0, i) + '|';
        await sleep(70 + Math.random() * 80);
      }
      if (interrupted) continue;

      input.placeholder = text;
      await sleep(2200);

      for (let i = text.length; i >= PREFIX.length; i--) {
        if (paused()) { interrupted = true; break; }
        input.placeholder = text.slice(0, i) + '|';
        await sleep(30);
      }
      if (interrupted) continue;

      await sleep(500);
    }
  }

  loop();
})();
