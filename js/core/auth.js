import { auth } from './firebase-init.js';
import {
  onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, updateProfile, signOut,
  GoogleAuthProvider, signInWithPopup,
} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';

const listeners = [];
let ready = !auth;

const pick = u => (u ? { uid: u.uid, email: u.email, name: u.displayName || '' } : null);
const user = () => (auth ? pick(auth.currentUser) : null);
const notify = () => listeners.forEach(f => f(user()));

if (auth) onAuthStateChanged(auth, () => { ready = true; notify(); });

function needAuth() {
  if (!auth) throw new Error('Firebase не настроен: добавьте FIREBASE_CONFIG (или firebaseConfig) в js/config.js');
}

const ERRORS = {
  'auth/invalid-credential':     'Неверная почта или пароль',
  'auth/wrong-password':         'Неверная почта или пароль',
  'auth/user-not-found':         'Неверная почта или пароль',
  'auth/invalid-email':          'Некорректная почта',
  'auth/email-already-in-use':   'Эта почта уже зарегистрирована',
  'auth/weak-password':          'Слишком простой пароль',
  'auth/too-many-requests':      'Слишком много попыток. Попробуйте позже',
  'auth/network-request-failed': 'Нет связи с сервером. Проверьте интернет',
  'auth/operation-not-allowed':  'Этот способ входа не включён в консоли Firebase',
  'auth/popup-blocked':          'Браузер заблокировал всплывающее окно',
  'auth/unauthorized-domain':    'Этот адрес не разрешён в Firebase (Authentication → Settings → Authorized domains)',
  'auth/user-disabled':          'Аккаунт отключён',
};
function nice(e) {
  e.message = ERRORS[e.code] || e.message || 'Ошибка авторизации';
  return e;
}

async function login(email, password) {
  needAuth();
  try { await signInWithEmailAndPassword(auth, email, password); }
  catch (e) { throw nice(e); }
}

async function register(name, email, password) {
  needAuth();
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name) {
      await updateProfile(cred.user, { displayName: name });
      notify();
    }
  } catch (e) { throw nice(e); }
}

async function loginGoogle() {
  needAuth();
  try { await signInWithPopup(auth, new GoogleAuthProvider()); return true; }
  catch (e) {

    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return false;
    throw nice(e);
  }
}

async function logout() {
  if (auth) await signOut(auth);
}

const ICON_X   = '<svg class="icon" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICON_EYE = '<svg class="icon" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICON_GOOGLE = '<svg class="icon icon--color" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

const dlg = document.createElement('dialog');
dlg.className = 'auth-dialog';
dlg.setAttribute('aria-labelledby', 'auth-title');
dlg.innerHTML = `
  <button class="icon-btn auth-close" type="button" data-close aria-label="Закрыть">${ICON_X}</button>
  <h2 class="auth-title" id="auth-title"></h2>

  <form class="auth-form" novalidate>
    <label class="auth-field" data-only="register">
      <span>Имя (необязательно)</span>
      <input name="name" autocomplete="nickname" maxlength="60">
    </label>
    <label class="auth-field">
      <span>Эл. почта</span>
      <input name="email" type="email" autocomplete="email" required>
    </label>
    <label class="auth-field">
      <span>Пароль</span>
      <div class="auth-pass">
        <input name="password" type="password" required>
        <button class="icon-btn auth-eye" type="button" aria-label="Показать пароль">${ICON_EYE}</button>
      </div>
    </label>
    <p class="auth-error" role="alert" hidden></p>
    <button class="auth-btn auth-btn--primary auth-submit" type="submit" disabled></button>
  </form>

  <div class="auth-or"><span>или</span></div>

  <button class="auth-btn auth-btn--social" type="button" data-google>${ICON_GOOGLE}<span class="auth-google-text"></span></button>

  <p class="auth-switch"><span class="auth-switch-text"></span> <button class="auth-link" type="button" data-switch></button></p>`;
document.body.appendChild(dlg);

