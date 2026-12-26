import { useWindowDimensions } from 'react-native'

/** Same colors and same jobs as the website. Yellow: touch. Blue: structure. Red: a mistake. Green: confirmed. */
export const color = {
  paper: '#f7f9fd',
  sheet: '#ffffff',
  rule: '#cfdcf5',
  ink: '#26262e',
  soft: '#565664',
  yellow: '#ffc20a',
  pale: '#ffeaa6',
  blue: '#1f55e0',
  red: '#d92b20',
  pink: '#ff8fa3',
  green: '#b9f29a',
  margin: '#f3a6a0',
}

export const font = {
  text: 'AtkinsonHyperlegibleNext_400Regular',
  bold: 'AtkinsonHyperlegibleNext_700Bold',
  sketch: 'CabinSketch_700Bold',
  hand: 'PatrickHand_400Regular',
}

/** On a computer the tabs go to the side and the content keeps a comfortable width. */
export function useWide() {
  return useWindowDimensions().width >= 820
}
export const COLUMN = 720
