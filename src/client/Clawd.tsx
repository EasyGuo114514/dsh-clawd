import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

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
import { getSnapshot, lastArrival, rememberArrival, subscribe } from './closet'

/** Each of his own pixels is drawn as this many CSS pixels, both across and down. */
export const SCALE = 2
/** How far above the message box he stands. */
const GAP = 4
/** How far he keeps from the right edge of the message box. */
const INSET = 24

/** How many minis there is room for beside him in a box of this width, in CSS pixels. */
export const roomFor = (width: number): number =>
  Math.max(0, Math.min(MOST_HELPERS, Math.floor((width - 360) / (HELPER_WIDTH * SCALE))))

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
 * Draws Clawd on the top edge of the message box, in whatever he and his minis are wearing, and opens his wardrobe on a
 * right-click. The stage takes no pointer events, so only his painted pixels do; the rest of the space above the box
 * stays free. His state lives here, beside the animation engine's own progress.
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
  const [parts, setParts] = useState<Part[]>([])
  const [isWardrobeOpen, setWardrobeOpen] = useState(false)
  const closeWardrobe = useCallback(() => setWardrobeOpen(false), [])
  const stage = useRef<HTMLDivElement>(null)
  const roomRef = useRef(room)
  roomRef.current = room

  // Narrow boxes show fewer minis.
  useEffect(() => {
    const anchor = stage.current?.parentElement ?? null
    const measure = (): void => setRoom(roomFor(anchor?.clientWidth ?? window.innerWidth))
    measure()
    window.addEventListener('resize', measure)
    const observer = typeof ResizeObserver === 'function' && anchor !== null ? new ResizeObserver(measure) : undefined
    if (observer !== undefined && anchor !== null) observer.observe(anchor)
    return () => {
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [])

  // One frame after another: the same engine the Claude desktop version drives, at the same pace.
  useEffect(() => {
    const current = live.current!
    let drawn = ''
    let frames = 0
    const isOnTime = timekeeper(performance.now())

    const paint = (isStill: boolean): void => {
      const next = draw(current, roomRef.current, isStill)
      const key = JSON.stringify(next)
      if (key === drawn) return
      drawn = key
      setParts(next)
    }

    paint(prefersReducedMotion())
    const timer = setInterval(() => {
      const isLate = !isOnTime(performance.now())
      if (isLate && putsOffArriving(current)) return
      frames = (frames + 1) % FRAMES_PER_TICK
      const isStill = prefersReducedMotion()
      // He only passes the time while there is someone to see it, and motion is welcome.
      if (frames === 0) tick(current, document.hasFocus() && !isStill)
      deliver(current, roomRef.current, isStill)
      move(current, roomRef.current, isStill)
      step(current, isStill)
      if (isLate) return
      // Between ticks there is only something new to draw while someone is on the move.
      if (frames !== 0 && !isMoving(current) && !isGreeting(current)) return
      paint(isStill)
    }, FRAME_MS)

    return () => clearInterval(timer)
  }, [])

  // A click only counts where he is painted, and his own press handling works in columns and rows of the picture.
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const current = live.current
    const box = stage.current
    if (current === undefined || box === null || (event.button !== 0 && event.button !== 2)) return
    const rect = box.getBoundingClientRect()
    press(
      current,
      roomRef.current,
      {
        type: 'down',
        button: event.button === 2 ? 'right' : 'left',
        x: 0,
        y: 0,
        fine: {
          x: (event.clientX - rect.left) / SCALE / PER_COLUMN,
          y: (event.clientY - rect.top) / SCALE / PER_ROW,
        },
      },
      () => draw(current, roomRef.current, prefersReducedMotion()),
      () => setWardrobeOpen(true),
    )
  }

  const width = WIDTH + room * HELPER_WIDTH

  return (
    <>
      <div
        ref={stage}
        data-busy-clawd=""
        style={{
          position: 'absolute',
          right: INSET,
          bottom: `calc(100% + ${GAP}px)`,
          width: width * SCALE,
          height: HEIGHT * SCALE,
          overflow: 'hidden',
          pointerEvents: 'none',
          userSelect: 'none',
          zIndex: 1,
        }}
        onContextMenu={event => event.preventDefault()}
      >
        {parts.map(([x, y, across, down, color], index) => (
          <div
            key={index}
            style={{
              position: 'absolute',
              left: x * SCALE,
              top: y * SCALE,
              width: across * SCALE,
              height: down * SCALE,
              backgroundColor: color,
              pointerEvents: 'auto',
            }}
            onPointerDown={onPointerDown}
          />
        ))}
      </div>
      {isWardrobeOpen && <Wardrobe onClose={closeWardrobe} />}
    </>
  )
}

export default Clawd
