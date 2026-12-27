/** A pointer press on his picture, in the columns and rows the engine lays it out in. */
export type ClientPointerEvent = {
  readonly type: 'down' | 'up' | 'move'
  readonly x: number
  readonly y: number
  readonly button: 'left' | 'right' | 'middle'
  /** The exact place pressed, without the half-cell nudge the coarse coordinates get. */
  readonly fine?: { readonly x: number; readonly y: number }
}
