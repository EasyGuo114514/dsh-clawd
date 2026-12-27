import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import type { Shown } from '../types'
import { forgetLook, getSnapshot, rememberView, saveLook, savedView, subscribe, wear } from './closet'
import { ALL, alone, cardsOf, idOf, idOfAll, lookOf, namesOf, NOBODY, NOTHING, PARTS, SEATS, TABS, titleOf, withLook } from './wardrobe-view'

/** What the wardrobe shows the first time: every team, for everyone, with him picked. */
const DEFAULT_VIEW: Shown = { tab: 'crews', who: 0, part: 'everyone' }

/** What was last shown, if it is still something there is. */
const loadView = (): Shown => {
  const kept = savedView(DEFAULT_VIEW) as Partial<Shown>
  const tab = TABS.some(([id]) => id === kept.tab) ? (kept.tab as Shown['tab']) : DEFAULT_VIEW.tab
  const who = typeof kept.who === 'number' && Number.isFinite(kept.who) ? Math.max(0, Math.min(SEATS.length - 1, Math.floor(kept.who))) : 0
  const part = PARTS.some(([id]) => id === kept.part) ? (kept.part as Shown['part']) : DEFAULT_VIEW.part

  return { tab, who, part }
}

const image = (source: string, width: number, height: number): JSX.Element => (
  <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`} width={width} height={height} alt="" draggable={false} />
)

const CSS = `
.dsh-clawd-wardrobe{position:absolute;right:232px;bottom:calc(100% + 4px);z-index:2;display:flex;flex-direction:column;width:min(620px,calc(100% - 250px));max-height:min(62vh,560px);box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,#d9dee5);border-radius:16px;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#1f2328);box-shadow:0 12px 32px rgba(15,23,42,.16);font-family:inherit;font-size:13px;line-height:1.45;outline:none;pointer-events:auto;overflow:hidden}
.dsh-clawd-wardrobe *{box-sizing:border-box}
.dsh-clawd-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 6px}
.dsh-clawd-title{font-size:14px;font-weight:600}
.dsh-clawd-close{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);font-size:18px;line-height:1;cursor:pointer}
.dsh-clawd-close:hover{background:var(--dsw-alias-bg-layer-3,#f1f3f6);color:var(--dsw-alias-label-primary,#1f2328)}
.dsh-clawd-body{overflow-y:auto;padding:0 16px 14px}
.dsh-clawd-people{display:flex;align-items:flex-end;justify-content:center;flex-wrap:wrap;gap:10px;padding:6px 0 2px}
.dsh-clawd-person{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:44px;padding:4px 6px 6px;border:1px solid transparent;border-radius:12px;background:transparent;color:inherit;cursor:pointer}
.dsh-clawd-person:hover{background:var(--dsw-alias-bg-layer-3,#f1f3f6)}
.dsh-clawd-person[aria-pressed="true"]{border-color:var(--dsw-alias-state-business-primary,#3b82f6);background:var(--dsw-alias-bg-layer-3,#f1f3f6)}
.dsh-clawd-person img{display:block;image-rendering:pixelated}
.dsh-clawd-current{text-align:center;padding:6px 0 2px;color:var(--dsw-alias-label-primary,#1f2328)}
.dsh-clawd-current span{color:var(--dsw-alias-label-secondary,#6b7280)}
.dsh-clawd-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;padding:6px 0 2px}
.dsh-clawd-link{border:0;background:transparent;padding:2px 4px;color:var(--dsw-alias-label-secondary,#6b7280);font:inherit;cursor:pointer;border-radius:6px}
.dsh-clawd-link:hover{color:var(--dsw-alias-label-primary,#1f2328);background:var(--dsw-alias-bg-layer-3,#f1f3f6)}
.dsh-clawd-tabs{display:flex;flex-wrap:wrap;justify-content:center;gap:2px;margin:10px 0 4px;border-bottom:1px solid var(--dsw-alias-border-l1,#e8ebef)}
.dsh-clawd-tab{position:relative;border:0;background:transparent;padding:6px 12px 8px;color:var(--dsw-alias-label-secondary,#6b7280);font:inherit;font-weight:500;cursor:pointer}
.dsh-clawd-tab:hover{color:var(--dsw-alias-label-primary,#1f2328)}
.dsh-clawd-tab[aria-selected="true"]{color:var(--dsw-alias-label-primary,#1f2328)}
.dsh-clawd-tab[aria-selected="true"]::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:2px;border-radius:2px;background:var(--dsw-alias-state-business-primary,#3b82f6)}
.dsh-clawd-parts{display:flex;justify-content:center;gap:4px;padding:8px 0 2px}
.dsh-clawd-part{border:0;background:transparent;padding:3px 9px;border-radius:999px;color:var(--dsw-alias-label-secondary,#6b7280);font:inherit;font-size:12px;cursor:pointer}
.dsh-clawd-part[aria-pressed="true"]{color:var(--dsw-alias-label-primary,#1f2328);font-weight:600;background:var(--dsw-alias-bg-layer-3,#f1f3f6)}
.dsh-clawd-cards{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:8px 0 2px}
.dsh-clawd-card{display:flex;flex-direction:column;align-items:center;gap:4px;width:96px;padding:8px 4px 6px;border:1px solid var(--dsw-alias-border-l1,#e8ebef);border-radius:12px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.dsh-clawd-card:hover{background:var(--dsw-alias-bg-layer-3,#f1f3f6)}
.dsh-clawd-card[aria-pressed="true"]{border-color:var(--dsw-alias-state-business-primary,#3b82f6);background:var(--dsw-alias-bg-layer-3,#f1f3f6)}
.dsh-clawd-card img{display:block;max-width:100%;image-rendering:pixelated}
.dsh-clawd-name{display:block;max-width:88px;overflow-wrap:anywhere;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary,#6b7280)}
.dsh-clawd-card[aria-pressed="true"] .dsh-clawd-name{color:var(--dsw-alias-label-primary,#1f2328);font-weight:500}
.dsh-clawd-empty{padding:14px 0 6px;text-align:center;color:var(--dsw-alias-label-secondary,#6b7280);font-size:12px}
@media (max-width: 900px){.dsh-clawd-wardrobe{right:4px;width:calc(100% - 8px)}.dsh-clawd-card{width:86px}}
`

/**
 * His wardrobe, a floating panel above the message box: the whole team as it is now, and under that everything there is
 * to put on, for all of them or for the one who is selected. Opens on a right-click on him; Escape or a click elsewhere
 * closes it. Styles use the host's theme tokens; the pixel pictures keep their own colours.
 */
const Wardrobe = ({ onClose }: { onClose: () => void }) => {
  const closet = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const now = closet.outfit
  const favourites = closet.favourites
  const [view, setView] = useState<Shown>(loadView)
  const [maxHeight, setMaxHeight] = useState(520)
  const panel = useRef<HTMLDivElement>(null)

  // The panel sits to his left, above the composer: never taller than the room between the top of the window and the
  // message box, so its header is always in view and the rest scrolls inside it.
  useEffect(() => {
    const anchor = panel.current?.closest('[data-composer-overlay]') ?? null
    const measure = (): void => {
      const top = anchor?.getBoundingClientRect().top ?? window.innerHeight
      setMaxHeight(Math.max(180, Math.min(560, Math.floor(top - 12))))
    }
    measure()
    window.addEventListener('resize', measure)

    return () => window.removeEventListener('resize', measure)
  }, [])

  const show = (next: Partial<Shown>): void => {
    setView(before => {
      const after = { ...before, ...next }
      rememberView(after)

      return after
    })
  }

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel.current?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
    const onDown = (event: PointerEvent): void => {
      const target = event.target instanceof Element ? event.target : null
      if (target === null || panel.current?.contains(target) === true || target.closest('[data-busy-clawd]') !== null) return
      onClose()
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onDown, true)

    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onDown, true)
      before?.focus?.()
    }
  }, [onClose])

  const { tab, who, part } = view
  const look = lookOf(now, who)
  const names = namesOf(look).join(', ') || 'nothing on'
  const isAnyoneDressed = [now.him, ...now.minis].some(one => idOf(one) !== NOTHING)
  const isSaved = favourites.some(one => idOfAll(one) === idOfAll(now))
  const undress = `Undress ${who === 0 ? 'Clawd' : `mini ${who}`}`
  const star = isSaved ? '★ Remove from favourites' : '☆ Save this look'
  const isForAll = tab === 'favourites' || tab === 'crews'
  const cards = cardsOf(now, favourites, view, isForAll ? 1.9 : 2)
  const none = 'None yet. Dress them up and press ☆ Save this look.'
  const personSize = 3.2

  return (
    <div className="dsh-clawd-wardrobe" role="dialog" aria-label="Clawd’s wardrobe" tabIndex={-1} ref={panel} style={{ maxHeight }}>
      <style>{CSS}</style>
      <div className="dsh-clawd-head">
        <span className="dsh-clawd-title">Clawd’s wardrobe</span>
        <button type="button" className="dsh-clawd-close" aria-label="Close wardrobe" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dsh-clawd-body">
        <div className="dsh-clawd-people">
          {SEATS.map(one => {
            const wears = lookOf(now, one)
            const picture = one === 0 ? alone(0, wears, [-22, -31.5, 44, 31.5], personSize) : alone(one, wears, ALL, personSize / 2)

            return (
              <button
                key={`who-${one}`}
                type="button"
                className="dsh-clawd-person"
                aria-pressed={one === who}
                aria-label={`${titleOf(one)}, ${namesOf(wears).join(', ') || 'nothing on'}${one === who ? ', being dressed' : ''}`}
                onClick={() => show({ who: one })}
              >
                {image(picture.source, picture.width, picture.height)}
              </button>
            )
          })}
        </div>
        <div className="dsh-clawd-current">
          <b>{titleOf(who)}</b>
          <span>{`  ${names}`}</span>
        </div>
        <div className="dsh-clawd-actions">
          {isAnyoneDressed && (
            <button type="button" className="dsh-clawd-link" onClick={() => (isSaved ? forgetLook(now) : saveLook(now))}>
              {star}
            </button>
          )}
          {idOf(look) !== NOTHING && (
            <button type="button" className="dsh-clawd-link" onClick={() => wear(withLook(now, who, {}))}>
              {undress}
            </button>
          )}
          {isAnyoneDressed && (
            <button type="button" className="dsh-clawd-link" onClick={() => wear(NOBODY)}>
              Undress everyone
            </button>
          )}
        </div>
        <div className="dsh-clawd-tabs" role="tablist" aria-label="Wardrobe sections">
          {TABS.map(([id, title]) => (
            <button
              key={`tab-${id}`}
              type="button"
              role="tab"
              className="dsh-clawd-tab"
              aria-selected={id === tab}
              onClick={() => show({ tab: id })}
            >
              {title}
            </button>
          ))}
        </div>
        {isForAll && (
          <div className="dsh-clawd-parts" role="group" aria-label="Who the team is for">
            {PARTS.map(([id, title]) => (
              <button
                key={`for-${id}`}
                type="button"
                className="dsh-clawd-part"
                aria-pressed={id === part}
                onClick={() => show({ part: id })}
              >
                {title}
              </button>
            ))}
          </div>
        )}
        {cards.length === 0 ? (
          <p className="dsh-clawd-empty">{none}</p>
        ) : (
          <div className="dsh-clawd-cards">
            {cards.map(({ key, name, isOn, picture, wear: putOn }) => (
              <button
                key={key}
                type="button"
                className="dsh-clawd-card"
                aria-pressed={isOn}
                aria-label={isOn ? `${name}, on now` : name}
                onClick={() => wear(putOn(now))}
              >
                {image(picture.source, picture.width, picture.height)}
                <span className="dsh-clawd-name">{name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default Wardrobe
