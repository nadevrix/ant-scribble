// Saving, opening and sharing files on the phone. The browser version is in files.web.ts.
import * as DocumentPicker from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import type { ComponentRef, RefObject } from 'react'
import type { View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

/** Opens the share menu of the phone, so the copy can go to Drive, to a chat or wherever. */
export async function saveFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  await file.write(text)
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json' })
}

export async function openFile(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'],
  })
  return picked.canceled ? null : new File(picked.assets[0].uri).text()
}

export async function sharePicture(
  card: RefObject<ComponentRef<typeof View> | null>,
  _text: string,
): Promise<'shared' | 'copied'> {
  const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' })
  await Sharing.shareAsync(uri.startsWith('file:') ? uri : `file://${uri}`, { mimeType: 'image/png' })
  return 'shared'
}
