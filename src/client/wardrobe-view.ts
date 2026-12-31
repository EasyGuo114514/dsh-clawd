import { CREWS } from '../engine/crews'
import { ownHat, worn } from '../engine/minis'
import { BLUE, body, CLAY, eyes, GOLD, GREEN, INK, LEFT, legs, paint, pick, r, RED, stub } from '../engine/pixels'
import type { Part } from '../engine/pixels'
import { dress, sew, WARDROBE } from '../engine/wardrobe'
import type { Everyone, Look, Shown } from '../types'
import { zhCrew, zhItem } from './zh'

/**
 * What his wardrobe shows: the whole team as it is now, and everything there is to put on, for all of them or for the
 * one who is selected. Ported from the Claude desktop version; the drawing is the same.
 */

export const NOBODY: Everyone = { him: {}, minis: [{}, {}, {}, {}, {}] }

type Slot = keyof Look
/** Every single thing by slot, in the order it hangs in. */
export const RACKS: { readonly [slot in Slot]-?: { readonly [id: string]: { readonly name: string } } } = WARDROBE
const SLOTS = ['hat', 'clothes', 'accessory'] as const
/** What there is of a look. Something kept by another version may not be there any more. */
export const partsOf = (look: Look): { slot: Slot; id: string; name: string }[] =>
  SLOTS.flatMap(slot => {
    const id = look[slot] ?? ''
    const thing = Object.hasOwn(RACKS[slot], id) ? RACKS[slot][id] : undefined

    return thing === undefined ? [] : [{ slot, id, name: zhItem(slot, id, thing.name) }]
  })
export const namesOf = (look: Look): string[] => partsOf(look).map(({ name }) => name)
/** The same for two that are the same, whatever order they were put on in. */
export const idOf = (look: Look): string => SLOTS.map(slot => look[slot] ?? '').join('.')
export const idOfAll = ({ him, minis }: Everyone): string => [him, ...minis].map(idOf).join('/')
export const NOTHING = idOf({})

/** Who is being dressed: him, or the mini with this number, from 1. */
export const lookOf = ({ him, minis }: Everyone, who: number): Look => (who === 0 ? him : (minis[who - 1] ?? {}))
export const SEATS = [0, 1, 2, 3, 4, 5]
export const titleOf = (who: number): string => (who === 0 ? 'Clawd' : `小 Clawd ${who}`)
export const withLook = ({ him, minis }: Everyone, who: number, look: Look): Everyone => {
  const [a, b, c, d, e] = minis.map((one, i) => (i === who - 1 ? look : one))

  return { him: who === 0 ? look : him, minis: [a ?? {}, b ?? {}, c ?? {}, d ?? {}, e ?? {}] }
}
/** A look with this in its slot instead of what was there, or without it if it is what was there. */
export const withThis = (look: Look, slot: Slot, id: string): Look => {
  const { [slot]: before, ...rest } = look

  return before === id ? rest : { ...rest, [slot]: id }
}

// ---- Their pictures ----

/** Him, standing, with this on. */
const standing = (look: Look): readonly Part[] => {
  Object.assign(paint, { parts: [], origin: LEFT, drop: 0, isBlinking: false, window: undefined, into: 1, lean: 0, shrug: 0, turned: 0 })
  dress(look)
  legs(12, 44)
  stub(8, 36)
  stub(35, 36, true)
  body(12, 28)
  eyes(16, 32, 'open', 14)
  sew()
  dress()

  return paint.parts
}
/** Where the middle of his feet is in what is drawn of him, and how far around that anything of his can be. */
const [FEET_X, FEET_Y, REACH, TALL] = [36, 48, 26, 40]
/** Someone, drawn around the middle of the feet, and how far he goes to either side and up. */
type Figure = { shapes: string; wide: number; high: number }

/**
 * What was drawn, in as few shapes as there are: one for each color, of only what shows of it. Everything is drawn in halves
 * of his pixels, so that is what it is worked out in.
 */
