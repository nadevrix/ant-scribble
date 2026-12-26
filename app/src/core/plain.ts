// Formulas in places where only plain text fits: titles, reminders, the card to share.
const SIGNS: Record<string, string> = {
  int: '∫',
  sum: '∑',
  prod: '∏',
  infty: '∞',
  cdot: '·',
  times: '×',
  div: '÷',
  pm: '±',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  to: '→',
  rightarrow: '→',
  Rightarrow: '⇒',
  partial: '∂',
  nabla: '∇',
  in: '∈',
  cup: '∪',
  cap: '∩',
  forall: '∀',
  exists: '∃',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: 'Σ',
  tau: 'τ',
  phi: 'φ',
  varphi: 'φ',
  omega: 'ω',
  Omega: 'Ω',
  degree: '°',
  circ: '°',
  ldots: '…',
  dots: '…',
  cdots: '⋯',
}
const UP: Record<string, string> = {
  0: '⁰',
  1: '¹',
  2: '²',
  3: '³',
  4: '⁴',
  5: '⁵',
  6: '⁶',
  7: '⁷',
  8: '⁸',
  9: '⁹',
  '+': '⁺',
  '-': '⁻',
  '(': '⁽',
  ')': '⁾',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  i: 'ⁱ',
  j: 'ʲ',
  k: 'ᵏ',
  l: 'ˡ',
  m: 'ᵐ',
  n: 'ⁿ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
}
const DOWN: Record<string, string> = {
  0: '₀',
  1: '₁',
  2: '₂',
  3: '₃',
  4: '₄',
  5: '₅',
  6: '₆',
  7: '₇',
  8: '₈',
  9: '₉',
  '+': '₊',
  '-': '₋',
  a: 'ₐ',
  e: 'ₑ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  m: 'ₘ',
  n: 'ₙ',
  x: 'ₓ',
}

const small = (text: string, letters: Record<string, string>, sign: string) => {
  const all = [...text.replace(/\s/g, '')]
  return all.every((c) => letters[c]) ? all.map((c) => letters[c]).join('') : `${sign}(${text})`
}

export function plain(text: string): string {
  let out = text.replace(/\$\$?/g, '').replace(/\\(?:left|right|quad|displaystyle)(?![a-z])|\\[,;:!]/g, ' ')
  for (let i = 0; i < 3; i++) {
    out = out
      .replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a, b) => `${group(a)}/${group(b)}`)
      .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
      .replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1')
  }
  return out
    .replace(/\\([a-zA-Z]+)/g, (_, name) => SIGNS[name] ?? name)
    .replace(/\^\{([^{}]*)\}|\^(\S)/g, (_, long, one) => small(long ?? one, UP, '^'))
    .replace(/_\{([^{}]*)\}|_(\S)/g, (_, long, one) => small(long ?? one, DOWN, '_'))
    .replace(/[{}\\]/g, '')
    .replace(/(?<=[\p{L}\d)])\s*\*\s*(?=[\p{L}\d(])/gu, ' · ')
    .replace(/->/g, '→')
    .replace(/\s+/g, ' ')
    .trim()
}

const group = (text: string) => (/[+\-\s]/.test(text.trim()) ? `(${text.trim()})` : text.trim())
