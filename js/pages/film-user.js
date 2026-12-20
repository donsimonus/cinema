import { app } from '../core/firebase-init.js';
import '../core/auth.js';
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc,
  collection, query, where, limit, getDocs, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

const db = app ? getFirestore(app) : null;

const params   = new URLSearchParams(location.search);
const type     = params.get('type') === 'tv' ? 'tv' : 'movie';
const id       = params.get('id');
const mediaKey = `${type}_${id}`;

const $ = x => document.getElementById(x);
const scale = $('rate'), valueEl = $('rate-value'), rateHint = $('rate-hint');
const field = $('review-text'), sendBtn = $('review-send'), delBtn = $('review-delete');
const hint = $('review-hint'), list = $('reviews-list'), titleEl = $('film-title');

const state = { uid: null, rating: 0, text: '', exists: false };

function say(el, msg, isError) {
  el.textContent = msg || '';
  el.classList.toggle('is-error', !!(msg && isError));
}
function errText(e) {
  switch (e.code) {
    case 'permission-denied': return 'Нет доступа. Проверьте правила Firestore и что вы вошли в аккаунт';
    case 'unavailable':       return 'Нет связи с сервером';
    case 'not-found':         return 'База Firestore не создана в проекте Firebase';
  }
  return e.message || 'Ошибка сохранения';
}

for (let i = 1; i <= 10; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'rate__btn';
  b.dataset.v = i;
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-label', 'Оценка ' + i);
  b.innerHTML = '<img src="img/CINEMA-2x.png" alt=""><span class="rate__num">' + i + '</span>';
  scale.appendChild(b);
}
const btns = [...scale.children];

function paint(cls, n) { btns.forEach(b => b.classList.toggle(cls, +b.dataset.v <= n)); }
function showRating(n) {
  valueEl.textContent = n;
  paint('is-on', n);
  btns.forEach(x => x.setAttribute('aria-checked', +x.dataset.v === n));
}

scale.addEventListener('mouseover', e => {
  const b = e.target.closest('.rate__btn');
  if (b) paint('is-hover', +b.dataset.v);
});
scale.addEventListener('mouseleave', () => paint('is-hover', 0));

scale.addEventListener('click', async e => {
  const b = e.target.closest('.rate__btn');
  if (!b) return;
  if (!Auth.user()) return Auth.open('login');

  const next = +b.dataset.v === state.rating ? 0 : +b.dataset.v;
  const prev = state.rating;
  showRating(next);
  try {
    await persist({ rating: next });
    say(rateHint, next ? 'Оценка сохранена' : 'Оценка снята');
  } catch (err) {
    showRating(prev);
    say(rateHint, errText(err), true);
  }
});

async function persist({ rating = state.rating, text = state.text }) {
  const u = Auth.user();
  if (!u) throw new Error('Войдите в аккаунт');
  if (!db) throw new Error('Firebase не настроен');

  const ref = doc(db, 'reviews', `${u.uid}_${mediaKey}`);
  if (!rating && !text) {
    if (state.exists) await deleteDoc(ref);
    state.exists = false;
  } else {
    await setDoc(ref, {
      uid: u.uid,
      authorName: (u.name || (u.email || '').split('@')[0] || 'Аноним').slice(0, 60),
      mediaKey,
      mediaType: type,
      mediaId: Number(id),
      title: (titleEl.textContent || '').slice(0, 300),
      rating,
      text,
      updatedAt: serverTimestamp(),
    });
    state.exists = true;
  }
  state.rating = rating;
  state.text = text;
}

function syncReviewButtons() {
  sendBtn.textContent = state.text ? 'Сохранить' : 'Отправить';
  delBtn.hidden = !state.text;
}

sendBtn.addEventListener('click', async () => {
  if (!Auth.user()) return Auth.open('login');
  const text = field.value.trim();
  if (!text) return say(hint, 'Напишите текст отзыва', true);

  sendBtn.disabled = true;
  try {
    await persist({ text });
    field.value = text;
    say(hint, 'Отзыв сохранён в вашем аккаунте');
    syncReviewButtons();
    await loadReviews();
  } catch (err) {
    say(hint, errText(err), true);
  }
  sendBtn.disabled = false;
});

delBtn.addEventListener('click', async () => {
  delBtn.disabled = true;
  try {
    await persist({ text: '' });
    field.value = '';
    say(hint, 'Отзыв удалён');
    syncReviewButtons();
    await loadReviews();
  } catch (err) {
    say(hint, errText(err), true);
  }
  delBtn.disabled = false;
});

let reviews = [];

const ms = r => (r.updatedAt && r.updatedAt.toMillis ? r.updatedAt.toMillis() : Date.now());

async function loadReviews() {
  if (!db || !id) return;
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), where('mediaKey', '==', mediaKey), limit(50)));
    reviews = snap.docs.map(d => d.data()).filter(r => r.text).sort((a, b) => ms(b) - ms(a));
    renderReviews();
  } catch (err) {
    list.textContent = 'Не удалось загрузить отзывы: ' + errText(err);
  }
}

function renderReviews() {
  list.replaceChildren();
  if (!reviews.length) {
    const p = document.createElement('p');
    p.className = 'review__empty';
    p.textContent = 'Пока нет отзывов. Будьте первым!';
    list.append(p);
    return;
  }
  for (const r of reviews) {
    const item = document.createElement('div');
    item.className = 'review__item' + (r.uid === state.uid ? ' review__item--own' : '');

    const head = document.createElement('div');
    head.className = 'review__head';
    const author = document.createElement('span');
    author.className = 'review__author';
    author.textContent = r.authorName + (r.uid === state.uid ? ' (вы)' : '');
    head.append(author);
    if (r.rating) {
      const score = document.createElement('span');
      score.className = 'review__score';
      score.textContent = r.rating + '/10';
      head.append(score);
    }
    const date = document.createElement('span');
    date.className = 'review__date';
    date.textContent = new Date(ms(r)).toLocaleDateString('ru-RU');
    head.append(date);

    const body = document.createElement('p');
    body.className = 'review__text';
    body.textContent = r.text;

    item.append(head, body);
    list.append(item);
  }
}

let started = false;

async function onUser(u) {
  const uid = u ? u.uid : null;
  if (started && uid === state.uid) return;
  started = true;

  Object.assign(state, { uid, rating: 0, text: '', exists: false });
  showRating(0);
  field.value = '';
  syncReviewButtons();
  renderReviews();

  if (!u) {
    say(rateHint, 'Войдите, чтобы оценить фильм');
    say(hint, 'Войдите, чтобы оставить отзыв');
    return;
  }
  say(rateHint, '');
  say(hint, db ? 'Отзыв сохранится в вашем аккаунте' : 'Firebase не настроен', !db);
  if (!db || !id) return;

  try {
    const snap = await getDoc(doc(db, 'reviews', `${uid}_${mediaKey}`));
    if (state.uid !== uid) return;
    if (snap.exists()) {
      const d = snap.data();
      state.exists = true;
      state.rating = d.rating || 0;
      state.text = d.text || '';
      showRating(state.rating);
      field.value = state.text;
      syncReviewButtons();
      renderReviews();
    }
  } catch (err) {
    say(hint, errText(err), true);
  }
}

if (id) {
  loadReviews();
  Auth.onChange(onUser);
} else {
  say(rateHint, '');
}
