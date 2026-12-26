// The paper on the phone: one web view per screen, that never goes to the internet.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking } from 'react-native'
import { WebView } from 'react-native-webview'
import { FONTS } from './paper-fonts'
import { STYLE } from './paper-style'
import { color } from './theme'

export interface PaperProps {
  html: string
  onAct: (act: string, arg: string) => void
  /** Conversations stay at the last thing said */
  toEnd?: boolean
}

const SCRIPT = `
var page=document.querySelector('.paper');
function put(html,end){
  var open=[].map.call(page.querySelectorAll('details'),function(d){return d.open});
  page.innerHTML=html;
  [].forEach.call(page.querySelectorAll('details'),function(d,i){d.open=!!open[i]});
  if(end)requestAnimationFrame(function(){window.scrollTo(0,document.body.scrollHeight)});
}
document.addEventListener('click',function(e){
  var b=e.target.closest('[data-act]');
  if(b)window.ReactNativeWebView.postMessage(JSON.stringify([b.dataset.act,b.dataset.arg]));
});`

function shell() {
  // Notes come already escaped. This is the second lock: only our script runs and nothing can be loaded.
  const nonce = Math.random().toString(36).slice(2)
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';font-src data:;script-src 'nonce-${nonce}'">
<style>html,body{margin:0;background:${color.paper}}${FONTS}${STYLE}</style></head>
<body><div class="paper"></div><script nonce="${nonce}">${SCRIPT}</script></body></html>`
}

export function Paper({ html, onAct, toEnd = false }: PaperProps) {
  const view = useRef<WebView<object>>(null)
  const [ready, setReady] = useState(false)
  const source = useMemo(() => ({ html: shell() }), [])
  useEffect(() => {
    if (ready) view.current?.injectJavaScript(`put(${JSON.stringify(html)},${toEnd});true`)
  }, [html, ready, toEnd])
  return (
    <WebView<object>
      ref={view}
      source={source}
      originWhitelist={['about:*']}
      onLoadEnd={() => setReady(true)}
      onMessage={({ nativeEvent }) => {
        const [act, arg] = JSON.parse(nativeEvent.data)
        onAct(String(act), String(arg))
      }}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url.startsWith('about:') || url.startsWith('data:')) return true
        if (url.startsWith('https://')) Linking.openURL(url)
        return false
      }}
      overScrollMode="never"
      setSupportMultipleWindows={false}
      style={{ flex: 1, backgroundColor: color.paper }}
    />
  )
}
