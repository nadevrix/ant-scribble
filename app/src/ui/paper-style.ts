import { color } from './theme'

/** Everything under .paper, because in the browser it shares the page with the rest of the app. */
export const STYLE = `
.paper{font:18px/1.6 Paper,sans-serif;color:${color.ink};padding:18px 20px 40px;max-width:720px;margin:0 auto;box-sizing:border-box;overflow-wrap:anywhere;-webkit-text-size-adjust:none}
.paper *{box-sizing:border-box}
.paper p{margin:0 0 14px}
.paper h2,.paper h3,.paper h4,.paper h5{font:400 25px/1.25 Hand,cursive;margin:24px 0 8px}
.paper h3{font-size:23px}
.paper ul,.paper ol{margin:0 0 14px;padding-left:24px}
.paper li{margin-bottom:6px}
.paper small{display:block;font-size:15px;color:${color.soft};margin-bottom:4px}
.paper code{font-size:.92em;background:#e8edf8;padding:1px 5px;border-radius:4px}
.paper .katex{font-size:1.12em}
.paper .katex-display{margin:8px 0;overflow-x:auto;overflow-y:hidden;padding:4px 2px;text-align:left}
.paper .katex-display>.katex{text-align:left}
.paper button{font:700 16px/1.3 Paper,sans-serif;color:${color.blue};background:none;border:0;padding:12px 14px 12px 0;text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left}
.paper button:focus-visible,.paper summary:focus-visible{outline:3px solid ${color.blue};outline-offset:2px}
.paper .quiet{color:${color.soft};font-weight:400}
.paper .flag{color:${color.soft};font-weight:400;font-size:15px;padding:8px 14px 8px 0}
.paper .flag::before{content:"";display:inline-block;width:9px;height:8px;margin-right:7px;border-left:2px solid ${color.soft};background:linear-gradient(${color.soft},${color.soft}) 0 0/9px 6px no-repeat;vertical-align:1px}
.paper .cite{padding:2px 0;display:inline}
.paper sup{line-height:0}
.paper .acts{margin:4px 0 0}
.paper .guess{border-bottom:2px dotted ${color.soft}}
.paper .unread{background:${color.pale};padding:0 6px;border-radius:4px}
.paper .aside{font-size:16px;color:${color.soft}}
.paper .ex{background:${color.sheet};border:2.4px solid ${color.ink};border-radius:255px 18px 225px 18px/18px 225px 18px 255px;padding:16px 20px 12px;margin:22px 0}
.paper .ex h3{margin-top:0}
.paper .yours{font:22px/1.5 Hand,cursive;color:#2b3a78;margin:6px 0 12px;padding:8px 14px;background:repeating-linear-gradient(${color.paper} 0 32px,${color.rule} 32px 33.5px)}
.paper .yours small{font-family:Paper,sans-serif}
.paper .yours p{margin:0}
.paper .yours .katex{font-size:.95em}
.paper .ring>span{position:relative;display:inline-block;padding:2px 10px;margin-left:-10px}
.paper .ring>span::before{content:"";position:absolute;inset:-3px -8px;border:3px solid ${color.red};border-radius:50% 46% 52% 48%/58% 50% 56% 48%;transform:rotate(-1.2deg)}
.paper .stamp{font:400 23px/1.3 Hand,cursive;margin-bottom:4px}
.paper .good::before{content:"";display:inline-block;width:20px;height:11px;border:solid #2f8f1d;border-width:0 0 4px 4px;transform:rotate(-48deg);margin:0 10px 6px 2px}
.paper .bad{color:${color.red}}
.paper .wrong small{margin:10px 0 0}
.paper .fix{font-size:1.05em;display:table;padding:2px 12px;margin-left:-6px;background:${color.pale};border-radius:12px 20px 10px 22px}
.paper .answer{margin:10px 0}
.paper .answer p{margin-bottom:6px}
.paper .answer>p:first-of-type{font-size:22px}
.paper .crayon{display:table;padding:2px 14px;margin-left:-6px;background:repeating-linear-gradient(-52deg,${color.green} 0 7px,#d6f7c4 7px 9px);border-radius:14px 22px 12px 26px}
.paper .sure{font-size:15px;color:${color.soft}}
.paper .doubt{font-size:16px;font-weight:700}
.paper .busy{font:400 21px/1.3 Hand,cursive;color:${color.soft}}
.paper summary{font-weight:700;padding:12px 0;cursor:pointer;color:${color.blue};text-decoration:underline;text-underline-offset:3px}
.paper .fixed{border-top:2px solid ${color.rule};margin-top:24px}
.paper .fixed s{color:${color.soft}}
.paper .me{margin:22px 0 10px;display:flex;justify-content:flex-end}
.paper .me p{background:${color.pale};border:2px solid ${color.ink};border-radius:20px 225px 18px 200px/200px 18px 225px 20px;padding:10px 20px;margin:0;max-width:88%}
.paper .she{margin:14px 0 6px}
.paper .uses{list-style:none;padding:0;font-size:15px;color:${color.soft}}
.paper .uses li{margin:0}
.paper .uses li::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:${color.blue};margin-right:9px}
@media print{.paper button{display:none}}
`
