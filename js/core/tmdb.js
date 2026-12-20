const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';

async function tmdb(path, params = {}) {
  const url = new URL(TMDB_BASE + path);
  url.searchParams.set('api_key', TMDB_KEY);
  url.searchParams.set('language', 'ru-RU');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error('TMDB вернул ошибку ' + res.status);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('TMDB не отвечает (проверьте сеть или VPN)');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function normalize(item, defaultType) {
  const type = item.media_type || defaultType;
  return {
    id: item.id,
    type,
    title: item.title || item.name,
    year: (item.release_date || item.first_air_date || '').slice(0, 4),
    poster: item.poster_path ? IMG + 'w500' + item.poster_path : null,
  };
}
