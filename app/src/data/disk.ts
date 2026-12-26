// Where everything is kept: a small database on the phone. The web and desktop version is in disk.web.ts.
import Storage from 'expo-sqlite/kv-store'

export const read = (key: string): Promise<string | null> => Storage.getItem(key)
export const write = (key: string, value: string): Promise<void> => Storage.setItem(key, value)
export const remove = (key: string): Promise<void> => Storage.removeItem(key)
export const keys = async (): Promise<string[]> => [...(await Storage.getAllKeys())]
