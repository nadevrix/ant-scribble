import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Platform, View } from 'react-native'
import { addPage, resume } from '../data/boss'
import { photosFromFiles, takePhotos } from '../data/photos'
import { get, say } from '../data/store'
import { Ant } from '../ui/Ant'
import { Field, PencilButton, Say } from '../ui/basics'
import { Header, Screen, Scroll } from '../ui/screen'
import { useWide } from '../ui/theme'
import { useWords } from '../words'

export default function Add() {
  const t = useWords()
  const wide = useWide()
  const [wish, setWish] = useState('')
  const [text, setText] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const finish = (count: number) => {
    // Adding a page is a good moment to try the connection again. A pause for today's limit stays: trying would not help.
    if (get().pause === 'offline') resume()
    say(count === 1 ? t('antsHaveIt') : t('antsHaveThem', { n: count }))
    router.dismissTo('/')
  }
  const photos = async (from: 'camera' | 'library') => {
    setBusy(true)
    try {
      const taken = await takePhotos(from)
      if (taken === null) say(t('noCamera'))
      else if (taken.length) {
        for (const photo of taken) await addPage({ photo, wish: wish.trim() })
        finish(taken.length)
      }
    } catch (error) {
      console.warn('photos', error)
      say(t('failed'))
    }
    setBusy(false)
  }
  // On a computer nobody takes a photo: the picture is already there, so it can be dropped or pasted.
  const wishNow = useRef(wish)
  wishNow.current = wish
  useEffect(() => {
    if (Platform.OS !== 'web') return
    const take = async (files: File[]) => {
      const pictures = files.filter((file) => file.type.startsWith('image/')).slice(0, 12)
      if (!pictures.length) return
      setBusy(true)
      try {
        const taken = await photosFromFiles(pictures)
        for (const photo of taken) await addPage({ photo, wish: wishNow.current.trim() })
        if (taken.length) finish(taken.length)
      } catch (error) {
        console.warn('dropped', error)
        say(t('failed'))
      }
      setBusy(false)
    }
    const paste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])]
      if (!files.some((file) => file.type.startsWith('image/'))) return
      event.preventDefault()
      take(files)
    }
    const over = (event: DragEvent) => event.preventDefault()
    const drop = (event: DragEvent) => {
      event.preventDefault()
      take([...(event.dataTransfer?.files ?? [])])
    }
    document.addEventListener('paste', paste)
    document.addEventListener('dragover', over)
    document.addEventListener('drop', drop)
    return () => {
      document.removeEventListener('paste', paste)
      document.removeEventListener('dragover', over)
      document.removeEventListener('drop', drop)
    }
  }, [])
  const camera = (
    <PencilButton
      key="c"
      quiet={wide}
      icon="camera"
      label={t('takePhoto')}
      disabled={busy}
      onPress={() => photos('camera')}
    />
  )
  const gallery = (
    <PencilButton
      key="g"
      quiet={!wide}
      icon="gallery"
      label={t('fromGallery')}
      disabled={busy}
      onPress={() => photos('library')}
    />
  )
  return (
    <Screen bottom>
      <Header title={t('addPage')} back />
      <Scroll>
        {text === null ? (
          <>
            <View style={{ alignItems: 'center' }}>
              <Ant film={busy ? 'organizer-walk' : 'organizer-carry'} size={180} />
            </View>
            {wide ? [gallery, camera] : [camera, gallery]}
            <PencilButton
              quiet
              icon="paper"
              label={t('writeIt')}
              disabled={busy}
              onPress={() => setText('')}
            />
            {wide && Platform.OS === 'web' && (
              <Say voice="small" style={{ textAlign: 'center' }}>
                {t('dropHint')}
              </Say>
            )}
          </>
        ) : (
          <>
            <Field
              value={text}
              onChangeText={setText}
              placeholder={t('pasteHere')}
              maxLength={20_000}
              multiline
              autoFocus
            />
            <PencilButton
              label={t('giveToAnts')}
              disabled={text.trim().length < 3}
              onPress={async () => {
                await addPage({ text: text.trim(), wish: wish.trim() })
                finish(1)
              }}
            />
          </>
        )}
        <Field
          label={t('whereGoes')}
          placeholder={t('whereExample')}
          value={wish}
          onChangeText={setWish}
          maxLength={300}
        />
        <Say voice="small">{t('privacyLine')}</Say>
      </Scroll>
    </Screen>
  )
}
