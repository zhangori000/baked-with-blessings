import type { CSSProperties } from 'react'

import {
  menuHeroCloudsByScene,
  menuHeroMeadowByScene,
  menuHeroMobileMeadowByScene,
  menuHeroMobileSkyByScene,
  menuHeroSkyByScene,
  menuHeroFlowerSeamByScene,
  menuSceneButtonAuraByScene,
  menuSpawnedAccentSourcesByScene,
  type SceneTone,
} from '@/components/scenery/menuHeroScenery'
import {
  defaultMenuScene,
  menuSceneLoadingTokens,
} from '@/components/scenery/menuSceneLoadingTokens'

export type BakeryColorScheme = 'dark' | 'light'

export type BakeryCSSVars = CSSProperties & Record<`--${string}`, string | number | undefined>

export const bakeryPrimitiveTokens = {
  color: {
    cream50: '#fffaf0',
    cream100: '#fff8e6',
    cream200: '#f7ead2',
    cocoa700: '#4b3b24',
    cocoa900: '#2f2414',
    skyBlue: '#d8ecfb',
    nightBlue: '#020e2f',
    grassSunlit: '#cfd015',
    grassShadow: '#0e1700',
    flowerPetalEmber: '#e84a03',
    flowerCenterEmber: '#7a2100',
    flowerPetalPlum: '#42222d',
    flowerCenterPlum: '#221c02',
    flowerPetalGolden: '#ba991d',
    flowerCenterDeepGreen: '#060f00',
    flowerPetalPoppy: '#dc2742',
    flowerCenterOlive: '#656600',
    moonlitFlowerBack: '#5a2ab4',
    moonlitFlowerSide: '#7a3ad4',
    moonlitFlowerFront: '#9a5af0',
    moonlitFlowerCenter: '#2a0a5a',
    moonlitFlowerGlow: '#d4a8ff',
    blossomPetal: '#ff9fcb',
    blossomPetalSoft: '#ffd3e5',
    sunYellow: '#e6c439',
  },
  motion: {
    cloudDrift: '18s',
    easeEnter: 'cubic-bezier(0.22, 1, 0.36, 1)',
    easeExit: 'cubic-bezier(0.4, 0, 1, 1)',
    easeExpressive: 'cubic-bezier(0.83, 0, 0.17, 1)',
    easeStandard: 'cubic-bezier(0.36, 0, 0.2, 1)',
    flowerBob: '4.6s',
    modalEnter: '260ms',
    modalExit: '180ms',
    normal: '220ms',
    panelPaint: '520ms',
    panelSwap: '340ms',
    panelShutter: '180ms',
    panelWipe: '260ms',
    photoEnter: '360ms',
    quick: '150ms',
    sceneryTransition: '420ms',
    slow: '650ms',
  },
  radius: {
    cloud: '999px',
    lg: '1.35rem',
    md: '0.85rem',
    none: '0',
    pill: '999px',
    sm: '0.45rem',
    xl: '2rem',
  },
  shadow: {
    innerPressed: 'inset 0 2px 8px rgba(47, 36, 20, 0.16)',
    moonGlow: '0 0 28px rgba(212, 168, 255, 0.32)',
    none: 'none',
    panelFloat: '0 24px 60px rgba(87, 44, 13, 0.18)',
    raisedSoft: '0 10px 24px rgba(5, 12, 5, 0.12)',
    surfaceInset: 'inset 0 1px 0 rgba(255, 255, 255, 0.22)',
  },
  space: {
    '0': '0',
    '0.5': '0.125rem',
    '1': '0.25rem',
    '2': '0.5rem',
    '3': '0.75rem',
    '4': '1rem',
    '5': '1.25rem',
    '6': '1.5rem',
    '8': '2rem',
    '10': '2.5rem',
    '12': '3rem',
    '16': '4rem',
  },
  zIndex: {
    background: 0,
    content: 3,
    foreground: 5,
    overlay: 8,
  },
} as const

