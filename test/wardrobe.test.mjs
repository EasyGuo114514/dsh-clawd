import assert from 'node:assert/strict'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const here = dirname(fileURLToPath(import.meta.url))

const bundle = async entry => {
  const built = await build({
    entryPoints: [resolve(here, entry)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'es2022',
    tsconfigRaw: '{}',
    write: false,
    logLevel: 'silent',
  })

  return built.outputFiles[0].text
}
const load = async (entry, prelude = '') => {
  const code = await bundle(entry)
  return import(`data:text/javascript;base64,${Buffer.from(prelude + code).toString('base64')}`)
}

const view = await load('../src/client/wardrobe-view.ts')
const zh = await load('../src/client/zh.ts')
const place = await load('../src/client/placement.ts')
const { CREWS } = await load('../src/engine/crews.ts')
const { WARDROBE } = await load('../src/engine/wardrobe.ts')

// A small stand-in for the browser store the closet keeps its things in.
const kept = new Map()
globalThis.window = {
  localStorage: {
    getItem: key => (kept.has(key) ? kept.get(key) : null),
    setItem: (key, value) => kept.set(key, String(value)),
    removeItem: key => kept.delete(key),
  },
  addEventListener: () => {},
  removeEventListener: () => {},
}
const closet = await load('../src/client/closet.ts')

const NOTHING = view.NOBODY

test('has every team, and puts one on everyone, on him alone, or on the minis alone', () => {
  const shown = { tab: 'crews', who: 0, part: 'everyone' }
  const cards = view.cardsOf(NOTHING, [], shown, 2)
  assert.equal(cards.length, Object.keys(CREWS).length)

  const [key, crew] = Object.entries(CREWS)[0]
  const card = cards.find(one => one.key === `crew-${key}`)
  assert.equal(card.name, zh.zhCrew(key, crew.name))
  assert.equal(card.name, zh.CREW_ZH[key])
  assert.equal(card.isOn, false)
  assert.deepEqual(card.wear(NOTHING).him, crew.him)
  assert.deepEqual(card.wear(NOTHING).minis, crew.minis)

  const forHim = view.cardsOf(NOTHING, [], { ...shown, part: 'him' }, 2).find(one => one.key === `crew-${key}`)
  const himOnly = forHim.wear(NOTHING)
  assert.deepEqual(himOnly.him, crew.him)
  assert.deepEqual(himOnly.minis, NOTHING.minis)

  const forMinis = view.cardsOf(NOTHING, [], { ...shown, part: 'minis' }, 2).find(one => one.key === `crew-${key}`)
  const minisOnly = forMinis.wear(NOTHING)
  assert.deepEqual(minisOnly.him, NOTHING.him)
  assert.deepEqual(minisOnly.minis, crew.minis)
})

test('hangs every hat, garment and accessory, and takes one off when picked again', () => {
  for (const tab of ['hat', 'clothes', 'accessory']) {
    const cards = view.cardsOf(NOTHING, [], { tab, who: 0, part: 'everyone' }, 2)
    assert.equal(cards.length, Object.keys(WARDROBE[tab]).length, tab)

    const card = cards[0]
    assert.equal(card.isOn, false)
    const dressed = card.wear(NOTHING)
    assert.equal(dressed.him[tab], Object.keys(WARDROBE[tab])[0])

    const again = view.cardsOf(dressed, [], { tab, who: 0, part: 'everyone' }, 2).find(one => one.key === card.key)
    assert.equal(again.isOn, true)
    assert.deepEqual(again.wear(dressed).him, {})
  }
})

test('dresses one seat at a time, and names a saved look after its team', () => {
  const [key, crew] = Object.entries(CREWS)[0]
  const mini = view.withLook(NOTHING, 2, crew.him)
  assert.deepEqual(view.lookOf(mini, 2), crew.him)
  assert.deepEqual(view.lookOf(mini, 0), NOTHING.him)
  assert.equal(view.titleOf(0), 'Clawd')
  assert.equal(view.titleOf(2), '小 Clawd 2')
  assert.equal(view.nameOf(crew), zh.zhCrew(key, crew.name))

  const favourites = [crew]
  const saved = view.cardsOf(NOTHING, favourites, { tab: 'favourites', who: 0, part: 'everyone' }, 2)
  assert.equal(saved.length, 1)
  assert.equal(saved[0].name, zh.zhCrew(key, crew.name))
  assert.equal(view.nameOf({ him: { hat: 'santa' }, minis: NOTHING.minis }).length > 0, true)
})

test('draws every figure as a self-contained svg picture', () => {
  const [key, crew] = Object.entries(CREWS)[0]
  const him = view.alone(0, crew.him, view.ALL, 2)
  assert.match(him.source, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.ok(him.width > 0 && him.height > 0)

  const mini = view.alone(1, crew.minis[0], view.ALL, 2)
  assert.match(mini.source, /^<svg /)
  assert.ok(mini.width > 0 && mini.height > 0)

  const photo = view.photoOf(crew, 2)
  assert.match(photo.source, /^<svg /)
  assert.ok(photo.source.length > 100)
})

test('keeps what everyone wears and the favourites, once each and never nothing', () => {
  closet.wear({ him: { hat: 'santa' }, minis: NOTHING.minis })
  assert.deepEqual(closet.getSnapshot().outfit.him, { hat: 'santa' })
  assert.deepEqual(JSON.parse(kept.get('dsh-clawd:outfit')).him, { hat: 'santa' })

  const one = { him: { clothes: 'suit' }, minis: NOTHING.minis }
  closet.saveLook(one)
  closet.saveLook(one)
  assert.equal(closet.getSnapshot().favourites.length, 1)

  closet.saveLook(NOTHING)
  assert.equal(closet.getSnapshot().favourites.length, 1)

  closet.forgetLook(one)
  assert.equal(closet.getSnapshot().favourites.length, 0)

  // Anything unknown or from an older version is dropped, and only real names are kept.
  assert.deepEqual(closet.getSnapshot().outfit.him, { hat: 'santa' })
})

test('has a dedicated Chinese name for every crew and every wearable, with ids untouched', () => {
  assert.deepEqual(Object.keys(zh.CREW_ZH).sort(), Object.keys(CREWS).sort())
  for (const [id, crew] of Object.entries(CREWS)) {
    assert.match(zh.CREW_ZH[id], /[\u3400-\u9fff]/, `crew ${id}`)
    assert.notEqual(zh.CREW_ZH[id], crew.name)
    const shown = view.cardsOf(NOTHING, [], { tab: 'crews', who: 0, part: 'everyone' }, 2).find(one => one.key === `crew-${id}`)
    assert.equal(shown.name, zh.CREW_ZH[id])
  }

  const dictionaries = [
    ['hat', zh.HAT_ZH],
    ['clothes', zh.CLOTHES_ZH],
    ['accessory', zh.ACCESSORY_ZH],
  ]
  for (const [slot, library] of dictionaries) {
    const ids = Object.keys(WARDROBE[slot])
    assert.deepEqual(Object.keys(library).sort(), [...ids].sort(), slot)
    for (const id of ids) {
      assert.match(library[id], /[\u3400-\u9fff]/, `${slot} ${id}`)
      assert.notEqual(library[id], WARDROBE[slot][id].name)
    }
  }
  // Saved looks still use the engine ids, never the display names.
  assert.equal(view.withThis({}, 'hat', 'santa').hat, 'santa')
  assert.deepEqual(view.partsOf({ hat: 'santa', clothes: 'unknown-id', accessory: 'redNose' }).map(one => one.name), ['圣诞帽', '红鼻子'])
})

test('only arms a drag after a real hold, then needs horizontal travel before moving', () => {
  const start = place.beginDrag(7, 300, 500, 24, 1000)
  assert.equal(start.phase, 'waiting')
  // A quick tap (even with a little hand wobble) never moves him.
  assert.equal(place.moveDrag(start, 302, 502, 600, 1120).phase, 'waiting')
  assert.deepEqual(place.releaseDrag(start, 302, 502, 600, 1130), { kind: 'tap', right: 24 })
  // Moving like a scroll before the hold is complete cancels the candidate.
  assert.equal(place.moveDrag(start, 304, 500, 600, 1200), null)
  // An early timer callback does not arm the gesture.
  assert.equal(place.armDrag(start, 1349).phase, 'waiting')
  assert.equal(place.armDrag(start, 1350).phase, 'armed')
})

test('a held press only moves horizontally past the slop, clamps to the composer, and drops cleanly', () => {
  const start = place.beginDrag(1, 300, 500, 100, 0)
  const armed = place.armDrag(start, 350)
  assert.equal(place.moveDrag(armed, 306, 520, 700, 400).phase, 'armed')
  assert.equal(place.releaseDrag(armed, 306, 520, 700, 410).kind, 'idle')
  assert.equal(place.releaseDrag(armed, 300, 500, 700, 500).kind, 'idle')

  const dragging = place.moveDrag(armed, 290, 500, 700, 420)
  assert.equal(dragging.phase, 'dragging')
  assert.equal(dragging.right, 110)
  assert.equal(place.moveDrag(dragging, 1000, 900, 700, 430).right, 0)
  assert.equal(place.moveDrag(dragging, -1000, 900, 700, 430).right, 700)
  assert.deepEqual(place.releaseDrag(armed, 287, 500, 700, 500), { kind: 'drop', right: 113 })
  assert.equal(place.homeRight(900, 572), 24)
  assert.equal(place.homeRight(500, 572), 0)
})

test('paintedAt catches the main body only, never his mini helpers', () => {
  const body = [[10, 10, 4, 4]]
  const mini = [[0, 10, 4, 4]]
  assert.equal(place.paintedAt(body, 20, 20, 8), true)
  assert.equal(place.paintedAt(body, 27.5, 27.5, 8), true)
  assert.equal(place.paintedAt(body, 28, 20, 8), false)
  assert.equal(place.paintedAt(body, 5, 20, 8), false)
  assert.equal(place.paintedAt([...mini, ...body], 5, 20, 8), false)
  assert.equal(place.paintedAt([...mini, ...body], 20, 20, 8), true)
})

test('the wardrobe floats clear of the composer when there is room, and uses a readable viewport dialog otherwise', () => {
  // Ordinary conversation: above the queue dock and Clawd, with a full set of tabs visible.
  const normal = place.placePanel(24, 572, 30, 783.4)
  assert.deepEqual(normal, { right: 24, width: 620, bottomOffset: 142 })
  assert.deepEqual(
    place.placeWardrobe(normal, { top: 678, right: 1214.2 }, { width: 1404, height: 808 }, 84),
    { position: 'absolute', right: 24, width: 620, bottom: 'calc(100% + 142px)', maxHeight: 452 },
  )

  // A wide composer has room beside Clawd instead.
  const beside = place.placePanel(24, 500, 0, 1200)
  assert.deepEqual(beside, { right: 540, width: 620, bottomOffset: 4 })
  assert.equal(place.placeWardrobe(beside, { top: 500, right: 1200 }, { width: 1250, height: 800 }, 12).maxHeight, 484)

  // New-session hero: only ~252px above him. Never squash it into that space or let host chrome clip the tabs.
  const hero = place.placeWardrobe(normal, { top: 412, right: 1214.2 }, { width: 1404, height: 808 }, 48)
  assert.equal(hero.position, 'fixed')
  assert.equal(hero.top, 48)
  assert.ok(Math.abs(hero.right - 213.8) < 1e-9)
  assert.equal(hero.width, 620)
  assert.equal(hero.maxHeight, 560)
  assert.equal(hero.bottom, undefined)

  // Narrow / short window: same fallback stays inside the viewport, aligned to his right edge.
  const short = place.placeWardrobe(normal, { top: 240.5, right: 812 }, { width: 863, height: 465 }, 12)
  assert.equal(short.position, 'fixed')
  assert.equal(short.top, 12)
  assert.equal(short.right, 75)
  assert.equal(short.width, 620)
  assert.equal(short.maxHeight, 445)
  assert.ok(short.top + short.maxHeight <= 465 - 8)
})
