import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';

const cfg = typeof FIREBASE_CONFIG !== 'undefined' ? FIREBASE_CONFIG
          : typeof firebaseConfig  !== 'undefined' ? firebaseConfig
          : null;

export const app  = cfg && cfg.apiKey ? initializeApp(cfg) : null;
export const auth = app ? getAuth(app) : null;
