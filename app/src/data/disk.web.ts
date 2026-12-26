// IndexedDB instead of localStorage: it has room for years of notes.
let opening: Promise<IDBDatabase> | undefined

function database(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('ant-scribble', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('docs')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const request = work(db.transaction('docs', mode).objectStore('docs'))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export const read = async (key: string) =>
  ((await run('readonly', (s) => s.get(key))) as string | undefined) ?? null
export const write = async (key: string, value: string) =>
  void (await run('readwrite', (s) => s.put(value, key)))
export const remove = async (key: string) => void (await run('readwrite', (s) => s.delete(key)))
export const keys = async () => (await run('readonly', (s) => s.getAllKeys())) as string[]