const figureOf = (parts: readonly Part[], feet = FEET_X): Figure => {
  const [across, down] = [REACH * 4, TALL * 2]
  const inks = ['']
  const dots = new Uint8Array(across * down)
  for (const [x, y, w, h, color] of parts) {
    let ink = inks.indexOf(color)
    if (ink === -1) ink = inks.push(color) - 1
    const [left, top] = [(x - feet + REACH) * 2, (y - FEET_Y + TALL) * 2]
    const [from, to, end] = [Math.max(0, left), Math.min(across, left + w * 2), Math.min(down, top + h * 2)]
    if (from < to) for (let j = Math.max(0, top); j < end; j++) dots.fill(ink, j * across + from, j * across + to)
  }
  const shapes = inks.map(() => '')
  // The same run in one row after another is one piece. Each is known by its two ends and its color, and has the row it began in.
  let above = new Map<number, number>()
  for (let j = 0; j <= down; j++) {
    const here = new Map<number, number>()
    for (let i = 0, end = 0; j < down && i < across; i = end) {
      const ink = dots[j * across + i] ?? 0
      for (end = i + 1; end < across && dots[j * across + end] === ink; ) end += 1
      const run = (i * 256 + end) * 256 + ink
      if (ink > 0) here.set(run, above.get(run) ?? j)
    }
    above.forEach((from, run) => {
      const [left, wide] = [run >> 16, ((run >> 8) & 255) - (run >> 16)]
      if (!here.has(run)) shapes[run & 255] += `M${left - REACH * 2} ${from - TALL * 2}h${wide}v${j - from}h-${wide}z`
    })
    above = here
  }

  return {
    shapes: shapes.map((shape, ink) => (shape === '' ? '' : `<path fill="${inks[ink]}" d="${shape}"/>`)).join(''),
    wide: Math.max(...parts.map(([x, , w]) => Math.max(feet - x, x + w - feet))),
    high: Math.max(...parts.map(([, y]) => FEET_Y - y)),
  }
}

/** Everyone in every look, worked out the first time it is shown. */
const drawn = new Map<string, Figure>()
const MOST_DRAWN = 600
const once = (key: string, draw: () => Figure): Figure => {
  const before = drawn.get(key)
  if (before !== undefined) return before
  if (drawn.size >= MOST_DRAWN) drawn.clear()
  const figure = draw()
  drawn.set(key, figure)

  return figure
}
export const himIn = (look: Look): Figure => once(idOf(look), () => figureOf(standing(look)))
/** A mini, standing, at its real size. */
export const miniIn = (look: Look, who: number): Figure =>
  once(`mini/${idOf(look) === NOTHING ? who : idOf(look)}`, () => {
    Object.assign(paint, { parts: [], origin: 0, drop: 0, isBlinking: false, window: undefined, into: 1, lean: 0, shrug: 0, turned: 0 })
    const has = worn(look)
    ;[2, 4, 9, 11].forEach(x => r(x, 45, 1, 3, CLAY))
    ;[0, 12].forEach(x => {
      r(x, 41, 2, 2, CLAY)
      has?.arm(x, 41, x > 0)
    })
    r(1, 37, 12, 9, CLAY)
    if (has === undefined) ownHat(1, 37, pick([GOLD, GREEN, BLUE, RED, '#ee8fb4'], who - 1))
    else has.body(1, 37, 46)
    has?.face(4, 39)
    ;[4, 11].forEach(x => r(x, 39, 1, 2, INK))

    return figureOf(paint.parts, 7)
  })

export type Picture = { source: string; width: number; height: number }
/** Part of a drawing, in his pixels from the middle of his feet, and how large each of those is on the screen. */
type View = readonly [x: number, y: number, w: number, h: number]
const svgOf = (shapes: string, [x, y, w, h]: View, size: number): Picture => ({
  source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x, y, w, h].map(n => Math.round(n * 200) / 100).join(' ')}" shape-rendering="crispEdges">${shapes}</svg>`,
  width: Math.round(w * size),
  height: Math.round(h * size),
})
/** His hats need his head, his clothes the rest of him, and a whole look all of him. */
export const HEAD: View = [-18, -31, 36, 24]
export const REST: View = [-18, -21, 36, 21]
export const ALL: View = [-18, -31.5, 36, 31.5]
/** On most screens each of his pixels then comes out as a whole number of theirs. */
export const CARD_SIZE = 8 / 3
/** Whoever reaches out of a view is seen from this much further away, in a picture as large. */
const FURTHER = 4 / 3
/** One of them alone. A mini is shown at twice its size, so that it fills the same place, but for being a little taller. */
export const alone = (who: number, look: Look, [x, top, w, down]: View, size: number): Picture => {
  const { shapes, wide, high } = who === 0 ? himIn(look) : miniIn(look, who)
  const [scale, more] = who === 0 ? [1, 0] : [2, 2]
  const [y, h] = [top - more, down + more]
  const by = (wide * scale > w / 2 || high * scale > -y ? FURTHER : 1) / scale

  return svgOf(shapes, [x * by, y * by, w * by, h * by], size / by)
}

