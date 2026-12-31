import { HEIGHT } from '../engine/scenes'

/**
 * Where Clawd may live in the composer overlay, and when a press on him may
 * turn into a drag. Pure functions on purpose: the thresholds are behaviour,
 * not styling, and belong in the unit tests beside the wardrobe ones.
 */

/** CSS pixels from the overlay's right edge when no position has been saved. */
export const INSET = 24
/** The stage draws each engine pixel at this multiple. */
export const SCALE = 2
/** A press shorter than this is never a drag, even if the pointer wobbles. */
export const HOLD_MS = 350
/** Before arming, moving farther than this cancels the press (it was a scroll). */
export const CANCEL_SLOP = 3
/** After arming, horizontal travel must pass this before Clawd moves. */
export const MOVE_SLOP = 6

export type DragPhase = 'waiting' | 'armed' | 'dragging'

export interface DragGesture {
  readonly pointerId: number
  readonly startX: number
  readonly startY: number
  /** CSS `right` offset the drag started from. */
  readonly startRight: number
  /** Monotonic time (ms) the pointer went down. */
  readonly at: number
  readonly phase: DragPhase
  readonly right: number
}

export const clampRight = (right: number, boxWidth: number, stageWidth: number): number => {
  const max = Math.max(0, boxWidth - stageWidth)
  return Math.min(max, Math.max(0, right))
}

/** The resting place: the saved inset, clamped when the composer is narrow. */
export const homeRight = (boxWidth: number, stageWidth: number): number =>
  clampRight(INSET, boxWidth, stageWidth)

/** The callers below already know the drag's largest allowed `right` offset. */
const within = (right: number, maxRight: number): number => Math.min(Math.max(0, maxRight), Math.max(0, right))

export const beginDrag = (
  pointerId: number,
  x: number,
  y: number,
  startRight: number,
  at: number,
): DragGesture => ({
  pointerId,
  startX: x,
  startY: y,
  startRight,
  at,
  phase: 'waiting',
  right: startRight,
})

/** A timer that fires a fraction late must not leave the held press unarmed. */
const settle = (gesture: DragGesture, now: number): DragGesture =>
  gesture.phase === 'waiting' && now - gesture.at >= HOLD_MS
    ? { ...gesture, phase: 'armed' }
    : gesture

/** Slightly late timer callbacks are harmless; an early one does not arm yet. */
export const armDrag = (gesture: DragGesture, now: number): DragGesture =>
  gesture.phase === 'waiting' && now - gesture.at >= HOLD_MS
    ? { ...gesture, phase: 'armed' }
    : gesture

/**
 * Feed a pointer move to the gesture. Returns `null` when the press is no
 * longer a candidate (it moved enough to be a scroll or a cancelled press).
 */
export const moveDrag = (
  gesture: DragGesture,
  x: number,
  y: number,
  maxRight: number,
  now: number,
): DragGesture | null => {
  const current = settle(gesture, now)
  const dx = x - current.startX
  const dy = y - current.startY
  if (current.phase === 'waiting') {
    return Math.hypot(dx, dy) > CANCEL_SLOP ? null : current
  }
  if (current.phase === 'armed') {
    if (Math.abs(dx) <= MOVE_SLOP || Math.abs(dx) <= Math.abs(dy)) return current
    return { ...current, phase: 'dragging', right: within(current.startRight - dx, maxRight) }
  }
  return { ...current, right: within(current.startRight - dx, maxRight) }
}

export type DragRelease =
  | { readonly kind: 'tap'; readonly right: number }
  | { readonly kind: 'idle'; readonly right: number }
  | { readonly kind: 'drop'; readonly right: number }

/**
 * End the press. Only a waiting, barely moved, short release is a tap (the
 * wave). A held press that never travelled horizontally is just idle; a
 * horizontal drag keeps the clamped position so it can be remembered.
 */
export const releaseDrag = (
  gesture: DragGesture,
  x: number,
  y: number,
  maxRight: number,
  now: number,
): DragRelease => {
  const current = settle(gesture, now)
  const dx = x - current.startX
  const dy = y - current.startY
  if (current.phase === 'waiting') {
    return Math.hypot(dx, dy) <= CANCEL_SLOP
      ? { kind: 'tap', right: current.startRight }
      : { kind: 'idle', right: current.startRight }
  }
  if (current.phase === 'armed') {
    if (Math.abs(dx) > MOVE_SLOP && Math.abs(dx) > Math.abs(dy)) {
      return { kind: 'drop', right: within(current.startRight - dx, maxRight) }
    }
    return { kind: 'idle', right: current.startRight }
  }
  return { kind: 'drop', right: within(current.startRight - dx, maxRight) }
}