export type BakeryPrimitiveTokens = typeof bakeryPrimitiveTokens
export type BakeryRadiusToken = keyof BakeryPrimitiveTokens['radius']
export type BakeryShadowToken = keyof BakeryPrimitiveTokens['shadow']
export type BakerySpaceToken = keyof BakeryPrimitiveTokens['space']

export type BakerySemanticColorTokens = {
  actionBg: string
  actionFg: string
  bg: string
  bgPrimary: string
  bgSecondary: string
  border: string
  fg: string
  fgMuted: string
  panelBorder: string
  panelFill: string
}

export type BakerySceneTheme = {
  assets: {
    cloudSources: readonly string[]
    meadowSrc: string
    mobileMeadowSrc?: string
    mobileSkySrc?: string
    skySrc: string
    spawnableAccents: readonly string[]
  }
  color: {
    actionAura: string
    background: string
    flowerCenter: string
    flowerGlow: string
    flowerPetal: string
    footerBg: string
    footerBorder: string
    footerFg: string
    footerLinkBg: string
    footerMuted: string
    footerPanelBg: string
    heroMuted: string
    heroText: string
    heroTitle: string
    meadow: string
    meadowShadow: string
    mutedText: string
    panelBorder: string
    panelFill: string
    text: string
  }
  id: SceneTone
  label: string
  layout: {
    contentInset: string
    flowerRailHeight: string
    flowerSeam: string
    heroCopyMaxWidth: string
    meadowHeight: string
    panelMinHeight: string
  }
  motion: {
    cloudDrift: string
    decorativeBob: string
    sceneryTransition: string
  }
}

export type BakeryComponentTokens = {
  decorativeFlower: {
    meadow: {
      center: keyof BakerySceneTheme['color']
      petal: keyof BakerySceneTheme['color']
    }
    nav: {
      center: keyof BakerySceneTheme['color']
      petal: keyof BakerySceneTheme['color']
    }
  }
  footerSurface: {
    background: keyof BakerySceneTheme['color']
    border: keyof BakerySceneTheme['color']
    foreground: keyof BakerySceneTheme['color']
    linkBackground: keyof BakerySceneTheme['color']
    muted: keyof BakerySceneTheme['color']
  }
  sceneButton: {
    ghost: {
      background: keyof BakerySemanticColorTokens
      foreground: keyof BakerySemanticColorTokens
    }
    primary: {
      background: keyof BakerySemanticColorTokens
      foreground: keyof BakerySemanticColorTokens
    }
  }
}

export type BakeryThemeConfig = {
  component: BakeryComponentTokens
  darkColor: BakerySemanticColorTokens
  id: string
  lightColor: BakerySemanticColorTokens
  primitive: BakeryPrimitiveTokens
  scenes: Record<SceneTone, BakerySceneTheme>
}

export type BakeryTheme = BakeryThemeConfig & {
  activeColorScheme: BakeryColorScheme
  activeScene: SceneTone
  color: BakerySemanticColorTokens
  scene: BakerySceneTheme
}

export const bakeryLightColorTokens: BakerySemanticColorTokens = {
  actionBg: bakeryPrimitiveTokens.color.cocoa900,
  actionFg: '#ffffff',
  bg: bakeryPrimitiveTokens.color.skyBlue,
  bgPrimary: bakeryPrimitiveTokens.color.cream50,
  bgSecondary: bakeryPrimitiveTokens.color.cream100,
  border: 'rgba(47, 36, 20, 0.16)',
  fg: '#1f2f20',
  fgMuted: 'rgba(31, 47, 32, 0.72)',
  panelBorder: 'rgba(47, 36, 20, 0.12)',
  panelFill: 'rgba(255, 252, 244, 0.88)',
}

export const bakeryDarkColorTokens: BakerySemanticColorTokens = {
  actionBg: bakeryPrimitiveTokens.color.sunYellow,
  actionFg: bakeryPrimitiveTokens.color.nightBlue,
  bg: bakeryPrimitiveTokens.color.nightBlue,
  bgPrimary: '#111c3f',
  bgSecondary: '#17264b',
  border: 'rgba(248, 241, 200, 0.24)',
  fg: 'rgba(255, 250, 236, 0.96)',
  fgMuted: 'rgba(255, 250, 236, 0.72)',
  panelBorder: 'rgba(248, 241, 200, 0.18)',
  panelFill: 'rgba(18, 28, 65, 0.86)',
}

