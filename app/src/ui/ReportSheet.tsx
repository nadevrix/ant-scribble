import { useState } from 'react'
import { call } from '../data/server'
import { say } from '../data/store'
import { useWords } from '../words'
import { Field, PencilButton, Say } from './basics'
import { Sheet } from './screen'

/** Something wrong or offensive in an answer goes to us, without knowing who sent it. */
export function ReportSheet({
  agent,
  answer,
  onClose,
}: {
  agent: string
  answer: string
  onClose: () => void
}) {
  const t = useWords()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    try {
      await call('report', { agent, reason, answer })
      say(t('reported'))
      onClose()
    } catch {
      say(t('failed'))
      setBusy(false)
    }
  }
  return (
    <Sheet open title={t('report')} onClose={onClose}>
      <Field label={t('reportWhy')} value={reason} onChangeText={setReason} multiline autoFocus />
      <Say voice="small">{t('reportNote')}</Say>
      <PencilButton label={t('sendReport')} onPress={send} disabled={busy || !reason.trim()} />
    </Sheet>
  )
}
