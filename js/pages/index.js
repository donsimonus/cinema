import Watchlist from '../core/watchlist.js';

const grid    = document.querySelector('.grid');
const moreBtn = document.querySelector('.more .btn');
const chips   = document.querySelectorAll('.chip');
const input   = document.querySelector('.search__input');

let mode = 'all', page = 1, query = '';

const sources = {
  all:     p => tmdb('/trending/all/week', { page: p }),
  movie:   p => tmdb('/movie/popular', { page: p }),
  tv:      p => tmdb('/tv/popular', { page: p }),
  cartoon: p => tmdb('/discover/movie', { with_genres: 16, sort_by: 'popularity.desc', page: p }),
};
const defaultType = { all: 'movie', movie: 'movie', tv: 'tv', cartoon: 'movie' };

function makeCard(m) {
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = `
    <a class="card__poster" href="film.html?type=${m.type}&id=${m.id}">
      ${m.poster ? '<img loading="lazy">' : '<span class="card__placeholder"></span>'}
      <span class="card__actions">
        <button class="icon-btn icon-btn--glass card__save" type="button" aria-label="Посмотреть позже" title="Посмотреть позже"><svg class="icon"><use href="#i-bookmark"/></svg></button>
      </span>
    </a>
    <div class="card__body">
      <h2 class="card__title"></h2>
      <p class="card__year"></p>
    </div>`;
  card.querySelector('.card__title').textContent = m.title;
  card.querySelector('.card__year').textContent = m.year;
  const img = card.querySelector('img');
  if (img) { img.src = m.poster; img.alt = 'Постер: ' + m.title; }
  card.movie = m;
  syncSave(card);
  return card;
}

async function load(reset) {
  if (reset) { page = 1; grid.innerHTML = ''; }
  moreBtn.disabled = true;
  try {
    const data = query
      ? await tmdb('/search/multi', { query, page })
      : await sources[mode](page);

    data.results
      .filter(r => r.media_type !== 'person')
      .map(r => normalize(r, defaultType[mode]))
      .forEach(m => grid.append(makeCard(m)));

    moreBtn.hidden = page >= data.total_pages;
    page++;
  } catch (e) {
    console.error(e);
    grid.insertAdjacentText('beforeend', 'Не удалось загрузить данные: ' + e.message);
  }
  moreBtn.disabled = false;
}

function syncSave(card) {
  const on = Watchlist.has(card.movie.type, card.movie.id);
  const btn = card.querySelector('.card__save');
  btn.classList.toggle('is-on', on);
  btn.setAttribute('aria-pressed', on);
}

grid.addEventListener('click', e => {
  const btn = e.target.closest('.card__save');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  Watchlist.toggle(btn.closest('.card').movie);
});

Watchlist.onChange(() => grid.querySelectorAll('.card').forEach(syncSave));

const modes = ['all', 'movie', 'tv', 'cartoon'];
chips.forEach((chip, i) => chip.addEventListener('click', () => {
  chips.forEach(c => { c.classList.remove('is-active'); c.setAttribute('aria-selected', 'false'); });
  chip.classList.add('is-active'); chip.setAttribute('aria-selected', 'true');
  mode = modes[i]; query = ''; input.value = '';
  load(true);
}));

document.querySelector('.search').addEventListener('submit', e => {
  e.preventDefault();
  query = input.value.trim();
  load(true);
});

moreBtn.addEventListener('click', () => load(false));

query = (new URLSearchParams(location.search).get('q') || '').trim();
input.value = query;
load(true);
