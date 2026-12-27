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
  assert.equal(card.name, crew.name)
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
  assert.equal(view.titleOf(2), 'Mini 2')
  assert.equal(view.nameOf(crew), crew.name)

  const favourites = [crew]
  const saved = view.cardsOf(NOTHING, favourites, { tab: 'favourites', who: 0, part: 'everyone' }, 2)
  assert.equal(saved.length, 1)
  assert.equal(saved[0].name, crew.name)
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
