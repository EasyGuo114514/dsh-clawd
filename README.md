# dsh-clawd

A small pixel Clawd who stands on the top edge of the message box in the **DeepSeek Harness** web app and acts out what the agent is doing. Click him and he waves; right-click him and his wardrobe opens so you can dress him and his minis.

![Clawd standing on the message box with his wardrobe open above it](docs/preview.svg)

> Fan-made. Not made, endorsed or supported by Anthropic or DeepSeek. Clawd and the Claude logo belong to Anthropic. The animation engine and wardrobe are ported from [samyin999/busy-clawd](https://github.com/samyin999/busy-clawd) (MIT).

## Install

You need DeepSeek Harness with the `dsh` command on your `PATH` (developed and verified against 0.3.0-rc.5). Pick one:

```
# from a checkout of this repository
dsh plugin --profile web add ./dsh-clawd

# or straight from GitHub
dsh plugin --profile web add github:EasyGuo114514/dsh-clawd

dsh web
```

In the desktop app you can also open **Plugins** and add the plugin from its local directory.

**To remove him:** `dsh plugin --profile web remove dsh-clawd`

`lib/` is committed on purpose: installing from git does not run a build, and pnpm does not run `prepare` for git dependencies by default, so the built client has to be in the tree.

## While the agent works

| What the Harness is doing | What he does |
|---|---|
| running `bash` or `pwsh` | hops from key to key on a giant keyboard in front of a terminal |
| `read`, `grep`, `glob`, `lsp`, `skill` | reads a page |
| `edit`, `write`, `apply_patch`, `str_replace_editor` | swaps a red line of code for a green one |
| `web_search`, `web_fetch` | loads and scrolls web pages |
| a running `subagent` or `subagent_fork` | a mini works beside him, up to five; his own work comes first |
| thinking before any work in the response | ponders on his feet |
| thinking after some work | thinks at his desk, over the last thing he did |
| streaming a text reply, or `send_message` | types a reply behind a laptop |
| a model retry that is still in flight | keeps trying to get through |
| a manual compaction that has not landed yet | hops on a laptop and squashes lines of text |
| a turn that ended with an error | sits at his desk, lost |
| an interrupted response | pauses where he is |
| a response that ended well | hops twice with a few sparks, then stands about |

Each response gets one of five computers, kept until it is over. A subagent that fails gets a mini whose laptop shows a red cross; one the session stopped keeps its dark screen.

## The rest of the time

- **24 small idles** every forty seconds or so, and he falls asleep after five quiet minutes.
- **Nine ways to turn up** when a session opens or he is switched on again; the lift, the sprout and the parcel are rare, and the next one is always another.
- **Click him** (or a mini) and he smiles and waves.
- **Letters**: when `session_send_message` delivers a message, or a message from another session arrives, he hands a letter through his screen, or reads the one that came out, while the agent is still thinking.
- **Narrow windows** show fewer minis, and **reduced motion** keeps him still.

## The wardrobe

**Right-click Clawd** and his wardrobe opens above the message box. **Escape**, the close button, or a click elsewhere closes it.

- **Teams** dress all six at once: a pirate captain with his sailors, Dr Clawd with his nurses, a queen bee with her workers. There are 19.
- **Sets** are one team member's whole outfit, for whoever you pick at the top.
- **Hats, clothes and accessories:** about 120 of them, one of each kind at a time, for him or for any mini. Click something again to take it off.
- **Favourites:** put a look together, press ☆ Save this look, and it is one click away. Press ★ to take it out again.
- **Undress** him or the selected mini, or everyone at once.
- What everyone wears, the favourites and the last tab you looked at are kept in this browser (`localStorage`) and shared by every session in it; another tab picks a change up as you make it.

## What he looks at

He only ever looks at:

- the kind of a chat node or block (assistant step, tool call, retry, manual compaction, user message), the status of an assistant step, and whether a retry is in flight or a compaction has landed;
- the **name** of a tool, whether it succeeded or failed, and whether a user message came from another session (`source.kind === 'agent-message'`).

He never reads message text, reasoning text, tool arguments or tool output. He opens no files and makes no network requests. His drawings and the wardrobe pictures are generated in the page; React comes from the page's own module table. What he and his minis wear, the favourites, the last arrival and the last wardrobe tab are the only things stored, and only in this browser's `localStorage`; nothing leaves the machine.

## Limits

- **No background-command terminal and no out-of-usage nightcap:** the Harness client snapshots do not expose background shells or account usage windows, so those two scenes are not shown.
- **Subagent messages show as letters:** the Harness does not tell the snapshot which mini a `send_message` target name belongs to, so a message to an agent is drawn as a letter to another session rather than a paper plane or a call.
- **Web only:** he is registered in the web client's `conversation.input.overlay` slot; the terminal and headless surfaces do not draw him.
- **Not ported:** nothing else from the Claude desktop version is left out on purpose.

## Development

```
npm install --no-save esbuild
npm run build     # writes lib/client.js and lib/index.js
npm test          # 15 tests: activity mapping, letters, wardrobe pictures and store
```

| File | What's in it |
|---|---|
| `src/client/index.tsx` | registers into `conversation.input.overlay` |
| `src/client/Clawd.tsx` | draws each frame, hears clicks, opens the wardrobe |
| `src/client/activity.ts` | turns the session and chat snapshots into what he acts out |
| `src/client/Wardrobe.tsx` | the wardrobe panel, in the page's own React and theme tokens |
| `src/client/wardrobe-view.ts` | pictures, cards and names for the wardrobe |
| `src/client/closet.ts` | what is worn and saved, kept in `localStorage` |
| `src/engine/` | the animation engine and wardrobe data ported from busy-clawd |
| `src/index.js` | the Host half of the bundle, which does nothing |

## Licence

The code is [MIT](LICENSE). That does not cover the Clawd character or the Claude logo, which are Anthropic's.
