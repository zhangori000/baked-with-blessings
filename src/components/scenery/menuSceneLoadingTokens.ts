import { defaultMenuScene, type SceneTone } from './menuHeroScenery'

export { defaultMenuScene }

type MenuSceneLoadingTokens = {
  background: string
  bannerBackground: string
  bannerColor: string
  meadow: string
  overlay: string
  sky: string
  skyMobile: string
}

export const menuSceneLoadingTokens = {
  antarctic: {
    background: '#cfe6f2',
    bannerBackground: 'rgba(244, 251, 255, 0.92)',
    bannerColor: '#0f3550',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(236, 250, 255, 0.06) 0%, rgba(14, 74, 107, 0.2) 100%)',
    sky: "url('/sceneries/antarctic.svg')",
    skyMobile: "url('/sceneries/antarctic-mobile.svg')",
  },
  arctic: {
    background: '#f3e2da',
    bannerBackground: 'rgba(252, 247, 244, 0.92)',
    bannerColor: '#2e2b4a',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(255, 244, 232, 0.06) 0%, rgba(36, 80, 92, 0.2) 100%)',
    sky: "url('/sceneries/arctic.svg')",
    skyMobile: "url('/sceneries/arctic-mobile.svg')",
  },
  blossom: {
    background: '#f7edf2',
    bannerBackground: 'rgba(255, 250, 252, 0.9)',
    bannerColor: '#513047',
    meadow: "url('/sceneries/blossom-grass-mound.svg')",
    overlay: 'linear-gradient(180deg, rgba(255, 246, 251, 0.16) 0%, rgba(255, 228, 238, 0.2) 100%)',
    sky: "url('/sceneries/blossom-breeze-sky.svg')",
    skyMobile: "url('/sceneries/blossom-breeze-sky-mobile-experimental.svg')",
  },
  classic: {
    background: '#fff8f2',
    bannerBackground: 'rgba(255, 253, 246, 0.9)',
    bannerColor: '#172415',
    meadow: "url('/sceneries/classic-meadow.svg')",
    overlay:
      'linear-gradient(180deg, rgba(255, 255, 255, 0.08) 0%, rgba(245, 239, 218, 0.16) 100%)',
    sky: "url('/sceneries/classic-sky.svg')",
    skyMobile: "url('/sceneries/classic-sky-mobile-experimental.svg')",
  },
  dawn: {
    background: '#fbefe0',
    bannerBackground: 'rgba(255, 248, 231, 0.9)',
    bannerColor: '#3e4414',
    meadow: "url('/sceneries/brown-anime-rolling-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(255, 226, 139, 0.14) 0%, rgba(241, 194, 83, 0.16) 100%)',
    sky: "url('/sceneries/brown-anime-gradient-sky.svg')",
    skyMobile: "url('/sceneries/brown-anime-gradient-sky-mobile-experimental.svg')",
  },
  'fairy-castle': {
    background: '#dce2d7',
    bannerBackground: 'rgba(250, 246, 226, 0.9)',
    bannerColor: '#293923',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay:
      'linear-gradient(180deg, rgba(239, 244, 231, 0.02) 0%, rgba(152, 174, 126, 0.16) 100%)',
    sky: "url('/sceneries/fairy-castle.svg')",
    skyMobile: "url('/sceneries/fairy-castle-mobile-experimental.svg')",
  },
  moonlit: {
    background: '#17264b',
    bannerBackground: 'rgba(248, 241, 200, 0.9)',
    bannerColor: '#17264b',
    meadow: "url('/sceneries/moonlit-purple-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(15, 28, 68, 0.14) 0%, rgba(61, 44, 112, 0.22) 100%)',
    sky: "url('/sceneries/moonlit-purple-sky.svg')",
    skyMobile: "url('/sceneries/moonlit-purple-sky-mobile-experimental.svg')",
  },
  'santa-village': {
    background: '#1f3a5f',
    bannerBackground: 'rgba(255, 248, 232, 0.92)',
    bannerColor: '#1f3a5f',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(20, 42, 76, 0.1) 0%, rgba(34, 62, 104, 0.2) 100%)',
    sky: "url('/sceneries/santa-village.svg')",
    skyMobile: "url('/sceneries/santa-village-mobile.svg')",
  },
  'snowy-park': {
    background: '#1c2452',
    bannerBackground: 'rgba(250, 244, 220, 0.92)',
    bannerColor: '#1c2452',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(18, 22, 62, 0.12) 0%, rgba(48, 52, 110, 0.2) 100%)',
    sky: "url('/sceneries/snowy-park.svg')",
    skyMobile: "url('/sceneries/snowy-park-mobile.svg')",
  },
  'cozy-christmas': {
    background: '#3a2233',
    bannerBackground: 'rgba(255, 244, 226, 0.92)',
    bannerColor: '#3a2233',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(44, 22, 38, 0.12) 0%, rgba(96, 48, 52, 0.2) 100%)',
    sky: "url('/sceneries/cozy-christmas.svg')",
    skyMobile: "url('/sceneries/cozy-christmas-mobile.svg')",
  },
  'timber-forest': {
    background: '#e6eef4',
    bannerBackground: 'rgba(250, 252, 255, 0.92)',
    bannerColor: '#1e3346',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay:
      'linear-gradient(180deg, rgba(255, 255, 255, 0.06) 0%, rgba(126, 158, 186, 0.18) 100%)',
    sky: "url('/sceneries/timber-forest.svg')",
    skyMobile: "url('/sceneries/timber-forest-mobile.svg')",
  },
  prehistoric: {
    background: '#e4efe0',
    bannerBackground: 'rgba(252, 246, 228, 0.9)',
    bannerColor: '#2f4424',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(232, 246, 236, 0.04) 0%, rgba(166, 201, 92, 0.16) 100%)',
    sky: "url('/sceneries/prehistoric-valley.svg')",
    skyMobile: "url('/sceneries/prehistoric-valley-mobile.svg')",
  },
  undersea: {
    background: '#0b5f7d',
    bannerBackground: 'rgba(232, 252, 255, 0.9)',
    bannerColor: '#06364c',
    meadow: "url('/sceneries/transparent-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(98, 218, 230, 0.08) 0%, rgba(7, 65, 93, 0.22) 100%)',
    sky: "url('/sceneries/undersea-deep.svg')",
    skyMobile: "url('/sceneries/undersea-deep-mobile.svg')",
  },
  'under-tree': {
    background: '#e7f0d8',
    bannerBackground: 'rgba(250, 255, 241, 0.9)',
    bannerColor: '#31451c',
    meadow: "url('/sceneries/girl-under-tree-meadow.svg')",
    overlay: 'linear-gradient(180deg, rgba(218, 242, 182, 0.1) 0%, rgba(143, 188, 97, 0.16) 100%)',
    sky: "url('/sceneries/girl-under-tree-sky.svg')",
    skyMobile: "url('/sceneries/girl-under-tree-sky-mobile-experimental.svg')",
  },
} as const satisfies Record<SceneTone, MenuSceneLoadingTokens>
