import { app } from '../core/firebase-init.js';
import '../core/auth.js';
import Watchlist from '../core/watchlist.js';
import {
  getFirestore, collection, query, where, limit, getDocs,
} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

const db = app ? getFirestore(app) : null;

const $ = x => document.getElementById(x);
const grid = $('grid'), sub = $('profile-sub');
const msg = $('profile-msg'), msgText = $('profile-msg-text');
const msgLink = $('profile-msg-link'), loginBtn = $('profile-login');
const tabs = document.querySelectorAll('[data-tab]');

let tab = location.hash === '#watchlist' ? 'watchlist' : 'ratings';

loginBtn.addEventListener('click', () => Auth.open('login'));

function showMessage(text, { login = false, link = true } = {}) {
  grid.replaceChildren();
  msgText.textContent = text;
  loginBtn.hidden = !login;
  msgLink.hidden = !link;
  msg.hidden = false;
}
function hideMessage() { msg.hidden = true; }

const ms = r => (r.updatedAt && r.updatedAt.toMillis ? r.updatedAt.toMillis() : 0);

function baseCard(type, id) {
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = `
    <a class="card__poster" href="film.html?type=${type}&id=${id}">
      <span class="card__placeholder"></span>
    </a>
    <div class="card__body">
      <h2 class="card__title"></h2>
      <p class="card__year"></p>
    </div>`;
  return card;
}

function setPoster(card, src, title) {
  const img = document.createElement('img');
  img.loading = 'lazy';
  img.src = src;
  img.alt = 'Постер: ' + (title || '');
  card.querySelector('.card__placeholder').replaceWith(img);
}

function ratingCard(r) {
  const card = baseCard(r.mediaType, r.mediaId);
  const score = document.createElement('span');
  score.className = 'card__score';
  score.textContent = r.rating;
  score.insertAdjacentHTML('beforeend', '<small>/10</small>');
  card.querySelector('.card__poster').append(score);
  card.querySelector('.card__title').textContent = r.title || '';
  return card;
}

function watchCard(r) {
  const card = baseCard(r.mediaType, r.mediaId);
  card.querySelector('.card__poster').insertAdjacentHTML('beforeend', `
    <span class="card__actions">
      <button class="icon-btn icon-btn--glass card__save is-on" type="button" aria-pressed="true"
        aria-label="Убрать из «Посмотреть позже»" title="Убрать из «Посмотреть позже»"><svg class="icon"><use href="#i-bookmark"/></svg></button>
    </span>`);
  card.querySelector('.card__title').textContent = r.title || '';
  card.querySelector('.card__year').textContent = r.year || '';
  if (r.poster) setPoster(card, r.poster, r.title);
  card.querySelector('.card__save').addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    Watchlist.toggle({ type: r.mediaType, id: r.mediaId });
  });
  return card;
}

async function fillFromTmdb(r, card) {
  try {
    const d = await tmdb(`/${r.mediaType}/${r.mediaId}`);
    const title = d.title || d.name;
    if (title) card.querySelector('.card__title').textContent = title;
    card.querySelector('.card__year').textContent =
      (d.release_date || d.first_air_date || '').slice(0, 4);
    if (d.poster_path) setPoster(card, IMG + 'w500' + d.poster_path, title);
  } catch (e) {
    console.error(e);
  }
}

let run = 0;

async function loadRatings(u) {
  const mine = ++run;
  hideMessage();
  sub.textContent = 'Загрузка…';
  let rows;
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), where('uid', '==', u.uid), limit(200)));
    rows = snap.docs.map(d => d.data()).filter(r => r.rating > 0).sort((a, b) => ms(b) - ms(a));
  } catch (e) {
    console.error(e);
    if (mine !== run) return;
    sub.textContent = '';
    return showMessage('Не удалось загрузить оценки: ' + (e.code || e.message));
  }
  if (mine !== run) return;

  if (!rows.length) {
    sub.textContent = '';
    return showMessage('Вы ещё не оценили ни одного фильма');
  }

  sub.textContent = 'Оценено: ' + rows.length;
  const cards = rows.map(r => { const c = ratingCard(r); grid.append(c); return c; });

  for (let i = 0; i < rows.length; i += 8) {
    await Promise.all(rows.slice(i, i + 8).map((r, k) => fillFromTmdb(r, cards[i + k])));
    if (mine !== run) return;
  }
}

function renderWatchlist() {
  ++run;
  const st = Watchlist.status();
  if (!st.loaded) { hideMessage(); sub.textContent = 'Загрузка…'; return; }
  if (st.error) { sub.textContent = ''; return showMessage('Не удалось загрузить закладки: ' + st.error); }

  const rows = Watchlist.list();
  if (!rows.length) {
    sub.textContent = '';
    return showMessage('Здесь появятся фильмы, которые вы отметили закладкой');
  }
  hideMessage();
  sub.textContent = 'В списке: ' + rows.length;
  grid.replaceChildren(...rows.map(watchCard));
}

function render() {
  grid.replaceChildren();
  sub.textContent = '';
  const u = Auth.user();

  if (!u) {
    ++run;
    return showMessage(tab === 'watchlist'
      ? 'Войдите, чтобы увидеть список «Посмотреть позже»'
      : 'Войдите, чтобы увидеть фильмы, которые вы оценили', { login: true, link: false });
  }
  if (!db) { ++run; return showMessage('Firebase не настроен: добавьте FIREBASE_CONFIG в js/config.js'); }

  if (tab === 'watchlist') renderWatchlist();
  else loadRatings(u);
}

function selectTab(name) {
  tab = name;
  tabs.forEach(t => {
    const on = t.dataset.tab === name;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', on);
  });
  history.replaceState(null, '', name === 'watchlist' ? '#watchlist' : location.pathname + location.search);
}

tabs.forEach(t => t.addEventListener('click', () => {
  if (t.dataset.tab === tab) return;
  selectTab(t.dataset.tab);
  render();
}));

selectTab(tab);

let lastUid;
Auth.onChange(u => {
  const id = u ? u.uid : null;
  if (id === lastUid) return;
  lastUid = id;
  render();
});

Watchlist.onChange(() => { if (tab === 'watchlist' && Auth.user()) renderWatchlist(); });
