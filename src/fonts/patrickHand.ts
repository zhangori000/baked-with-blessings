import localFont from 'next/font/local'

import styles from './patrickHand.module.css'

/**
 * Patrick Hand, the handwriting font for notes and labels.
 *
 * The files are kept in ./patrick-hand so a build never has to download them from Google
 * Fonts; cateringSerif.ts tells of the day that failed. They are Google's own files
 * (version 25), one per alphabet, in the one weight the font has.
 *
 * This is the Latin file, the one almost every page needs, so it is the one loaded early. The other
 * alphabets are in patrickHand.module.css.
 */
const patrickHandLatin = localFont({
  adjustFontFallback: 'Arial',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  src: './patrick-hand/latin.woff2',
  variable: '--font-handwriting-latin',
  weight: '400',
})

/** Put `patrickHand.variable` on a wrapper. Inside it, `var(--font-handwriting)` is the font. */
export const patrickHand = {
  variable: `${patrickHandLatin.variable} ${styles.patrickHand}`,
}
