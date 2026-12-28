import { read, storage, durableWrite } from "./saves";

// The original frame and the camera stream never enter this module.
export function validCrop(value: unknown): string | undefined {
  if (
    typeof value === "string" &&
    value.length < 600000 &&
    /^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(value)
  )
    return value;
}

const table = "choice";
const key = "current";
function transact(choice?: { value: string | null }) {
  return new Promise<string | undefined>((resolve, reject) => {
    const open = indexedDB.open("showcase-portrait", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(table);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      db.onversionchange = () => db.close();
      let value: string | undefined;
      try {
        const tx = durableWrite(db, table);
        const store = tx.objectStore(table);
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
        tx.oncomplete = () => {
          db.close();
          // WebView can delay flushing localStorage after removeItem. Always prefer
          // the committed value, even null, when reopening after a process kill.
          try {
            storage()?.removeItem("showcase.face");
          } catch {}
          resolve(value);
        };
        if (choice) {
          value = choice.value ?? undefined;
          store.put(choice.value, key);
          return;
        }
        const current = store.get(key);
        current.onsuccess = () => {
          const row: unknown = current.result;
          value = validCrop(row === undefined ? read<unknown>("face", null) : row);
          // Only a missing row can import a 1.1.0 crop. A cleared choice stays null.
          if (row !== (value ?? null)) store.put(value ?? null, key);
        };
      } catch (e) {
        db.close();
        reject(e);
      }
    };
  });
}

export const readSavedFace = () => transact();
export async function writeSavedFace(src?: string) {
  if (src !== undefined && !validCrop(src)) throw new Error("Invalid crop");
  await transact({ value: src ?? null });
}
