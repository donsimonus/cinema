import { app } from './firebase-init.js';
import './auth.js';
import {
  getFirestore, doc, setDoc, deleteDoc,
  collection, query, where, limit, getDocs, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

const db = app ? getFirestore(app) : null;

const listeners = [];
const pending = new Set();
let items = new Map();
let uid = null;
let loaded = false;
let error = null;

const keyOf = (type, id) => `${type}_${id}`;
const emit = () => listeners.forEach(f => f());

function errText(e) {
  switch (e.code) {
    case 'permission-denied': return 'Нет доступа к закладкам. Проверьте правила Firestore';
    case 'unavailable':       return 'Нет связи с сервером';
    case 'not-found':         return 'База Firestore не создана в проекте Firebase';
  }
  return e.message || 'Не удалось сохранить закладку';
}

let toastEl = null, toastTimer = 0;
function toast(text, isError) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    document.body.append(toastEl);
  }
  toastEl.textContent = text;
  toastEl.classList.toggle('is-error', !!isError);
  toastEl.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), 2600);
}

Auth.onChange(async u => {
  const next = u ? u.uid : null;
  if (next === uid) return;
  uid = next;
  items = new Map();
  loaded = !u || !db;
  error = null;
  emit();
  if (loaded) return;

  try {
    const snap = await getDocs(query(collection(db, 'watchlist'), where('uid', '==', next), limit(500)));
    if (uid !== next) return;
    snap.docs.forEach(d => { const r = d.data(); items.set(r.mediaKey, r); });
  } catch (e) {
    if (uid !== next) return;
    console.error(e);
    error = e;
  }
  loaded = true;
  emit();
});

const has = (type, id) => items.has(keyOf(type, id));

async function toggle(m) {
  const u = Auth.user();
  if (!u) { Auth.open('login'); return null; }
  if (!db) { toast('Firebase не настроен', true); return null; }

  const mediaKey = keyOf(m.type, m.id);
  if (pending.has(mediaKey)) return has(m.type, m.id);
  pending.add(mediaKey);

  const ref = doc(db, 'watchlist', `${u.uid}_${mediaKey}`);
  const was = items.get(mediaKey);
  try {
    if (was) {
      items.delete(mediaKey); emit();
      await deleteDoc(ref);
      toast('Убрано из «Посмотреть позже»');
    } else {
      const data = {
        uid: u.uid,
        mediaKey,
        mediaType: m.type,
        mediaId: Number(m.id),
        title: (m.title || '').slice(0, 300),
        year: (m.year || '').slice(0, 4),
        poster: m.poster || null,
        addedAt: serverTimestamp(),
      };
      items.set(mediaKey, { ...data, addedAt: { toMillis: () => Date.now() } }); emit();
      await setDoc(ref, data);
      toast('Добавлено в «Посмотреть позже»');
    }
  } catch (e) {
    console.error(e);
    if (was) items.set(mediaKey, was); else items.delete(mediaKey);
    emit();
    toast(errText(e), true);
  } finally {
    pending.delete(mediaKey);
  }
  return has(m.type, m.id);
}

const ms = r => (r.addedAt && r.addedAt.toMillis ? r.addedAt.toMillis() : 0);

window.Watchlist = {
  has,
  toggle,
  list: () => [...items.values()].sort((a, b) => ms(b) - ms(a)),
  status: () => ({ uid, loaded, error: error && errText(error) }),
  onChange: f => { listeners.push(f); f(); },
};

export default window.Watchlist;