const form     = dlg.querySelector('.auth-form');
const errEl    = dlg.querySelector('.auth-error');
const titleEl  = dlg.querySelector('.auth-title');
const submit   = dlg.querySelector('.auth-submit');
const googleTx = dlg.querySelector('.auth-google-text');
const switchTx = dlg.querySelector('.auth-switch-text');
const switchBt = dlg.querySelector('[data-switch]');
const eyeBtn   = dlg.querySelector('.auth-eye');
let mode = 'login';
let busy = false;

function updateSubmit() {
  const f = form.elements;
  submit.disabled = busy || !f.email.value.trim() || !f.password.value;
}

function setMode(m) {
  mode = m;
  const reg = m === 'register';
  titleEl.textContent  = reg ? 'Присоединяйтесь к Absolute cinema' : 'Вход в Absolute cinema';
  submit.textContent   = reg ? 'Создать аккаунт' : 'Войти';
  googleTx.textContent = reg ? 'Регистрация через Google' : 'Войти через Google';
  switchTx.textContent = reg ? 'Есть учётная запись?' : 'Нет аккаунта?';
  switchBt.textContent = reg ? 'Войти' : 'Зарегистрироваться';
  dlg.querySelectorAll('[data-only="register"]').forEach(el => { el.hidden = !reg; });
  form.elements.password.autocomplete = reg ? 'new-password' : 'current-password';
  form.elements.password.type = 'password';
  showError('');
  updateSubmit();
}
function showError(msg) { errEl.textContent = msg; errEl.hidden = !msg; }

function open(m = 'login') {
  form.reset(); setMode(m);
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
  form.elements.email.focus();
}
function close() { dlg.close ? dlg.close() : dlg.removeAttribute('open'); }

dlg.addEventListener('click', e => {
  if (e.target === dlg || e.target.closest('[data-close]')) close();
  if (e.target.closest('[data-switch]')) setMode(mode === 'login' ? 'register' : 'login');
});

form.addEventListener('input', updateSubmit);

eyeBtn.addEventListener('click', () => {
  const p = form.elements.password;
  const show = p.type === 'password';
  p.type = show ? 'text' : 'password';
  eyeBtn.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
});

async function run(action) {
  busy = true; updateSubmit(); showError('');
  try { if (await action() !== false) close(); }
  catch (err) { showError(err.message); }
  busy = false; updateSubmit();
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const name  = form.elements.name.value.trim();
  const email = form.elements.email.value.trim();
  const pass  = form.elements.password.value;

  if (!email || !pass) return showError('Введите почту и пароль');
  if (mode === 'register' && pass.length < 8) return showError('Пароль должен быть не короче 8 символов');

  run(() => (mode === 'register' ? register(name, email, pass) : login(email, pass)));
});

dlg.querySelector('[data-google]').addEventListener('click', () => run(loginGoogle));

const loginBtn = document.querySelector('.btn--login');
let wrap = null;
if (loginBtn) {
  wrap = document.createElement('div');
  wrap.className = 'auth';
  loginBtn.replaceWith(wrap);
  wrap.append(loginBtn);
  loginBtn.addEventListener('click', () => open('login'));
}

function renderHeader() {
  if (!wrap) return;
  wrap.querySelectorAll('.auth__name, .auth__logout').forEach(n => n.remove());
  const u = user();
  document.querySelector('.header__inner')?.classList.toggle('has-user', !!u);
  loginBtn.hidden = !!u || !ready;
  if (!u) return;

  const nameEl = document.createElement('a');
  nameEl.className = 'auth__name';
  nameEl.href = 'profile.html';
  nameEl.title = 'Мой аккаунт';
  nameEl.textContent = u.name || (u.email || '').split('@')[0];

  const out = document.createElement('button');
  out.type = 'button';
  out.className = 'btn btn--login auth__logout';
  out.innerHTML = '<svg class="icon"><use href="#i-login"/></svg><span>Выйти</span>';
  out.addEventListener('click', logout);

  wrap.prepend(nameEl);
  wrap.append(out);
}

listeners.push(renderHeader);
renderHeader();

window.Auth = {
  user,
  token: () => (auth && auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null)),
  open,
  logout,
  onChange: f => { listeners.push(f); if (ready) f(user()); },
};
