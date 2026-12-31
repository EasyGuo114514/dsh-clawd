import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { greet, isGreeting, press, step, typing } from '../engine/clicks'
import {
  begin, betweenOf, dropOf, FRAME_MS, FRAMES_PER_TICK, hear, idleOf, isMoving, move, putsOffArriving, stillOf, tick,
  timekeeper, timeOf,
} from '../engine/motion'
import type { Live } from '../engine/motion'
import { nextArrival } from '../engine/arrivals'
import { deliver } from '../engine/post'
import { frame, HEIGHT, HELPER_WIDTH, JUMP, MOST_HELPERS, PER_COLUMN, PER_ROW, WIDTH } from '../engine/scenes'
import type { Part } from '../engine/scenes'
import { NOBODY } from '../engine/wardrobe'
import Wardrobe from './Wardrobe'
import { createTracker, DONE_MS } from './activity'
import type { ChatView, SessionView, Tracker } from './activity'
import { getSnapshot, lastArrival, lastRight, rememberArrival, rememberRight, forgetRight, subscribe } from './closet'
import {
  armDrag, beginDrag, clampRight, homeRight, HOLD_MS, INSET, moveDrag, paintedAt, releaseDrag, SCALE,
} from './placement'
import type { DragGesture } from './placement'

export { SCALE }

/** How far above the message box he stands. */
const GAP = 4
/** Breathing room between a held gesture timer and the threshold it serves. */
const TIMER_SLACK = 8

/** How many minis there is room for beside him in a box of this width, in CSS pixels. */
export const roomFor = (width: number): number =>
  Math.max(0, Math.min(MOST_HELPERS, Math.floor((width - 360) / (HELPER_WIDTH * SCALE))))

/**
 * Native controls always win the pixels they paint underneath him. His own
 * pixels are pointer-events:none, so real buttons, menus and inputs receive
 * the click naturally; this guard keeps his document-level gesture listener
 * from claiming a press that began on one of those controls. Passive message
 * text is deliberately not listed: that is where he usually floats.
 */
const FOREIGN_SURFACE = [
  'button', 'a[href]', 'input', 'textarea', 'select', 'label', 'summary', '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])', '[role="button"]', '[role="link"]', '[role="textbox"]',
  '[role="slider"]', '[role="switch"]', '[role="checkbox"]', '[role="radio"]', '[role="tab"]', '[role="menuitem"]',
  '[role="option"]', '[role="combobox"]', '[role="spinbutton"]', '[role="dialog"]', '[role="alertdialog"]',
  '[role="menu"]', '[role="listbox"]', '[role="tooltip"]', '[role="tablist"]', '[role="treeitem"]',
  '[data-composer-card]', '[data-clawd-wardrobe]',
].join(',')

/** Dock elements that paint their own control surface, as opposed to full-width rows that only arrange children. */
const DOCK_CONTROL = [
  'button', 'a[href]', 'input', 'textarea', 'select', 'summary', '[tabindex]:not([tabindex="-1"])',
  '[role="button"]', '[role="link"]', '[role="slider"]', '[role="switch"]', '[role="checkbox"]', '[role="radio"]',
  '[role="tab"]', '[role="menuitem"]', '[role="option"]', '[role="combobox"]', '[role="spinbutton"]',
].join(',')

type PointerLike = Pick<PointerEvent, 'clientX' | 'clientY' | 'target'>

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const draw = (live: Live, room: number, isStill: boolean): Part[] => {
  const shown = isStill && live.shown !== undefined ? { act: live.shown.act, t: 18 } : live.shown
  const helpers = isStill
    ? live.helpers.map(helper => ({ ...helper, age: 60, isBlinking: false, ...(helper.leaving !== undefined && { leaving: helper.cut === undefined ? JUMP : 3 }) }))
    : typing(live)
  greet(live, isStill)
  const between = isStill ? stillOf(live) : betweenOf(live)

  return frame(live.scene, isStill ? 18 : timeOf(live), live.computer, shown, { helpers, room }, dropOf(live), isStill ? undefined : idleOf(live), !isStill && live.lids.shut > 0, between)
}

type Props = {
  useSession: <T>(selector: (snapshot: SessionView) => T) => T
  useChat: <T>(selector: (snapshot: ChatView) => T) => T
}

