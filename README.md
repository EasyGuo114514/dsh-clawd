# dsh-clawd

A small pixel Clawd who stands on the top edge of the message box in the **DeepSeek Harness** web app and acts out what the agent is doing. Click him and he waves; right-click him and his wardrobe opens so you can dress him and his minis. Your colours, fonts and panels stay exactly as they are.

![Clawd standing on the message box with his wardrobe open above it](docs/preview.svg)

<sub>His real size next to the message box. The pictures further down are enlarged.</sub>

> Fan-made. Not made, endorsed or supported by Anthropic or DeepSeek. Clawd and the Claude logo belong to Anthropic. The animation engine and wardrobe are ported from [samyin999/busy-clawd](https://github.com/samyin999/busy-clawd) (MIT).

## Install

You need DeepSeek Harness with the `dsh` command on your `PATH` (developed and verified against 0.3.0-rc.5). Pick one:

```
# from GitHub
dsh plugin --profile web add github:EasyGuo114514/dsh-clawd

# or from a checkout of this repository
dsh plugin --profile web add ./dsh-clawd

dsh web
```

In the desktop app, open **Plugins** → **Add plugin** and enter the GitHub address `github:EasyGuo114514/dsh-clawd`, or the local directory.

**To remove him:** `dsh plugin --profile web remove dsh-clawd`

`lib/` is committed on purpose: installing from git does not run a build, and pnpm does not run `prepare` for git dependencies by default, so the built client has to be in the tree.

## While the agent works

<table>
<tr>
<td align="center" width="33%"><img src="docs/thinking.gif" alt="Clawd stands under a thought bubble"><br><b>Your message arrives</b><br>He thinks on his feet</td>
<td align="center" width="33%"><img src="docs/command.gif" alt="Clawd hops from key to key on a giant keyboard in front of a terminal"><br><b>Running a command</b><br>A terminal</td>
<td align="center" width="33%"><img src="docs/edit.gif" alt="A red line of code is swapped for a green one"><br><b>Editing a file</b><br>Red line out, green line in</td>
</tr>
<tr>
<td align="center"><img src="docs/read.gif" alt="A highlighted line moves down a page"><br><b>Reading or searching</b><br>A highlighted line</td>
<td align="center"><img src="docs/web.gif" alt="A web page loads and scrolls"><br><b>Browsing the web</b><br>Pages loading</td>
<td align="center"><img src="docs/thinking-again.gif" alt="Clawd sits at his desk under a thought bubble"><br><b>Thinking partway through</b><br>His work waits on the screen</td>
</tr>
<tr>
<td align="center"><img src="docs/reply.gif" alt="Clawd types behind a laptop and a page fills with lines"><br><b>Writing a reply</b><br>A page filling up</td>
<td align="center"><img src="docs/compact.gif" alt="Clawd hops on a soft laptop and squashes lines of text into one"><br><b>Compacting the conversation</b><br>Batch after batch, squashed flat</td>
<td align="center"><img src="docs/done.gif" alt="Clawd leaves his desk, hops twice with a few sparks and smiles"><br><b>Finished</b><br>Two small hops</td>
</tr>
</table>

Each response gets one of five computers at random, and he keeps it until the work is over, even if you interrupt.

## With subagents and other sessions

<table>
<tr>
<td align="center" width="50%"><img src="docs/agents.gif" alt="Three mini Clawds with laptops pop up, work, hop and leave"><br><b>Running subagents</b><br>A mini for each one, up to five</td>
<td align="center" width="50%"><img src="docs/failed.gif" alt="A mini's laptop shows a red cross, it shrugs and ducks away"><br><b>A subagent fails</b><br>Its laptop gives out. If the session was stopped, the screen just goes dark</td>
</tr>
<tr>
<td align="center"><img src="docs/letter-out.gif" alt="Another small Clawd appears on the screen, takes a letter through the glass and reads it"><br><b>Sending a message</b><br>He hands over a letter and waits while it is read</td>
<td align="center"><img src="docs/letter-in.gif" alt="A letter comes out through the screen, Clawd reads it, and the other one grins"><br><b>Hearing from another session</b><br>He reads it for as long as the agent does</td>
</tr>
</table>

## The rest of the time

<table>
<tr>
<td align="center" width="33%"><img src="docs/idle.gif" alt="A butterfly visits Clawd"><br><b>Waiting for you</b><br>One of 24 small idles, every 40 seconds or so</td>
<td align="center" width="33%"><img src="docs/asleep.gif" alt="Clawd sleeps standing up"><br><b>Five quiet minutes</b><br>He falls asleep</td>
<td align="center" width="33%"><img src="docs/click.gif" alt="Clawd is clicked, smiles and waves"><br><b>You click him</b><br>A smile and a wave. The minis do it too</td>
</tr>
</table>

<details>
<summary><b>See all 24 idles</b></summary>
<br>

![All 24 idles, each with its name](docs/idles.gif)

</details>

<details>
<summary><b>See the nine ways he turns up</b></summary>
<br>

A different one each time a session opens, or he is switched on again. The lift, the sprout and the parcel are rare.

![All nine arrivals, each with its name](docs/arrivals.gif)

</details>

## The wardrobe

![Clawd and his five minis change from gentlemen into pirates, doctors, wizards, elves and bees](docs/wardrobe.gif)

**Right-click Clawd** and his wardrobe opens above the message box, to his left. **Escape**, the close button, or a click elsewhere closes it.

- **Teams** dress all six of them at once: a pirate captain with his sailors, Dr Clawd with his nurses, a queen bee with her workers. There are 19.
- **Sets** are one team member's whole outfit, for whoever you pick at the top.
- **Hats, clothes and accessories:** about 120 of them, one of each kind at a time, for him or for any mini. Click something again to take it off.
- **Favourites:** put a look together, press ☆ Save this look, and it is one click away. Press ★ to take it out again.
- **Undress** him or the selected mini, or everyone at once.

They keep it on in all your sessions, and after a restart: what everyone wears, the favourites and the last tab you looked at are kept in this browser (`localStorage`), and another tab picks a change up as you make it.

## What he looks at

He only ever looks at:

- the kind of a chat node or block (assistant step, tool call, retry, manual compaction, user message), the status of an assistant step, and whether a retry is in flight or a compaction has landed;
- the **name** of a tool, whether it succeeded or failed, and whether a user message came from another session (`source.kind === 'agent-message'`).

He never reads message text, reasoning text, tool arguments or tool output. He opens no files and makes no network requests. His drawings and the wardrobe pictures are generated in the page; React comes from the page's own module table. What he and his minis wear, the favourites, the last arrival and the last wardrobe tab are the only things stored, and only in this browser's `localStorage`; nothing leaves the machine.

## Limits

- **No background-command terminal and no out-of-usage nightcap:** the Harness client snapshots do not expose background shells or account usage windows, so those two scenes are not shown.
- **Subagent messages show as letters:** the Harness does not tell the snapshot which mini a `send_message` target name belongs to, so a message to an agent is drawn as a letter to another session rather than a paper plane or a call.
- **Web only:** he is registered in the web client's `conversation.input.overlay` slot; the terminal and headless surfaces do not draw him.

## Good to know

- **He keeps up:** he finishes the movement he is in before the next thing, within about half a second.
- **Narrow windows** show fewer minis, and **reduced motion** keeps him still.
- He needs a DeepSeek Harness whose web client has the `conversation.input.overlay` slot; developed and tested on 0.3.0-rc.5.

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
