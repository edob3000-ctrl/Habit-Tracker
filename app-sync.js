/* Habit Tracker – Client-Anbindung an Firebase Realtime Database + PWA-Registrierung
 *
 * Einbinden in index.html VOR support.js:
 *   <script src="app-sync.js"></script>
 *
 * SETUP (einmalig):
 *  1. https://console.firebase.google.com öffnen → "Projekt hinzufügen" (kostenlos).
 *  2. Im Projekt: Build → Realtime Database → "Datenbank erstellen" → Startmodus "Testmodus" (offen, ok für privates Projekt).
 *  3. Projekt-Einstellungen (Zahnrad) → "Meine Apps" → Web-App (</>) hinzufügen → Konfig-Objekt kopieren.
 *  4. Das kopierte Objekt unten bei FIREBASE_CONFIG einsetzen.
 *
 * Tageseintrag:  { date: "2026-07-22", values: { cig: 0, water: 5, training: 1, sleep: 7.5 } }
 */

// ── 1. Firebase-Konfiguration (aus der Firebase-Konsole hier einfügen) ───────
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBzLkt-W3cRKgFXOss78ehUz690HVU9-u4",
  authDomain: "habit-tracker-a79ca.firebaseapp.com",
  databaseURL: "https://habit-tracker-a79ca-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "habit-tracker-a79ca"
};

// ── 2. Service Worker registrieren (Offline + Installierbarkeit) ─────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(console.warn);
  });
}

// ── 3. Firebase SDK laden (compat-Build, kein Bundler nötig) ────────────────
const _fbReady = new Promise((resolve) => {
  const s1 = document.createElement('script');
  s1.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js';
  s1.onload = () => {
    const s2 = document.createElement('script');
    s2.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js';
    s2.onload = () => {
      firebase.initializeApp(FIREBASE_CONFIG);
      resolve(firebase.database());
    };
    document.head.appendChild(s2);
  };
  document.head.appendChild(s1);
});

// ── 4. API (gleiche Schnittstelle wie vorher, jetzt gegen Firebase) ─────────
const HabitAPI = {
  async save(day) {
    const db = await _fbReady;
    await db.ref('log/' + day.date).update(day.values);
    return { ok: true };
  },
  async load(from, to) {
    const db = await _fbReady;
    const snap = await db.ref('log').get();
    const all = snap.val() || {};
    const days = Object.keys(all)
      .filter((d) => (!from || d >= from) && (!to || d <= to))
      .map((d) => ({ date: d, values: all[d] }));
    return { ok: true, days };
  },
  async saveDefs(defs) {
    const db = await _fbReady;
    await db.ref('config/defs').set(defs);
    return { ok: true };
  },
  async loadDefs() {
    const db = await _fbReady;
    const snap = await db.ref('config/defs').get();
    return { ok: true, defs: snap.val() || [] };
  }
};

// ── 5. Offline-Warteschlange: lokal ist die Wahrheit, Cloud ist Backup ─────────
const SyncQueue = {
  KEY: 'habit_sync_queue',
  _get() { try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch { return []; } },
  _set(q) { localStorage.setItem(this.KEY, JSON.stringify(q)); },
  enqueue(day) { const q = this._get().filter((d) => d.date !== day.date); q.push(day); this._set(q); this.flush(); },
  async flush() {
    if (!navigator.onLine) return;
    const q = this._get();
    for (const day of q) {
      try {
        const res = await HabitAPI.save(day);
        if (res && res.ok) this._set(this._get().filter((d) => d.date !== day.date));
        else break;
      } catch { break; }
    }
  }
};
window.addEventListener('online', () => SyncQueue.flush());

window.HabitAPI = HabitAPI;
window.SyncQueue = SyncQueue;