const sceneLabelByTone: Record<SceneTone, string> = {
  blossom: 'Blossom',
  classic: 'Classic',
  dawn: 'Dawn',
  'fairy-castle': 'Fairy Castle',
  moonlit: 'Moonlit',
  prehistoric: 'Dino Valley',
  undersea: 'Water World',
  'under-tree': 'Under Tree',
  'santa-village': "Santa's Village",
  'timber-forest': 'Timber Forest',
  antarctic: 'Antarctica',
  arctic: 'North Pole',
  'snowy-park': 'Snow Day',
  'cozy-christmas': 'Cozy Christmas',
}

const sceneColorByTone: Record<
  SceneTone,
  Omit<BakerySceneTheme['color'], 'actionAura' | 'background'>
> = {
  blossom: {
    flowerCenter: bakeryPrimitiveTokens.color.flowerCenterPlum,
    flowerGlow: 'rgba(255, 211, 229, 0.52)',
    flowerPetal: bakeryPrimitiveTokens.color.blossomPetal,
    footerBg: '#f7edf2',
    footerBorder: 'rgba(81, 48, 71, 0.16)',
    footerFg: '#513047',
    footerLinkBg: 'rgba(255, 250, 252, 0.58)',
    footerMuted: 'rgba(81, 48, 71, 0.72)',
    footerPanelBg: 'rgba(255, 250, 252, 0.24)',
    heroMuted: 'rgba(113, 50, 79, 0.8)',
    heroText: '#513047',
    heroTitle: '#71324f',
    meadow: '#9ac96c',
    meadowShadow: '#4e6f35',
    mutedText: 'rgba(81, 48, 71, 0.74)',
    panelBorder: 'rgba(81, 48, 71, 0.14)',
    panelFill: 'rgba(255, 250, 252, 0.9)',
    text: '#513047',
  },
  classic: {
    flowerCenter: bakeryPrimitiveTokens.color.flowerCenterOlive,
    flowerGlow: 'rgba(230, 196, 57, 0.34)',
    flowerPetal: bakeryPrimitiveTokens.color.flowerPetalGolden,
    footerBg: '#fff8f2',
    footerBorder: 'rgba(31, 47, 32, 0.16)',
    footerFg: '#1f2f20',
    footerLinkBg: 'rgba(255, 252, 244, 0.56)',
    footerMuted: 'rgba(31, 47, 32, 0.72)',
    footerPanelBg: 'rgba(255, 252, 244, 0.2)',
    heroMuted: 'rgba(32, 57, 31, 0.78)',
    heroText: '#172415',
    heroTitle: '#20391f',
    meadow: '#94ac31',
    meadowShadow: '#435c25',
    mutedText: 'rgba(23, 52, 31, 0.68)',
    panelBorder: 'rgba(31, 47, 32, 0.12)',
    panelFill: 'rgba(255, 253, 246, 0.9)',
    text: '#172415',
  },
  dawn: {
    flowerCenter: bakeryPrimitiveTokens.color.flowerCenterEmber,
    flowerGlow: 'rgba(230, 196, 57, 0.42)',
    flowerPetal: bakeryPrimitiveTokens.color.flowerPetalEmber,
    footerBg: '#fbefe0',
    footerBorder: 'rgba(62, 68, 20, 0.16)',
    footerFg: '#3e4414',
    footerLinkBg: 'rgba(255, 248, 231, 0.56)',
    footerMuted: 'rgba(62, 68, 20, 0.74)',
    footerPanelBg: 'rgba(255, 248, 231, 0.22)',
    heroMuted: 'rgba(91, 66, 23, 0.8)',
    heroText: '#3e4414',
    heroTitle: '#5b4217',
    meadow: bakeryPrimitiveTokens.color.grassSunlit,
    meadowShadow: bakeryPrimitiveTokens.color.grassShadow,
    mutedText: 'rgba(62, 68, 20, 0.76)',
    panelBorder: 'rgba(62, 68, 20, 0.14)',
    panelFill: 'rgba(255, 248, 231, 0.9)',
    text: '#3e4414',
  },
  'fairy-castle': {
    flowerCenter: bakeryPrimitiveTokens.color.flowerCenterDeepGreen,
    flowerGlow: 'rgba(255, 211, 117, 0.42)',
    flowerPetal: bakeryPrimitiveTokens.color.flowerPetalGolden,
    footerBg: '#dce2d7',
    footerBorder: 'rgba(41, 57, 35, 0.17)',
    footerFg: '#293923',
    footerLinkBg: 'rgba(250, 246, 226, 0.58)',
    footerMuted: 'rgba(41, 57, 35, 0.72)',
    footerPanelBg: 'rgba(250, 246, 226, 0.2)',
    heroMuted: '#1f2a19',
    heroText: '#11170f',
    heroTitle: '#10150d',
    meadow: '#98ae7e',
    meadowShadow: '#4d6843',
    mutedText: 'rgba(41, 57, 35, 0.72)',
    panelBorder: 'rgba(41, 57, 35, 0.16)',
    panelFill: 'rgba(250, 246, 226, 0.9)',
    text: '#293923',
  },
  moonlit: {
    flowerCenter: bakeryPrimitiveTokens.color.moonlitFlowerCenter,
    flowerGlow: 'rgba(212, 168, 255, 0.42)',
    flowerPetal: bakeryPrimitiveTokens.color.moonlitFlowerFront,
    footerBg: '#17264b',
    footerBorder: 'rgba(248, 241, 200, 0.2)',
    footerFg: 'rgba(248, 242, 214, 0.94)',
    footerLinkBg: 'rgba(248, 241, 200, 0.16)',
    footerMuted: 'rgba(248, 242, 214, 0.72)',
    footerPanelBg: 'rgba(16, 27, 66, 0.28)',
    heroMuted: 'rgba(243, 235, 255, 0.82)',
    heroText: '#eef6ff',
    heroTitle: '#eef6ff',
    meadow: '#2a4a3a',
    meadowShadow: '#0a2030',
    mutedText: 'rgba(243, 235, 255, 0.76)',
    panelBorder: 'rgba(243, 235, 255, 0.18)',
    panelFill: 'rgba(23, 38, 75, 0.82)',
    text: 'rgba(248, 242, 214, 0.94)',
  },
  prehistoric: {
    flowerCenter: bakeryPrimitiveTokens.color.flowerCenterDeepGreen,
    flowerGlow: 'rgba(255, 181, 71, 0.4)',
    flowerPetal: bakeryPrimitiveTokens.color.flowerPetalEmber,
    footerBg: '#e4efe0',
    footerBorder: 'rgba(47, 68, 36, 0.16)',
    footerFg: '#2f4424',
    footerLinkBg: 'rgba(252, 246, 228, 0.58)',
    footerMuted: 'rgba(47, 68, 36, 0.72)',
    footerPanelBg: 'rgba(252, 246, 228, 0.22)',
    heroMuted: 'rgba(36, 54, 27, 0.82)',
    heroText: '#1f2e17',
    heroTitle: '#1a2713',
    meadow: '#8cbb4e',
    meadowShadow: '#4f7a33',
    mutedText: 'rgba(47, 68, 36, 0.74)',
    panelBorder: 'rgba(47, 68, 36, 0.15)',
    panelFill: 'rgba(252, 246, 228, 0.9)',
    text: '#2f4424',
  },
  undersea: {
    flowerCenter: '#f5b15f',
    flowerGlow: 'rgba(98, 218, 230, 0.44)',
    flowerPetal: '#ef7893',
    footerBg: '#0b5f7d',
    footerBorder: 'rgba(232, 252, 255, 0.2)',
    footerFg: '#e8fcff',
    footerLinkBg: 'rgba(232, 252, 255, 0.16)',
    footerMuted: 'rgba(232, 252, 255, 0.74)',
    footerPanelBg: 'rgba(5, 57, 82, 0.32)',
    heroMuted: 'rgba(232, 252, 255, 0.88)',
    heroText: '#f2fdff',
    heroTitle: '#ffffff',
    meadow: '#d8b56f',
    meadowShadow: '#07415d',
    mutedText: 'rgba(232, 252, 255, 0.78)',
    panelBorder: 'rgba(232, 252, 255, 0.2)',
    panelFill: 'rgba(7, 65, 93, 0.78)',
    text: '#e8fcff',
  },
  'under-tree': {
    flowerCenter: bakeryPrimitiveTokens.color.flowerCenterDeepGreen,
    flowerGlow: 'rgba(197, 228, 142, 0.38)',
    flowerPetal: bakeryPrimitiveTokens.color.flowerPetalGolden,
    footerBg: '#e7f0d8',
    footerBorder: 'rgba(49, 69, 28, 0.16)',
    footerFg: '#31451c',
    footerLinkBg: 'rgba(250, 255, 241, 0.58)',
    footerMuted: 'rgba(49, 69, 28, 0.72)',
    footerPanelBg: 'rgba(250, 255, 241, 0.22)',
    heroMuted: 'rgba(49, 69, 28, 0.78)',
    heroText: '#31451c',
    heroTitle: '#31451c',
    meadow: '#8fbc61',
    meadowShadow: '#31451c',
    mutedText: 'rgba(49, 69, 28, 0.74)',
    panelBorder: 'rgba(49, 69, 28, 0.14)',
    panelFill: 'rgba(250, 255, 241, 0.9)',
    text: '#31451c',
  },
  'santa-village': {
    flowerCenter: '#f2c14e',
    flowerGlow: 'rgba(255, 205, 112, 0.44)',
    flowerPetal: '#d94a3d',
    footerBg: '#1f3a5f',
    footerBorder: 'rgba(255, 244, 214, 0.2)',
    footerFg: 'rgba(255, 248, 232, 0.95)',
    footerLinkBg: 'rgba(255, 244, 214, 0.16)',
    footerMuted: 'rgba(255, 248, 232, 0.74)',
    footerPanelBg: 'rgba(17, 34, 62, 0.3)',
    heroMuted: 'rgba(238, 246, 255, 0.86)',
    heroText: '#f4f8ff',
    heroTitle: '#ffffff',
    meadow: '#e8f1fb',
    meadowShadow: '#9fb7d4',
    mutedText: 'rgba(238, 246, 255, 0.78)',
    panelBorder: 'rgba(238, 246, 255, 0.2)',
    panelFill: 'rgba(24, 46, 78, 0.82)',
    text: 'rgba(255, 248, 232, 0.95)',
  },
  'timber-forest': {
    flowerCenter: '#7a5a3c',
    flowerGlow: 'rgba(168, 210, 236, 0.42)',
    flowerPetal: '#2f5d57',
    footerBg: '#e6eef4',
    footerBorder: 'rgba(30, 51, 70, 0.16)',
    footerFg: '#1e3346',
    footerLinkBg: 'rgba(250, 252, 255, 0.6)',
    footerMuted: 'rgba(30, 51, 70, 0.72)',
    footerPanelBg: 'rgba(250, 252, 255, 0.24)',
    heroMuted: 'rgba(30, 51, 70, 0.82)',
    heroText: '#1e3346',
    heroTitle: '#162838',
    meadow: '#eef4f9',
    meadowShadow: '#a9bfd2',
    mutedText: 'rgba(30, 51, 70, 0.74)',
    panelBorder: 'rgba(30, 51, 70, 0.14)',
    panelFill: 'rgba(250, 252, 255, 0.9)',
    text: '#1e3346',
  },
  antarctic: {
    flowerCenter: '#f2a65a',
    flowerGlow: 'rgba(126, 214, 235, 0.44)',
    flowerPetal: '#f4fbff',
    footerBg: '#dcecf4',
    footerBorder: 'rgba(15, 53, 80, 0.16)',
    footerFg: '#0f3550',
    footerLinkBg: 'rgba(244, 251, 255, 0.6)',
    footerMuted: 'rgba(15, 53, 80, 0.72)',
    footerPanelBg: 'rgba(244, 251, 255, 0.26)',
    heroMuted: 'rgba(15, 53, 80, 0.84)',
    heroText: '#0f3550',
    heroTitle: '#0a2a41',
    meadow: '#f4fbff',
    meadowShadow: '#0e4a6b',
    mutedText: 'rgba(15, 53, 80, 0.76)',
    panelBorder: 'rgba(15, 53, 80, 0.14)',
    panelFill: 'rgba(244, 251, 255, 0.9)',
    text: '#0f3550',
  },
  arctic: {
    flowerCenter: '#f2b25a',
    flowerGlow: 'rgba(252, 214, 170, 0.44)',
    flowerPetal: '#fff8ee',
    footerBg: '#efe4e6',
    footerBorder: 'rgba(46, 43, 74, 0.16)',
    footerFg: '#2e2b4a',
    footerLinkBg: 'rgba(252, 247, 244, 0.6)',
    footerMuted: 'rgba(46, 43, 74, 0.72)',
    footerPanelBg: 'rgba(252, 247, 244, 0.26)',
    heroMuted: 'rgba(46, 43, 74, 0.84)',
    heroText: '#2e2b4a',
    heroTitle: '#221f3a',
    meadow: '#f7f1ee',
    meadowShadow: '#2f5d6b',
    mutedText: 'rgba(46, 43, 74, 0.76)',
    panelBorder: 'rgba(46, 43, 74, 0.14)',
    panelFill: 'rgba(252, 247, 244, 0.9)',
    text: '#2e2b4a',
  },
  'snowy-park': {
    flowerCenter: '#f2c14e',
    flowerGlow: 'rgba(255, 214, 130, 0.44)',
    flowerPetal: '#f4f4ff',
    footerBg: '#1c2452',
    footerBorder: 'rgba(250, 244, 220, 0.2)',
    footerFg: 'rgba(250, 244, 220, 0.95)',
    footerLinkBg: 'rgba(250, 244, 220, 0.16)',
    footerMuted: 'rgba(250, 244, 220, 0.74)',
    footerPanelBg: 'rgba(14, 18, 52, 0.3)',
    heroMuted: 'rgba(240, 240, 255, 0.86)',
    heroText: '#f4f4ff',
    heroTitle: '#ffffff',
    meadow: '#dfe6fb',
    meadowShadow: '#8c97c9',
    mutedText: 'rgba(240, 240, 255, 0.78)',
    panelBorder: 'rgba(240, 240, 255, 0.2)',
    panelFill: 'rgba(28, 36, 82, 0.84)',
    text: 'rgba(250, 244, 220, 0.95)',
  },
  // A firelit room at dusk: plum walls, cream copy, the fire's amber for the accents.
  'cozy-christmas': {
    flowerCenter: '#f2c14e',
    flowerGlow: 'rgba(255, 190, 116, 0.44)',
    flowerPetal: '#d94a3d',
    footerBg: '#3a2233',
    footerBorder: 'rgba(255, 236, 208, 0.2)',
    footerFg: 'rgba(255, 244, 226, 0.95)',
    footerLinkBg: 'rgba(255, 236, 208, 0.16)',
    footerMuted: 'rgba(255, 244, 226, 0.74)',
    // Darker than the other night scenes: the footer sits over bookshelves and lit windows.
    footerPanelBg: 'rgba(38, 18, 30, 0.62)',
    heroMuted: 'rgba(255, 240, 222, 0.86)',
    heroText: '#fff4e2',
    heroTitle: '#fffaf0',
    meadow: '#8a5a40',
    meadowShadow: '#4f2e25',
    mutedText: 'rgba(255, 240, 222, 0.78)',
    panelBorder: 'rgba(255, 236, 208, 0.2)',
    panelFill: 'rgba(58, 32, 46, 0.86)',
    text: 'rgba(255, 244, 226, 0.95)',
  },
}