/**
 * Draws Clawd on the top edge of the message box, in whatever he and his minis
 * are wearing. A short press waves, a right-click opens the wardrobe, and a
 * deliberate hold (at least 350 ms) followed by horizontal travel drags his
 * whole row along the box edge. His pixels never take pointer events: the
 * document-level gesture only takes over on painted pixels that are not also
 * DSH controls or another plugin's UI, so interjection send, stop, queue rows,
 * the composer and third-party buttons stay fully clickable.
 */
const Clawd = ({ useSession, useChat }: Props) => {
  const session = useSession(snapshot => snapshot)
  const chat = useChat(snapshot => snapshot)

  const tracker = useRef<Tracker>()
  if (tracker.current === undefined) tracker.current = createTracker()

  // The timer only wakes him when a response that ended well is over, so that the celebration gives way to standing about.
  const [nudge, setNudge] = useState(0)
  const doing = useMemo(() => tracker.current!.update(session, chat, Date.now()), [session, chat, nudge])

  const closet = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const everyone = closet.outfit

  // The way he turns up, once when he first appears in this session; the next time it is another.
  const arrival = useRef<number>()
  if (arrival.current === undefined) {
    arrival.current = nextArrival(lastArrival())
    rememberArrival(arrival.current)
  }

  const live = useRef<Live>()
  if (live.current === undefined) live.current = begin(doing, everyone, arrival.current)

  // He hears every change after the first; `begin` already took the first one in.
  useEffect(() => {
    hear(live.current!, doing)
  }, [doing])

  // What he and his minis are wearing, from the wardrobe or from what was kept.
  useEffect(() => {
    if (live.current !== undefined) live.current.wants = everyone
  }, [everyone])

  useEffect(() => {
    if (doing.act !== 'done') return
    const timer = setTimeout(() => setNudge(value => value + 1), DONE_MS + 50)
    return () => clearTimeout(timer)
  }, [doing.act, session, chat])

  const [room, setRoom] = useState(0)
  const [boxWidth, setBoxWidth] = useState(0)
  const [clearance, setClearance] = useState(0)
  const [right, setRight] = useState<number>(() => lastRight() ?? INSET)
  const [isWardrobeOpen, setWardrobeOpen] = useState(false)
  const closeWardrobe = useCallback(() => setWardrobeOpen(false), [])
  const stage = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const roomRef = useRef(room)
  roomRef.current = room
  // The strokes live outside React: animation frames paint one canvas in place instead of re-rendering a DOM node
  // for every pixel. This keeps a greeting or a busy desk from forcing style and layout work on the whole composer.
  const partsRef = useRef<Part[]>([])
  const drawnRef = useRef('')
  const boxWidthRef = useRef(boxWidth)
  boxWidthRef.current = boxWidth
  const gestureRef = useRef<DragGesture | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  const paint = useCallback((isStill: boolean): void => {
    const current = live.current
    if (current === undefined) return
    const next = draw(current, roomRef.current, isStill)
    const key = JSON.stringify(next)
    if (key === drawnRef.current) return
    drawnRef.current = key
    partsRef.current = next
    const canvas = canvasRef.current
    const brush = canvas?.getContext('2d')
    if (canvas === null || canvas === undefined || brush === null || brush === undefined) return
    const across = (WIDTH + roomRef.current * HELPER_WIDTH) * SCALE
    const down = HEIGHT * SCALE
    // Render whole pixels above 100% display scaling too. Without this a canvas bitmap is stretched by the
    // compositor on HiDPI Windows and the pixel art turns soft; rounding up keeps every art pixel an integer square.
    const density = Math.max(1, Math.ceil(window.devicePixelRatio || 1))
    if (canvas.width !== across * density || canvas.height !== down * density) {
      canvas.width = across * density
      canvas.height = down * density
      canvas.style.width = `${across}px`
      canvas.style.height = `${down}px`
    }
    brush.setTransform(density, 0, 0, density, 0, 0)
    brush.clearRect(0, 0, across, down)
    for (const [x, y, across, down, color] of next) {
      brush.fillStyle = color
      brush.fillRect(x * SCALE, y * SCALE, across * SCALE, down * SCALE)
    }
  }, [])

  const renderedWidth = (WIDTH + room * HELPER_WIDTH) * SCALE
  const shownRight = boxWidth > 0 ? clampRight(right, boxWidth, renderedWidth) : right
  const rightRef = useRef(shownRight)
  rightRef.current = shownRight

  // Measure the real overlay (the stage's wrapper is display:contents), the room available for minis, and how much
  // height other composer plugins (queue rows, toggles, toolbars) occupy above the input card.
  useEffect(() => {
    const box = stage.current
    if (box === null) return
    const anchor = box.closest('[data-composer-overlay]') ?? box.parentElement
    const card = anchor?.closest('[data-composer-card]') ?? null
    let stack: HTMLElement | null = null
    for (let one = card?.parentElement ?? null; one !== null; one = one.parentElement) {
      if (one.matches('[class*="composerStack"]')) {
        stack = one
        break
      }
    }
    const measure = (): void => {
      const nextWidth = anchor?.clientWidth ?? 0
      const nextRoom = roomFor(nextWidth > 0 ? nextWidth : window.innerWidth)
      setRoom(previous => previous === nextRoom ? previous : nextRoom)
      setBoxWidth(previous => previous === nextWidth ? previous : nextWidth)

      let nextClearance = 0
      if (stack !== null && card !== null) {
        const cardRect = card.getBoundingClientRect()
        let occupiedTop = cardRect.top
        // Only DSH's public input dock contains controls that sit above the message box. Walking the whole
        // composer stack also finds the welcome title, the message list and Clawd's own pixels; measuring those
        // makes him climb a little higher on every resize (his moving pixels keep shrinking the measured top).
        const dock = stack.querySelector<HTMLElement>('[data-slot="conversation.input.dock"]')
        if (dock !== null) {
          // The dock is the only place where controls actually sit above the card. The welcome title and
          // workspace picker live elsewhere in the stack and must not push him up. A dock row may span the
          // full composer while its visible controls are centred or right-aligned, so judge the painted
          // controls themselves against his body, not the transparent row wrapper.
          const boxRect = box.getBoundingClientRect()
          const bodyLeft = boxRect.right - WIDTH * SCALE
          for (const child of dock.querySelectorAll<HTMLElement>('*')) {
            if (child === box || box.contains(child) || child.contains(box)) continue
            const rect = child.getBoundingClientRect()
            if (rect.width === 0 || rect.height === 0 || rect.top >= cardRect.top) continue
            if (rect.right <= bodyLeft || rect.left >= boxRect.right) continue
            const hasOwnText = [...child.childNodes].some(node => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '')
            const hasBoxedChild = [...child.children].some(one => {
              const inner = one.getBoundingClientRect()
              return inner.width > 0 && inner.height > 0
            })
            if (!hasOwnText && hasBoxedChild && !child.matches(DOCK_CONTROL)) continue
            occupiedTop = Math.min(occupiedTop, rect.top)
          }
        }
        const raw = Math.max(0, cardRect.top - occupiedTop)
        // Never trade away the last visible pixels above the viewport just to clear a very tall stack.
        const ceiling = Math.max(0, cardRect.top - GAP - HEIGHT * SCALE - 8)
        nextClearance = Math.round(Math.min(raw, ceiling))
      }
      setClearance(previous => previous === nextClearance ? previous : nextClearance)
    }

    measure()
    // A new session mounts its header, messages and toolbar in several mutations. Coalesce all observer and
    // resize notifications into one measurement on the next frame instead of forcing layouts for each one.
    let scheduled = 0
    const schedule = (): void => {
      if (scheduled !== 0) return
      scheduled = window.requestAnimationFrame(() => {
        scheduled = 0
        measure()
      })
    }
    window.addEventListener('resize', schedule)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : undefined
    if (observer !== undefined) {
      if (anchor !== null && anchor !== undefined) observer.observe(anchor)
      if (card !== null) observer.observe(card)
      if (stack !== null) observer.observe(stack)
    }
    return () => {
      window.removeEventListener('resize', schedule)
      if (scheduled !== 0) window.cancelAnimationFrame(scheduled)
      observer?.disconnect()
    }
  }, [])

  // A different room changes the canvas dimensions (which clears it), so repaint without waiting for the next frame.
  useEffect(() => {
    paint(prefersReducedMotion())
  }, [room, paint])

  // One frame after another: the same engine the Claude desktop version drives, at the same pace.
  useEffect(() => {
    const current = live.current!
    let frames = FRAMES_PER_TICK - 1
    let timer: number | undefined
    let stopped = false
    const isOnTime = timekeeper(performance.now())

    paint(prefersReducedMotion())
    const arm = (delay: number): void => {
      timer = window.setTimeout(beat, delay)
    }
    const beat = (): void => {
      if (stopped) return
      const isLate = !isOnTime(performance.now())
      if (isLate && putsOffArriving(current)) return arm(FRAME_MS)
      const isStill = prefersReducedMotion()
      const isMiddle = frames > 0
      // He only passes the time while there is someone to see it, and motion is welcome.
      if (!isMiddle) tick(current, document.hasFocus() && !isStill)
      // At rest the middle frames had nothing to advance. Sleep through them and wake for the next tick, instead of
      // spending thirty callbacks a second on a character who is only breathing.
      if (isMiddle && !isLate && !isMoving(current) && !isGreeting(current)) {
        const remaining = FRAME_MS * frames
        frames = 0
        return arm(remaining)
      }
      deliver(current, roomRef.current, isStill)
      move(current, roomRef.current, isStill)
      step(current, isStill)
      if (isLate) {
        frames = isMiddle ? frames - 1 : FRAMES_PER_TICK - 1
        return arm(FRAME_MS)
      }
      // Between ticks there is only something new to draw while someone is on the move.
      if (!isMiddle || isMoving(current) || isGreeting(current)) paint(isStill)
      if (isMiddle) {
        frames -= 1
        return arm(FRAME_MS)
      }
      if (isMoving(current) || isGreeting(current)) {
        frames = FRAMES_PER_TICK - 1
        return arm(FRAME_MS)
      }
      return arm(FRAME_MS * FRAMES_PER_TICK)
    }
    arm(FRAME_MS)

    return () => {
      stopped = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [paint])

  /** Is this point on Clawd's own painted body, with no native control or other plugin UI underneath? */
  const claimable = useCallback((event: PointerLike): boolean => {
    const box = stage.current
    if (box === null || partsRef.current.length === 0) return false
    const target = event.target instanceof Element ? event.target : null
    if (target !== null && target.closest('[data-busy-clawd],[data-clawd-wardrobe]') === null && target.closest(FOREIGN_SURFACE) !== null) return false
    const rect = box.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return false
    return paintedAt(partsRef.current, x, y, roomRef.current * HELPER_WIDTH * SCALE)
  }, [])

  // The whole gesture lives on the document, not on pixel divs. That keeps every Clawd pixel transparent to hit
  // testing while still allowing only a deliberately held horizontal drag to move him.
  useEffect(() => {
    const maxRight = (): number => Math.max(0, boxWidthRef.current - (WIDTH + roomRef.current * HELPER_WIDTH) * SCALE)

    const clearTimer = (): void => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current)
        timerRef.current = undefined
      }
    }

    const releaseCapture = (gesture: DragGesture): void => {
      try {
        if (stage.current?.hasPointerCapture(gesture.pointerId) === true) stage.current.releasePointerCapture(gesture.pointerId)
      } catch {
        // The pointer may already be gone (window blur, removed window); document listeners still clean up.
      }
    }

    const cancel = (): void => {
      const gesture = gestureRef.current
      if (gesture === null) return
      clearTimer()
      gestureRef.current = null
      releaseCapture(gesture)
    }

    const greetAt = (current: Live, event: PointerLike, button: 'left' | 'right', open: () => void): void => {
      const box = stage.current
      if (box === null) return
      const rect = box.getBoundingClientRect()
      press(
        current,
        roomRef.current,
        {
          type: 'down',
          button,
          x: 0,
          y: 0,
          fine: {
            x: (event.clientX - rect.left) / SCALE / PER_COLUMN,
            y: (event.clientY - rect.top) / SCALE / PER_ROW,
          },
        },
        () => draw(current, roomRef.current, prefersReducedMotion()),
        open,
      )
    }

    const scheduleArm = (delay: number): void => {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = undefined
        const waiting = gestureRef.current
        if (waiting === null) return
        const next = armDrag(waiting, performance.now())
        if (next.phase === waiting.phase) {
          scheduleArm(Math.max(1, HOLD_MS - (performance.now() - waiting.at) + TIMER_SLACK))
          return
        }
        gestureRef.current = next
      }, Math.max(0, delay))
    }

    const onDown = (event: PointerEvent): void => {
      if (!event.isPrimary || (event.button !== 0 && event.button !== 2) || !claimable(event)) return
      const current = live.current
      if (current === undefined) return
      if (event.button === 2) {
        event.preventDefault()
        greetAt(current, event, 'right', () => setWardrobeOpen(true))
        return
      }
      event.preventDefault()
      const started = beginDrag(event.pointerId, event.clientX, event.clientY, rightRef.current, performance.now())
      gestureRef.current = started
      try {
        stage.current?.setPointerCapture(event.pointerId)
      } catch {
        // Document-level move/up listeners below are enough when capture is unavailable.
      }
      scheduleArm(HOLD_MS + TIMER_SLACK)
    }

    const onMove = (event: PointerEvent): void => {
      const gesture = gestureRef.current
      if (gesture === null || event.pointerId !== gesture.pointerId) return
      const next = moveDrag(gesture, event.clientX, event.clientY, maxRight(), performance.now())
      if (next === null) {
        cancel()
        return
      }
      gestureRef.current = next
      if (next.phase !== 'dragging') return
      if (event.cancelable) event.preventDefault()
      if (next.right !== rightRef.current) {
        rightRef.current = next.right
        setRight(next.right)
      }
    }

    const onUp = (event: PointerEvent): void => {
      const gesture = gestureRef.current
      if (gesture === null || event.pointerId !== gesture.pointerId) return
      clearTimer()
      gestureRef.current = null
      releaseCapture(gesture)
      if (event.type === 'pointercancel') return
      const result = releaseDrag(gesture, event.clientX, event.clientY, maxRight(), performance.now())
      if (result.kind === 'drop') {
        rightRef.current = result.right
        setRight(result.right)
        rememberRight(result.right)
        if (event.cancelable) event.preventDefault()
      } else if (result.kind === 'tap') {
        const current = live.current
        if (current !== undefined) greetAt(current, event, 'left', () => undefined)
      }
    }

    const onContext = (event: MouseEvent): void => {
      if (!claimable(event)) return
      event.preventDefault()
      event.stopPropagation()
    }

    const onBlur = (): void => cancel()

    document.addEventListener('pointerdown', onDown, { capture: true, passive: false })
    document.addEventListener('pointermove', onMove, { capture: true, passive: false })
    document.addEventListener('pointerup', onUp, true)
    document.addEventListener('pointercancel', onUp, true)
    document.addEventListener('contextmenu', onContext, true)
    window.addEventListener('blur', onBlur)

    return () => {
      clearTimer()
      const gesture = gestureRef.current
      gestureRef.current = null
      if (gesture !== null) releaseCapture(gesture)
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointermove', onMove, true)
      document.removeEventListener('pointerup', onUp, true)
      document.removeEventListener('pointercancel', onUp, true)
      document.removeEventListener('contextmenu', onContext, true)
      window.removeEventListener('blur', onBlur)
    }
  }, [claimable])

  const resetPosition = useCallback((): void => {
    rightRef.current = INSET
    setRight(INSET)
    forgetRight()
  }, [])

  const width = WIDTH + room * HELPER_WIDTH
  const home = homeRight(boxWidth, renderedWidth)
  const isMoved = Math.abs(shownRight - home) > 0.5

  return (
    <>
      <div
        ref={stage}
        data-busy-clawd=""
        data-clawd-right={Math.round(shownRight)}
        data-clawd-clearance={clearance}
        style={{
          position: 'absolute',
          right: shownRight,
          bottom: `calc(100% + ${GAP + clearance}px)`,
          width: width * SCALE,
          height: HEIGHT * SCALE,
          overflow: 'hidden',
          pointerEvents: 'none',
          userSelect: 'none',
          zIndex: 1,
        }}
      >
        <canvas ref={canvasRef} width={width * SCALE} height={HEIGHT * SCALE} aria-hidden="true" style={{ display: 'block' }} />
      </div>
      {isWardrobeOpen && (
        <Wardrobe
          onClose={closeWardrobe}
          right={shownRight}
          stageWidth={renderedWidth}
          clearance={clearance}
          anchorWidth={boxWidth}
          isMoved={isMoved}
          onReset={resetPosition}
          ownsPointer={claimable}
        />
      )}
    </>
  )
}

export default Clawd
