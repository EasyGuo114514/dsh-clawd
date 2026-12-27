import Clawd from './Clawd'

/** The Cordis services this client plugin waits for. */
export const inject = ['slots']

type Slots = {
  inject(name: string, callback: () => unknown): void
  register(options: { name: string; id: string; order?: number }, component: unknown): unknown
}

/**
 * Puts Clawd into the overlay slot on top of the message box. The slot is a list scoped to the session, so he gets the
 * session's own `useSession` and `useChat` hooks as props and draws what this conversation is doing.
 */
export function apply(ctx: { slots: Slots }): void {
  ctx.slots.inject('conversation.input.overlay', () =>
    ctx.slots.register({ name: 'conversation.input.overlay', id: 'dsh-clawd', order: 10 }, Clawd))
}
