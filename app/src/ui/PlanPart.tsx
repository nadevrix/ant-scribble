// The part of Settings about money: what is free, what a pass gives, and the box for a code.
import { useEffect, useState } from 'react'
import { Linking, View } from 'react-native'
import { dateOf } from '../core/dates.ts'
import { redeemCode, refreshPlan, STORE } from '../data/pass'
import { say, useStore } from '../data/store'
import { language, useWords } from '../words'
import { Field, InkLink, PencilButton, Say } from './basics'
import { Sketch } from './Sketch'
import { color } from './theme'

export function PlanPart() {
  const t = useWords()
  const plan = useStore((s) => s.plan)
  const [typing, setTyping] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    refreshPlan()
  }, [])
  if (!plan) return null
  const left = Math.max(0, plan.pages - plan.used)
  const until =
    plan.until &&
    dateOf(plan.until).toLocaleDateString(language(), { day: 'numeric', month: 'long', year: 'numeric' })
  const send = async () => {
    setBusy(true)
    const trouble = await redeemCode(code)
    setBusy(false)
    if (trouble) return say(t(trouble))
    setCode('')
    setTyping(false)
    say(t('passOn'))
  }
  return (
    <View style={{ gap: 12 }}>
      <Say voice="heading">{t('yourPlan')}</Say>
      <Sketch fill={plan.until ? color.pale : color.sheet} seed={31} inner={{ padding: 18, gap: 6 }}>
        <Say voice="strong">
          {plan.until ? t('planPass', { date: until, n: plan.pages }) : t('planFree', { n: plan.pages })}
        </Say>
        <Say>{left ? t('planLeft', { n: left }) : t('planNone')}</Say>
      </Sketch>
      <Say voice="small">{t('passWhy')}</Say>
      {STORE !== 'play' && (
        <>
          {!!plan.buy && <PencilButton label={t('getPass')} onPress={() => Linking.openURL(plan.buy)} />}
          {typing ? (
            <>
              <Field
                label={t('haveCode')}
                placeholder={t('codeHint')}
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus
                onSubmitEditing={send}
              />
              <PencilButton
                quiet={!!plan.buy}
                label={t('useCode')}
                disabled={busy || code.trim().length < 10}
                onPress={send}
              />
            </>
          ) : (
            <InkLink label={t('haveCode')} onPress={() => setTyping(true)} />
          )}
        </>
      )}
    </View>
  )
}

/** One ad of ours, still, at the end of a list and with its name on it. Never while reading or studying. */
export function AdCard() {
  const t = useWords()
  const ad = useStore((s) => s.plan?.ad)
  if (!ad) return null
  return (
    <Sketch stroke={color.soft} width={1.4} fill={color.sheet} seed={52} inner={{ padding: 16, gap: 4 }}>
      <Say voice="small" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
        {t('ad')}
      </Say>
      <Say voice="strong">{ad.title}</Say>
      <Say>{ad.body}</Say>
      {/^https:\/\//.test(ad.url) && (
        <InkLink
          label={ad.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]}
          onPress={() => Linking.openURL(ad.url)}
        />
      )}
    </Sketch>
  )
}
