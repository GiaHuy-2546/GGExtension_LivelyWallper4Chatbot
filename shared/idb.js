/**
 * AuraFlow — IndexedDB Wrapper for Large Local Video / Image Wallpapers
 * Accessible directly from popup, studio, and wallpaper.html (same extension origin).
 */
(function (root) {
  const AWT = (root.AWT = root.AWT || {});

  const DB_NAME = 'AuraFlowMediaDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'media';

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    });
  }

  AWT.idb = {
    async saveMedia(id, blob, meta = {}) {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const record = {
          id,
          blob,
          name: meta.name || 'wallpaper',
          mimeType: blob.type || meta.mimeType || 'video/mp4',
          kind: meta.kind || ((blob.type || '').startsWith('image/') ? 'image' : 'video'),
          size: blob.size || 0,
          savedAt: Date.now()
        };
        store.put(record);
        tx.oncomplete = () => {
          db.close();
          resolve(record);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error('Failed to save media'));
        };
      });
    },

    async getMedia(id) {
      if (!id) return null;
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(id);
        req.onsuccess = () => {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = () => {
          db.close();
          reject(req.error || new Error('Failed to read media'));
        };
      });
    },

    async deleteMedia(id) {
      if (!id) return;
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    },

    async listMediaMeta() {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          db.close();
          const items = (req.result || []).map((r) => ({
            id: r.id,
            name: r.name,
            mimeType: r.mimeType,
            kind: r.kind,
            size: r.size,
            savedAt: r.savedAt
          }));
          resolve(items);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    },

    async cleanupUnusedMedia(usedIdsSet) {
      const items = await this.listMediaMeta();
      for (const item of items) {
        if (!usedIdsSet.has(item.id)) {
          await this.deleteMedia(item.id);
        }
      }
    },

    blobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    },

    async dataUrlToBlob(dataUrl) {
      const res = await fetch(dataUrl);
      return await res.blob();
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
