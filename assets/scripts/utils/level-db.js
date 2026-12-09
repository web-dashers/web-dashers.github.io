window.LevelDB = {
  db: null,
  init: function () {
    return new Promise((resolve, reject) => {
      if (this.db) return resolve();
      const req = indexedDB.open("GDLevelDB", 1);
      req.onupgradeneeded = e => {
        e.target.result.createObjectStore("levels");
      };
      req.onsuccess = e => {
        this.db = e.target.result;
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  },
  _run: async function (mode, action) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction("levels", mode);
      const req = action(tx.objectStore("levels"));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
    });
  },
  save: function (id, data) {
    return this._run("readwrite", store => store.put(data, String(id).replace(/^online_/, "")));
  },
  load: function (id) {
    return this._run("readonly", store => store.get(String(id).replace(/^online_/, "")));
  },
  delete: function (id) {
    return this._run("readwrite", store => store.delete(String(id).replace(/^online_/, "")));
  },
  clear: function () {
    return this._run("readwrite", store => store.clear());
  }
};

(async () => {
  const key = "gd_saved_online_levels";
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    const withData = saved.filter(sl => sl && sl.levelString);
    if (!withData.length) return;
    for (const sl of withData) {
      await window.LevelDB.save(sl.id, {
        levelString: sl.levelString,
        officialSong: sl.officialSong || 0,
        customSongID: sl.customSongID || "",
        songOffset: sl.songOffset || 0
      });
    }
    const latest = JSON.parse(localStorage.getItem(key) || "[]");
    for (const sl of latest) delete sl.levelString;
    localStorage.setItem(key, JSON.stringify(latest));
  } catch (e) {
    console.warn("Saved level migration failed", e);
  }
})();