/**
 * Did a drawn engine pixel cover this CSS point? Each pixel rectangle is
 * `[left, top, width, height]` in engine units. `fromX` is where the main
 * Clawd's body begins; mini helpers to his left are drawn but not draggable.
 */
export const paintedAt = (
  parts: readonly (readonly [number, number, number, number])[],
  cssX: number,
  cssY: number,
  fromX = 0,
): boolean =>
  parts.some(([left, top, width, height]) => {
    const x = left * SCALE
    const y = top * SCALE
    return (
      cssX >= Math.max(x, fromX)
      && cssX < x + width * SCALE
      && cssY >= y
      && cssY < y + height * SCALE
    )
  })

/** Wardrobe geometry. Kept here with the other layout rules so it can be checked without a browser. */
export const PANEL_EDGE = 8
export const PANEL_GAP = 4
export const PANEL_MAX_WIDTH = 620
export const PANEL_MAX_HEIGHT = 560
export const PANEL_SIDE_MIN_WIDTH = 360
export const PANEL_MIN_READABLE_HEIGHT = 360

export interface PanelPlacement {
  right: number
  width: number
  bottomOffset: number
}

/**
 * Prefer a side panel when the composer column leaves room on the right. Otherwise sit above the composer, clearing
 * Clawd and anything else the composer stack puts there (queue rows, other plugins).
 */
export const placePanel = (right: number, stageWidth: number, clearance: number, anchorWidth: number): PanelPlacement => {
  const sideRight = right + stageWidth + 16
  const sideWidth = Math.max(0, Math.min(PANEL_MAX_WIDTH, anchorWidth - sideRight - PANEL_EDGE))
  if (sideWidth >= PANEL_SIDE_MIN_WIDTH) return { right: sideRight, width: sideWidth, bottomOffset: PANEL_GAP }

  const width = Math.max(0, Math.min(PANEL_MAX_WIDTH, anchorWidth - PANEL_EDGE * 2))
  const maxRight = Math.max(PANEL_EDGE, anchorWidth - width - PANEL_EDGE)
  const clampedRight = Math.min(maxRight, Math.max(PANEL_EDGE, right))
  const bottomOffset = PANEL_GAP + clearance + HEIGHT * SCALE + 12
  return { right: clampedRight, width, bottomOffset }
}

export interface PanelBox {
  position: 'absolute' | 'fixed'
  right: number
  width: number
  maxHeight: number
  bottom?: string
  top?: number
}

/**
 * Where the wardrobe's box actually goes. Normally it floats directly above Clawd, below the host's top chrome.
 * On the new-session hero (and in short windows) the centred composer leaves too little room above him; squeezing the
 * wardrobe there hides its tabs. In that case it becomes a viewport dialog: full readable height, same right edge,
 * inside the margins, above the host chrome. It is transient and Escape or a click elsewhere dismisses it.
 */
export const placeWardrobe = (
  layout: PanelPlacement,
  anchor: { top: number; right: number },
  viewport: { width: number; height: number },
  ceiling: number,
): PanelBox => {
  const available = Math.floor(anchor.top - layout.bottomOffset - ceiling)
  if (available >= PANEL_MIN_READABLE_HEIGHT) {
    return {
      position: 'absolute',
      right: layout.right,
      width: layout.width,
      bottom: `calc(100% + ${layout.bottomOffset}px)`,
      maxHeight: Math.min(PANEL_MAX_HEIGHT, available),
    }
  }

  const top = Math.max(0, Math.min(Math.floor(ceiling), Math.max(0, viewport.height - PANEL_EDGE)))
  const right = Math.max(PANEL_EDGE, viewport.width - (anchor.right - layout.right))
  return {
    position: 'fixed',
    right,
    top,
    width: layout.width,
    maxHeight: Math.min(PANEL_MAX_HEIGHT, Math.max(180, Math.floor(viewport.height - top - PANEL_EDGE))),
  }
}