/** All six: him, and his minis in front of him. */
const ROOM = 17
const PHOTO: View = [-44, -31.5, 88, 47.5]
export const photoOf = ({ him, minis }: Everyone, size: number): Picture =>
  svgOf(`${himIn(him).shapes}${minis.map((look, i) => `<g transform="translate(${(i - 2) * ROOM * 2} 32)">${miniIn(look, i + 1).shapes}</g>`).join('')}`, PHOTO, size)

// ---- What hangs in it ----

export const TABS = [
  ['favourites', '收藏'],
  ['crews', '团队'],
  ['sets', '套装'],
  ['hat', '帽子'],
  ['clothes', '衣服'],
  ['accessory', '配饰'],
] as const
export const PARTS = [
  ['everyone', '全员'],
  ['him', '仅 Clawd'],
  ['minis', '仅小 Clawd'],
] as const

export type Card = { key: string; name: string; isOn: boolean; picture: Picture; wear: (now: Everyone) => Everyone }
const crewCard = (key: string, name: string, crew: Everyone, now: Everyone, part: Shown['part'], size: number): Card => ({
  key,
  name,
  isOn: idOfAll(crew) === idOfAll(now),
  picture: photoOf(crew, size),
  wear: before => ({ him: part === 'minis' ? before.him : crew.him, minis: part === 'him' ? before.minis : crew.minis }),
})
/** What a saved look is called: the crew it is, or else what he has on. */
export const nameOf = (everyone: Everyone): string => {
  const crew = Object.entries(CREWS).find(([, one]) => idOfAll(one) === idOfAll(everyone))

  return crew === undefined ? namesOf(everyone.him).slice(0, 2).join('、') || '仅小 Clawd' : zhCrew(crew[0], crew[1].name)
}
/** Every different look in the crews for him or for a mini. A crew whose minis aren't all alike has its number on each. */
const setsFor = (who: number): { key: string; name: string; look: Look }[] => {
  const seen = new Set<string>()

  return Object.entries(CREWS).flatMap(([id, { name: english, him, minis }]) => {
    const name = zhCrew(id, english)
    const looks = (who === 0 ? [him] : minis).filter(look => !seen.has(idOf(look)) && seen.add(idOf(look)))

    return looks.map((look, i) => ({ key: `set-${id}-${i}`, name: looks.length > 1 ? `${name} ${i + 1}` : name, look }))
  })
}
export const cardsOf = (now: Everyone, favourites: readonly Everyone[], { tab, who, part }: Shown, photoSize: number): Card[] => {
  if (tab === 'favourites') return favourites.map(one => crewCard(`saved-${idOfAll(one)}`, nameOf(one), one, now, part, photoSize))
  if (tab === 'crews') return Object.entries(CREWS).map(([id, crew]) => crewCard(`crew-${id}`, zhCrew(id, crew.name), crew, now, part, photoSize))
  const look = lookOf(now, who)
  if (tab === 'sets')
    return setsFor(who).map(({ key, name, look: set }) => ({
      key,
      name,
      isOn: idOf(set) === idOf(look),
      picture: alone(who, set, ALL, CARD_SIZE),
      wear: before => withLook(before, who, set),
    }))

  return Object.entries(RACKS[tab]).map(([id, { name }]) => ({
    key: `${tab}-${id}`,
    name: zhItem(tab, id, name),
    isOn: look[tab] === id,
    picture: alone(who, { [tab]: id }, tab === 'hat' ? HEAD : REST, CARD_SIZE),
    wear: before => withLook(before, who, withThis(lookOf(before, who), tab, id)),
  }))
}
