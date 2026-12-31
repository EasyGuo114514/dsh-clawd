import { everyoneFrom, favouritesFrom, isSameEveryone } from '../engine/wardrobe'
import type { Everyone } from '../types'

/**
 * What everyone wears and the favourites, kept in the browser so they outlive the page and follow every session in it.
 * Only names of things in the wardrobe are stored, and anything read back is checked against the wardrobe first.
 */

const OUTFIT_KEY = 'dsh-clawd:outfit'
const FAVOURITES_KEY = 'dsh-clawd:favourites'
const ARRIVAL_KEY = 'dsh-clawd:arrival'
const WINDOW_KEY = 'dsh-clawd:window'
const POSITION_KEY = 'dsh-clawd:right'

export type Closet = { readonly outfit: Everyone; readonly favourites: readonly Everyone[] }

const storage = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}
const read = (key: string): unknown => {
  try {
    const raw = storage()?.getItem(key)
    return raw === null || raw === undefined ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}
const write = (key: string, value: unknown): void => {
  try {
    storage()?.setItem(key, JSON.stringify(value))
  } catch {
    // A full or locked store only means it is not kept.
  }
}
const erase = (key: string): void => {
  try {
    storage()?.removeItem(key)
  } catch {
    // Same as write: a locked store simply keeps no position.
  }
}

const fresh = (): Closet => ({
  outfit: everyoneFrom(read(OUTFIT_KEY)),
  favourites: favouritesFrom(read(FAVOURITES_KEY)),
})

let state: Closet = fresh()
const listeners = new Set<() => void>()
const emit = (): void => {
  for (const listener of [...listeners]) listener()
}

export const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}
export const getSnapshot = (): Closet => state

/** Has everyone wear this from now on. */
export const wear = (everyone: Everyone): void => {
  const outfit = everyoneFrom(everyone)
  state = { ...state, outfit }
  write(OUTFIT_KEY, outfit)
  emit()
}
/** Puts what everyone has on first among the favourites. */
export const saveLook = (everyone: Everyone): void => {
  const one = everyoneFrom(everyone)
  state = { ...state, favourites: favouritesFrom([one, ...state.favourites]) }
  write(FAVOURITES_KEY, state.favourites)
  emit()
}
/** Takes it out of the favourites. */
export const forgetLook = (everyone: Everyone): void => {
  const one = everyoneFrom(everyone)
  state = { ...state, favourites: favouritesFrom(state.favourites.filter(other => !isSameEveryone(one, other))) }
  write(FAVOURITES_KEY, state.favourites)
  emit()
}

/** The way he turned up last, in any session, so that the next is another. */
export const lastArrival = (): unknown => read(ARRIVAL_KEY)
export const rememberArrival = (which: number): void => write(ARRIVAL_KEY, which)

/** What the wardrobe last showed: which tab, who was being dressed, and whom a team was for. */
export const savedView = <T>(fallback: T): T => {
  const kept = read(WINDOW_KEY)

  return kept !== null && typeof kept === 'object' ? { ...fallback, ...(kept as object) } : fallback
}
export const rememberView = (view: unknown): void => write(WINDOW_KEY, view)

/** Where he was last dragged to, as CSS pixels from the overlay's right edge. */
export const lastRight = (): number | undefined => {
  const kept = read(POSITION_KEY)

  return typeof kept === 'number' && Number.isFinite(kept) && kept >= 0 ? kept : undefined
}
export const rememberRight = (right: number): void => {
  if (Number.isFinite(right) && right >= 0) write(POSITION_KEY, Math.round(right))
}
/** Back to the default inset: forgetting is what makes the reset survive a reload. */
export const forgetRight = (): void => erase(POSITION_KEY)

// Another tab or window of the same browser changed something: read it again.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key !== OUTFIT_KEY && event.key !== FAVOURITES_KEY) return
    state = fresh()
    emit()
  })
}
