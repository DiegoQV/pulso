type Draft = { damage: string[]; tests: string[] };
export async function draft(value?: Draft): Promise<Draft | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("pulso", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("inspection");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("inspection", "readwrite"),
        table = tx.objectStore("inspection");
      let result: Draft | undefined;
      if (value) table.put({ value, expires: Date.now() + 86400000 }, "local");
      else {
        const get = table.get("local");
        get.onsuccess = () => {
          if (get.result?.expires > Date.now()) result = get.result.value;
          else table.delete("local");
        };
      }
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}
