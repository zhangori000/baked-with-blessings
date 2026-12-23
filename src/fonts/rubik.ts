import localFont from 'next/font/local'

import styles from './rubik.module.css'

/**
 * Rubik, the rounded font for nearly all the text on the site.
 *
 * The files are kept in ./rubik so a build never has to download them from Google Fonts;
 * cateringSerif.ts tells of the day that failed. They are Google's own files (version 31),
 * one per alphabet, and each holds every weight from 300 to 900.
 *
 * The one file is listed once for each weight step, as Google's own stylesheet does. That
 * keeps a weight between two steps drawn as the step above it: the site asks for 650 and
 * 850 in many places and has always been shown 700 and 900. Listing the file once with the
 * range 300 to 900 would draw them as written, and thin every large button.
 *
 * This is the Latin file, the one every page needs, so it is the one loaded early. The
 * other alphabets are in rubik.module.css.
 */
const rubikLatin = localFont({
  adjustFontFallback: 'Arial',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  src: [
    { path: './rubik/latin.woff2', style: 'normal', weight: '300' },
    { path: './rubik/latin.woff2', style: 'normal', weight: '400' },
    { path: './rubik/latin.woff2', style: 'normal', weight: '500' },
    { path: './rubik/latin.woff2', style: 'normal', weight: '600' },
    { path: './rubik/latin.woff2', style: 'normal', weight: '700' },
    { path: './rubik/latin.woff2', style: 'normal', weight: '800' },
    { path: './rubik/latin.woff2', style: 'normal', weight: '900' },
  ],
  variable: '--font-rubik-latin',
})

/** Put `rubik.variable` on a wrapper. Inside it, `var(--font-rubik)` is the font. */
export const rubik = {
  variable: `${rubikLatin.variable} ${styles.rubik}`,
}
