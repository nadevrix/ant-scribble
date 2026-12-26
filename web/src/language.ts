// English is in the HTML. Spanish is here.
const SPANISH: Record<string, string> = {
  skip: 'Ir al contenido',
  pause: 'Pausar animación',
  play: 'Animar',
  lede: 'Mándale tus peores apuntes. Cuatro hormigas los corrigen, los ordenan y te los enseñan.',
  get: 'Conseguir la app',
  try: 'Probarla en el navegador',
  free: 'Gratis. Sin cuenta. Tus apuntes se quedan en tu dispositivo.',
  fixwhy: 'Al integrar, el signo menos de la integral se perdió.',
  wrongTitle: '¿Y si tu apunte está mal? Te avisa.',
  wrongBody:
    'Cada ejercicio se resuelve otra vez con Python, sin mirar tu respuesta. Si la tuya no coincide, ves la línea exacta donde está el error.',
  wrongReal: 'Le dimos una foto de esta hoja, y esa es su respuesta.',
  orgTitle: 'La organizadora lee la foto',
  orgBody:
    'Torcida, manchada o medio borrada. La pasa a texto, se fija en la fecha del examen que anotaste en la esquina y la guarda en su carpeta: materia, tema y dificultad.',
  orgMove: 'Después puedes mover todo, como los archivos de tu celular.',
  litTitle: 'La escritora corrige tu ortografía',
  litBody:
    'Respeta tus palabras y tu orden. No puede tocar un número ni una fórmula: si alguno cambia, la app descarta la corrección.',
  teaTitle: 'La profesora es la única que habla',
  teaBody:
    'Pregúntale mientras las otras siguen trabajando. Mira el mapa de tus apuntes, abre solo los que necesita y explica una idea a la vez.',
  teaCal: 'Dile “tengo examen el viernes a las diez” y queda en tu calendario.',
  nowTitle: 'La abres y hay una sola cosa que hacer',
  nowBody:
    'Pensada para estudiantes que se paralizan frente a una lista llena, algo muy común con TDAH. El primer paso siempre dura dos minutos, y el tiempo que queda es un lápiz que se va gastando.',
  nowGuilt:
    'Sin rachas. Los avisos paran cuando dices que ya lo hiciste. Lo que borras, mueves o renombras se puede deshacer.',
  stepWhere: 'Examen de Cálculo, en 3 días',
  stepWhat: 'Abre el apunte y lee solo la fórmula',
  stepTime: '2 minutos',
  getTitle: 'Llévatela',
  beta: 'Entrar a la prueba de Google Play',
  betaNote:
    'Necesitamos 12 testers durante 14 días para entrar a Google Play. Únete al grupo con tu cuenta de Google y ahí llega el enlace para instalarla.',
  store: 'Conseguirla en Microsoft Store',
  storeNote: 'Se instala sin el aviso de Windows y se actualiza sola.',
  android: 'Descargar para Android',
  androidNote: 'Android te pedirá permiso para instalar desde el navegador. Todavía no está en Google Play.',
  windows: 'Descargar para Windows',
  windowsNote: 'Windows puede avisar que no nos conoce. Somos nuevos y el instalador no está firmado.',
  linux: 'Linux (AppImage)',
  browser: 'Usarla en el navegador',
  honTitle: 'Antes de confiar en cuatro hormigas',
  hon1: 'Se puede equivocar',
  hon1b:
    'Lo que no logra leer lo marca con [?]. Los ejercicios que no puede comprobar dicen “sin confirmar”.',
  hon2: 'Tus apuntes son tuyos',
  hon2b:
    'Se guardan en tu dispositivo. Las fotos y el texto van a Claude, la IA que mueve a las hormigas, solo mientras trabajan. Nuestro servidor no los guarda.',
  hon3: 'Necesita internet para pensar',
  hon3b: 'Leer tus apuntes, carpetas y calendario funciona sin conexión.',
  hon4: 'No es un tratamiento',
  hon4b:
    'Es una app de estudio diseñada pensando en el TDAH. No diagnostica ni reemplaza la ayuda de un profesional.',
  foot: 'Hecha por un estudiante y una colonia de hormigas para ForgeHacks 2026.',
  privacy: 'Privacidad (en inglés)',
  code: 'Código fuente',
  credit: 'Hormiga 3D de mujtaba-io (CC0)',
  icons: 'Íconos de Streamline (CC BY 4.0)',
  screensTitle: 'La app de verdad',
  note: 'Un apunte con la línea del error encerrada en rojo',
  now: 'La primera pantalla, con una sola cosa para hacer en dos minutos',
  teacher: 'La profesora explicando el error con el apunte del estudiante',
}

const english: Record<string, string> = { play: 'Play motion' }
let current: 'en' | 'es' = 'en'

export const t = (key: string) => (current === 'es' ? SPANISH[key] : english[key]) ?? key

function use(language: 'en' | 'es') {
  current = language
  document.documentElement.lang = language
  for (const element of document.querySelectorAll<HTMLElement>('[data-t]'))
    element.textContent = t(element.dataset.t!)
  for (const image of document.querySelectorAll<HTMLImageElement>('[data-screen]')) {
    image.src = `/screens/${language}-${image.dataset.screen}.webp`
    image.alt = t(image.dataset.screen!)
  }
  const button = document.querySelector<HTMLButtonElement>('#language')!
  button.textContent = language === 'es' ? 'English' : 'Español'
  button.lang = language === 'es' ? 'en' : 'es'
  localStorage.setItem('language', language)
  document.dispatchEvent(new Event('languagechange'))
}

export function startLanguage() {
  for (const element of document.querySelectorAll<HTMLElement>('[data-t]'))
    english[element.dataset.t!] = element.textContent!.trim()
  for (const image of document.querySelectorAll<HTMLImageElement>('[data-screen]'))
    english[image.dataset.screen!] = image.dataset.alt!
  const saved = localStorage.getItem('language')
  use(saved === 'es' || (!saved && navigator.language.startsWith('es')) ? 'es' : 'en')
  document.querySelector('#language')!.addEventListener('click', () => use(current === 'es' ? 'en' : 'es'))
}
