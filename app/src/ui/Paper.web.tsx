import { useEffect, useRef } from 'react'
import type { PaperProps } from './Paper'
import { FONTS } from './paper-fonts'
import { STYLE } from './paper-style'

let styled = false
function style() {
  if (styled) return
  styled = true
  const sheet = document.createElement('style')
  sheet.textContent = FONTS + STYLE
  document.head.append(sheet)
}

export function Paper({ html, onAct, toEnd }: PaperProps) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(style, [])
  useEffect(() => {
    const page = box.current?.firstElementChild
    if (!page) return
    const open = [...page.querySelectorAll('details')].map((d) => d.open)
    // The text was escaped in core/markdown.ts before any tag was added.
    page.innerHTML = html
    page.querySelectorAll('details').forEach((d, i) => {
      d.open = open[i] ?? false
    })
    if (toEnd) box.current!.scrollTop = box.current!.scrollHeight
  }, [html, toEnd])
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the clicks come from real buttons inside
    <div
      ref={box}
      style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}
      onClick={(event) => {
        const button = (event.target as Element).closest<HTMLElement>('[data-act]')
        if (button) onAct(button.dataset.act!, button.dataset.arg ?? '')
      }}
    >
      <div className="paper" />
    </div>
  )
}
