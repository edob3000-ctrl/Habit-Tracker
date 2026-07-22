/* Habit Tracker – Client-Anbindung an Google Apps Script + PWA-Registrierung
 *
 * Einbinden in index.html NACH dem App-Skript:
 *   <script src="pwa/app-sync.js"></script>
 *
 * Tageseintrag:  { date: "2026-07-22", values: { cig: 0, water: 5, training: 1, sleep: 7.5 } }
 */

// ── 1. Backend-Anbindung ─────────────────────────────────────────────────────
const API_URL = 'https://script.google.com/macros/s/AKfycbxCoPCpLjttgzT8LslHHqm4SGD81fldpFeDtVjdYPUdjLydeBDUeNosEWBEBI-ACcCYQw/exec';
const API_TOKEN = 'habit123'; // muss mit SECRET in Code.gs übereinstimmen

// ── 2. Service Worker registrieren (Offline + Installierbarkeit) ─────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./pwa/service-worker.js').catch(console.warn);
  });
}

// ── 3. API ────────────────────────────────────────────────────────────────────
const HabitAPI = {
  _get(params) {
    const q = new URLSearchParams(Object.assign({ token: API_TOKEN }, params));
    return fetch(`${API_URL}?${q.toString()}`).then((r) => r.json());
  },
  _post(payload) {
    // text/plain vermeidet einen CORS-Preflight bei Apps Script
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ token: API_TOKEN }, payload))
    }).then((r) => r.json());
  },
  save(day) { return this._post({ action: 'save', day }); },
  load(from, to) { const p = { action: 'load' }; if (from) p.from = from; if (to) p.to = to; return this._get(p); },
  saveDefs(defs) { return this._post({ action: 'saveDefs', defs }); },
  loadDefs() { return this._get({ action: 'loadDefs' }); }
};

// ── 4. Offline-Warteschlange: lokal ist die Wahrheit, Cloud ist Backup ─────────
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
