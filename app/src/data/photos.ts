// Photos from the camera, the gallery or a dropped file, made small before they are sent.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

/** Claude does not see more detail than this, and a smaller photo travels faster and costs less. */
const LONGEST = 1568

async function shrink(photo: { uri: string; width: number; height: number }): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri)
  if (Math.max(photo.width, photo.height) > LONGEST) {
    context.resize(photo.width >= photo.height ? { width: LONGEST } : { height: LONGEST })
  }
  const image = await context.renderAsync()
  const saved = await image.saveAsync({ base64: true, compress: 0.72, format: SaveFormat.JPEG })
  return saved.base64 ?? ''
}

/** In the browser and on a computer: pictures that were dropped on the window or pasted. */
export async function photosFromFiles(files: Blob[]): Promise<string[]> {
  const photos: string[] = []
  for (const file of files) {
    const uri = URL.createObjectURL(file)
    try {
      const size = await new Promise<{ width: number; height: number }>((ok, bad) => {
        const picture = document.createElement('img')
        picture.onload = () => ok({ width: picture.naturalWidth, height: picture.naturalHeight })
        picture.onerror = () => bad(new Error('not a picture'))
        picture.src = uri
      })
      photos.push(await shrink({ uri, ...size }))
    } finally {
      URL.revokeObjectURL(uri)
    }
  }
  return photos.filter(Boolean)
}

/** Photos ready to send. Null means the student did not allow the camera. */
export async function takePhotos(from: 'camera' | 'library'): Promise<string[] | null> {
  if (from === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync()
    if (!granted) return null
  }
  const result =
    from === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 1,
          allowsMultipleSelection: true,
          selectionLimit: 12,
        })
  if (result.canceled) return []
  const photos: string[] = []
  // One at a time: twelve full photos in memory at once is too much for a modest phone.
  for (const asset of result.assets) photos.push(await shrink(asset))
  return photos.filter(Boolean)
}
