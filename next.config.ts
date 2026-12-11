import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)
import { redirects } from './redirects'

const getRemoteImageOrigins = () => {
  const origins = [
    process.env.NEXT_PUBLIC_SERVER_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    'http://localhost:3000',
  ]

  return Array.from(new Set(origins.filter((origin): origin is string => Boolean(origin))))
}

// The pictures a scenery is made of: its creatures, backdrops, clouds and flowers. A creature
// swaps its picture every time it changes pose. Files in /public are sent with "check with the
// server every time", and Chrome takes that literally: a busy scene sent about 150 requests a
// minute for pictures it already had, each one holding the new pose back until the server
// answered. Five minutes stops that, and is short enough that a redrawn picture reaches a
// returning visitor soon after a deploy. The files keep their names when they are redrawn, so
// this must stay short. Development is left alone, so an edited picture shows on reload.
const sceneArtHeaders = [
  {
    headers: [{ key: 'Cache-Control', value: 'public, max-age=300' }],
    source: '/:folder(spawnables|sceneries|clouds|flowers)/:file*',
  },
]

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  headers: async () => (process.env.NODE_ENV === 'production' ? sceneArtHeaders : []),
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      // Customer review photos. Payload answers only for approved ones, so the image
      // optimizer, fetching without a login, can never resize a photo still waiting.
      {
        pathname: '/api/review-photos/file/**',
      },
      // Cookie photos kept in /public (the holiday note in the inbox shows them small).
      {
        pathname: '/cookie-singular-*.png',
      },
    ],
    qualities: [90, 95, 100],
    remotePatterns: [
      ...getRemoteImageOrigins().map((item) => {
        const url = new URL(item)

        return {
          hostname: url.hostname,
          protocol: url.protocol.replace(':', '') as 'http' | 'https',
        }
      }),
    ],
  },
  reactStrictMode: true,
  redirects,
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig)
