// Entries live only in this phone's IndexedDB. Nothing here talks to a network.
let opening;
function open() {
  opening ||= new Promise((resolve, reject) => {
    const r = indexedDB.open('daily-gratitude', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('entries', { keyPath: 'date' });
    r.onsuccess = () => {
      r.result.onclose = () => { opening = null; };
      resolve(r.result);
    };
    r.onerror = () => { opening = null; reject(r.error); };
  });
  return opening;
}

export async function allEntries() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = db.transaction('entries').objectStore('entries').getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

// Resolves only once the data is committed.
export async function putEntries(entries) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('entries', 'readwrite');
    for (const e of entries) tx.objectStore('entries').put(e);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
