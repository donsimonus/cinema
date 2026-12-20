(async () => {
  const p    = new URLSearchParams(location.search);
  const type = p.get('type') === 'tv' ? 'tv' : 'movie';
  const id   = p.get('id');

  const titleEl = document.getElementById('film-title');
  const metaEl  = document.getElementById('film-meta');
  const descEl  = document.getElementById('film-desc');
  const img     = document.getElementById('film-poster');

  if (!id) {
    titleEl.textContent = 'Фильм не выбран';
    descEl.textContent  = 'Вернитесь в библиотеку и выберите фильм из списка.';
    return;
  }

  try {
    const d = await tmdb(`/${type}/${id}`);

    const title  = d.title || d.name;
    const year   = (d.release_date || d.first_air_date || '').slice(0, 4);
    const genres = (d.genres || []).map(g => g.name).join(', ');
    const length = type === 'movie'
      ? (d.runtime ? d.runtime + ' мин' : '')
      : (d.number_of_seasons ? d.number_of_seasons + ' сез.' : '');

    let overview = d.overview;
    if (!overview) {
      const en = await tmdb(`/${type}/${id}`, { language: 'en-US' });
      overview = en.overview;
    }

    document.title = title + ' — Absolute cinema';
    titleEl.textContent = title;
    metaEl.textContent  = [year, genres, length].filter(Boolean).join(' · ');
    descEl.textContent  = overview || 'Описание отсутствует.';

    if (d.poster_path) {
      img.src = IMG + 'w780' + d.poster_path;
      img.alt = 'Постер: ' + title;
    }
  } catch (e) {
    console.error(e);
    titleEl.textContent = 'Не удалось загрузить данные';
    descEl.textContent  = 'Проверьте подключение и попробуйте обновить страницу.';
  }
})();