const getLoadingTokens = (sceneTone: SceneTone) =>
  menuSceneLoadingTokens[sceneTone as keyof typeof menuSceneLoadingTokens] ??
  menuSceneLoadingTokens[defaultMenuScene]

const createSceneTheme = (sceneTone: SceneTone): BakerySceneTheme => {
  const loadingTokens = getLoadingTokens(sceneTone)
  const sceneColor = sceneColorByTone[sceneTone]

  return {
    assets: {
      cloudSources: (menuHeroCloudsByScene[sceneTone] ?? []).map((cloud) => cloud.src),
      meadowSrc: menuHeroMeadowByScene[sceneTone],
      mobileMeadowSrc: menuHeroMobileMeadowByScene[sceneTone],
      mobileSkySrc: menuHeroMobileSkyByScene[sceneTone],
      skySrc: menuHeroSkyByScene[sceneTone],
      spawnableAccents: menuSpawnedAccentSourcesByScene[sceneTone],
    },
    color: {
      ...sceneColor,
      actionAura: menuSceneButtonAuraByScene[sceneTone],
      background: loadingTokens.background,
    },
    id: sceneTone,
    label: sceneLabelByTone[sceneTone],
    layout: {
      contentInset: bakeryPrimitiveTokens.space['6'],
      flowerRailHeight: 'clamp(4.5rem, 12vw, 8rem)',
      flowerSeam: menuHeroFlowerSeamByScene[sceneTone],
      heroCopyMaxWidth: '42rem',
      meadowHeight: 'clamp(8rem, 24vw, 16rem)',
      panelMinHeight: 'clamp(28rem, 58vw, 36rem)',
    },
    motion: {
      cloudDrift: bakeryPrimitiveTokens.motion.cloudDrift,
      decorativeBob: bakeryPrimitiveTokens.motion.flowerBob,
      sceneryTransition: bakeryPrimitiveTokens.motion.sceneryTransition,
    },
  }
}

