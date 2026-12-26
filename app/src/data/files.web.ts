import * as Clipboard from 'expo-clipboard'
import * as DocumentPicker from 'expo-document-picker'

export async function saveFile(name: string, text: string): Promise<void> {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export async function openFile(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json' })
  return picked.canceled ? null : ((await picked.assets[0].file?.text()) ?? null)
}

/** Browsers share words, not pictures of the page. */
export async function sharePicture(_card: unknown, text: string): Promise<'shared' | 'copied'> {
  if (navigator.share) {
    await navigator.share({ text })
    return 'shared'
  }
  await Clipboard.setStringAsync(text)
  return 'copied'
}
