import localFont from 'next/font/local'

import styles from './cateringSerif.module.css'

/**
 * Cormorant Garamond, the serif for titles on the menu, blog, contact and community pages.
 *
 * The files are kept in ./cormorant-garamond so a build never has to download them. On
 * 2026-12-21 two production builds failed because the build machine could not fetch this
 * font from Google Fonts. They are Google's own files (version 21), one per alphabet, and
 * each holds every weight from 300 to 700. The site uses 500 to 700, as it did before.
 *
 * This is the Latin file, the one almost every page needs, so it is the one loaded early.
 * The other alphabets are in cateringSerif.module.css.
 */
const cormorantGaramond = localFont({
  adjustFontFallback: 'Times New Roman',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  src: './cormorant-garamond/latin.woff2',
  variable: '--font-catering-serif-latin',
  weight: '500 700',
})

/** Put `cateringSerif.variable` on a wrapper. Inside it, `var(--font-catering-serif)` is the font. */
export const cateringSerif = {
  variable: `${cormorantGaramond.variable} ${styles.cateringSerif}`,
}