export const bakerySceneThemes: Record<SceneTone, BakerySceneTheme> = {
  blossom: createSceneTheme('blossom'),
  classic: createSceneTheme('classic'),
  dawn: createSceneTheme('dawn'),
  'fairy-castle': createSceneTheme('fairy-castle'),
  moonlit: createSceneTheme('moonlit'),
  prehistoric: createSceneTheme('prehistoric'),
  undersea: createSceneTheme('undersea'),
  'under-tree': createSceneTheme('under-tree'),
  'santa-village': createSceneTheme('santa-village'),
  'timber-forest': createSceneTheme('timber-forest'),
  antarctic: createSceneTheme('antarctic'),
  arctic: createSceneTheme('arctic'),
  'snowy-park': createSceneTheme('snowy-park'),
  'cozy-christmas': createSceneTheme('cozy-christmas'),
}

export const bakeryComponentTokens: BakeryComponentTokens = {
  decorativeFlower: {
    meadow: {
      center: 'flowerCenter',
      petal: 'flowerPetal',
    },
    nav: {
      center: 'flowerCenter',
      petal: 'flowerPetal',
    },
  },
  footerSurface: {
    background: 'footerPanelBg',
    border: 'footerBorder',
    foreground: 'footerFg',
    linkBackground: 'footerLinkBg',
    muted: 'footerMuted',
  },
  sceneButton: {
    ghost: {
      background: 'bgSecondary',
      foreground: 'fg',
    },
    primary: {
      background: 'actionBg',
      foreground: 'actionFg',
    },
  },
}

export const bakeryThemeConfig: BakeryThemeConfig = {
  component: bakeryComponentTokens,
  darkColor: bakeryDarkColorTokens,
  id: 'baked-with-blessings',
  lightColor: bakeryLightColorTokens,
  primitive: bakeryPrimitiveTokens,
  scenes: bakerySceneThemes,
}

export const createBakeryThemeApi = (
  theme: BakeryThemeConfig,
  activeColorScheme: BakeryColorScheme,
  activeScene: SceneTone,
): BakeryTheme => {
  const scene = theme.scenes[activeScene] ?? theme.scenes[defaultMenuScene]

  return {
    ...theme,
    activeColorScheme,
    activeScene: scene.id,
    color: activeColorScheme === 'dark' ? theme.darkColor : theme.lightColor,
    scene,
  }
}
