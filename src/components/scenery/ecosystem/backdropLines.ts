import type { SceneTone } from '../menuHeroScenery'

// Where the ground and the water surface are painted in a full-scene backdrop, in the
// backdrop's own SVG coordinates. Land scenes have no water, so `surfaceY` equals `floorY`.
type BackdropLines = { floorY: number; height: number; surfaceY: number; width: number }

type Backdrop = {
  desktop: BackdropLines
  /**
   * Which part of the painting survives when the scene is too short to show all of it (a
   * phone with its browser bars showing): 0 keeps the top edge, 1 keeps the bottom edge.
   * The page's CSS must agree: `object-position: center <focus as a percentage>`.
   */
  focus: number
  mobile: BackdropLines
}

const landDesktopBackdrop: BackdropLines = { floorY: 500, height: 600, surfaceY: 500, width: 1200 }
const landMobileBackdrop: BackdropLines = { floorY: 745, height: 860, surfaceY: 745, width: 430 }
// Everything happens on the ground, so a short screen loses sky, never the ground.
const winterLandBackdrop: Backdrop = {
  desktop: landDesktopBackdrop,
  focus: 1,
  mobile: landMobileBackdrop,
}

const backdropByScene: Partial<Record<SceneTone, Backdrop>> = {
  // The waterline and the sea floor both matter, so a short screen loses a little of each end.
  antarctic: {
    desktop: { floorY: 545, height: 600, surfaceY: 250, width: 1200 },
    focus: 0.55,
    mobile: { floorY: 770, height: 860, surfaceY: 330, width: 430 },
  },
  // The sea floor is painted a little higher than Antarctica's, so the walruses rooting on
  // it stay clear of the product pill and arrows along the bottom of the hero.
  arctic: {
    desktop: { floorY: 515, height: 600, surfaceY: 250, width: 1200 },
    focus: 0.55,
    mobile: { floorY: 700, height: 860, surfaceY: 330, width: 430 },
  },
  // Cozy Christmas is a room: the walk line runs along the floorboards in front of the
  // furniture, and a short screen loses ceiling, never the floor.
  'cozy-christmas': {
    desktop: { floorY: 500, height: 600, surfaceY: 500, width: 1200 },
    focus: 1,
    mobile: { floorY: 745, height: 860, surfaceY: 745, width: 430 },
  },
  'santa-village': winterLandBackdrop,
  'snowy-park': winterLandBackdrop,
  'timber-forest': winterLandBackdrop,
  undersea: {
    desktop: { floorY: 520, height: 600, surfaceY: 95, width: 1200 },
    focus: 0,
    mobile: { floorY: 760, height: 860, surfaceY: 150, width: 430 },
  },
}

type Box = { height: number; width: number }

/**
 * Which part of a scenery's painting is kept when it is cropped top and bottom, as the
 * `object-position` the pages use: 0 is the top edge, 1 the bottom. A scenery with no entry
 * here is centred.
 */
export const backdropFocus = (scene: SceneTone) => backdropByScene[scene]?.focus ?? 0.5

/**
 * How a scene's backdrop painting sits in a box it fills (`object-fit: cover`, centred
 * sideways): its scale, and where the painting's top-left corner lands, in pixels. A point
 * painted at (x, y) is on screen at (`left + x * scale`, `top + y * scale`). Returns null for
 * a scenery whose backdrop is not one full painting.
 */
export const backdropFrame = (scene: SceneTone, box: Box) => {
  const backdrop = backdropByScene[scene]

  if (!backdrop || box.width <= 0 || box.height <= 0) {
    return null
  }

  // The pages swap to the phone painting under 768px; the scene is as wide as the page.
  const mobile =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : box.width < 768
  const lines = mobile ? backdrop.mobile : backdrop.desktop
  const scale = Math.max(box.width / lines.width, box.height / lines.height)

  return {
    left: (box.width - lines.width * scale) / 2,
    lines,
    mobile,
    scale,
    top: (box.height - lines.height * scale) * backdrop.focus,
  }
}

/**
 * The painted ground line and water surface of a scene, in pixels from the top of a box the
 * backdrop fills. Returns null for a scenery whose backdrop is not one full painting.
 */
export const sceneBackdropLines = (scene: SceneTone, box: Box) => {
  const frame = backdropFrame(scene, box)

  if (!frame) {
    return null
  }

  // Never let a line fall off the bottom of the scene, however short the screen is.
  const lowest = box.height - 6
  const groundY = Math.min(frame.top + frame.lines.floorY * frame.scale, lowest)

  return {
    groundY,
    hasWater: frame.lines.surfaceY < frame.lines.floorY,
    waterY: Math.min(Math.max(0, frame.top + frame.lines.surfaceY * frame.scale), groundY),
  }
}
