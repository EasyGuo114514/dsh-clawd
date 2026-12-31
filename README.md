[English](README.en.md) | **简体中文**

# dsh-clawd

一只像素 Clawd，站在 **DeepSeek Harness** Web 应用的消息输入框上沿，把智能体正在做的事演出来。点一下，他会挥手；按住他再横向拖，可以给他换个位置；右键他，会打开衣柜，可以给他和五只小 Clawd 换装。你的配色、字体和面板保持原样。

![Clawd 站在消息输入框上沿，衣柜在他上方打开](docs/preview.svg)

<sub>这是他放在真实输入框旁边的原始大小，后面的动图经过放大。</sub>

> 爱好者作品，并非 Anthropic 或 DeepSeek 制作、认可或提供支持。Clawd 和 Claude 标志归 Anthropic 所有。动画引擎和衣柜移植自 [samyin999/busy-clawd](https://github.com/samyin999/busy-clawd)（MIT 许可）。

## 安装

需要已安装 DeepSeek Harness，并且 `dsh` 命令在 `PATH` 中（本版本在 0.3.0-rc.5 上开发和验证）。任选一种：

```sh
# 从 GitHub 安装
dsh plugin --profile web add github:EasyGuo114514/dsh-clawd

# 或者从本仓库的本地检出安装
dsh plugin --profile web add ./dsh-clawd

dsh web
```

在桌面端打开 **插件 → 添加插件**，填 GitHub 地址 `github:EasyGuo114514/dsh-clawd`，或填本地目录。

**卸载：** `dsh plugin --profile web remove dsh-clawd`

`lib/` 是特意提交到仓库的：从 git 安装不会执行构建，而 pnpm 默认也不会为 git 依赖运行 `prepare`，所以构建好的客户端必须随仓库一起提供。

## 智能体干活的时候

<table>
<tr>
<td align="center" width="33%"><img src="docs/thinking.gif" alt="Clawd 站在思考泡泡下面"><br><b>你的消息到了</b><br>他站着开始思考</td>
<td align="center" width="33%"><img src="docs/command.gif" alt="Clawd 在终端前一块巨大的键盘上跳来跳去"><br><b>执行命令</b><br>一台终端</td>
<td align="center" width="33%"><img src="docs/edit.gif" alt="一行红色代码被换成绿色代码"><br><b>编辑文件</b><br>红线出去，绿线进来</td>
</tr>
<tr>
<td align="center"><img src="docs/read.gif" alt="页面上一行高亮内容向下移动"><br><b>读取或搜索</b><br>一行高亮内容</td>
<td align="center"><img src="docs/web.gif" alt="网页加载并滚动"><br><b>浏览网页</b><br>页面正在加载</td>
<td align="center"><img src="docs/thinking-again.gif" alt="Clawd 坐在书桌前，头顶有思考泡泡"><br><b>中途继续思考</b><br>手头的工作停在屏幕上</td>
</tr>
<tr>
<td align="center"><img src="docs/reply.gif" alt="Clawd 在笔记本电脑后面打字，页面写满文字"><br><b>写回复</b><br>一页内容渐渐写满</td>
<td align="center"><img src="docs/compact.gif" alt="Clawd 在软软的笔记本电脑上蹦跳，把一行行文字压成一行"><br><b>压缩上下文</b><br>一批接一批，压得扁扁的</td>
<td align="center"><img src="docs/done.gif" alt="Clawd 离开书桌，蹦两下，冒出几点火花，露出笑容"><br><b>完成</b><br>开心地蹦两下</td>
</tr>
</table>

每轮回复会随机挑五台电脑中的一台，他会一直用到这轮工作结束，即使你中途打断也不换。

## 有子智能体和其他会话时

<table>
<tr>
<td align="center" width="50%"><img src="docs/agents.gif" alt="三只抱着笔记本电脑的小 Clawd 出现、干活、蹦跳，然后离开"><br><b>运行子智能体</b><br>每个子智能体一只小 Clawd，最多五只</td>
<td align="center" width="50%"><img src="docs/failed.gif" alt="一只小 Clawd 的笔记本上亮起红叉，它耸耸肩躲开"><br><b>子智能体失败</b><br>它的笔记本罢工了；如果是会话被停止，屏幕只会暗下去</td>
</tr>
<tr>
<td align="center"><img src="docs/letter-out.gif" alt="另一只小 Clawd 出现在屏幕上，接过一封穿过玻璃的信并阅读"><br><b>发送消息</b><br>他递出一封信，等对方读完</td>
<td align="center"><img src="docs/letter-in.gif" alt="一封信从屏幕里出来，Clawd 读完，对面的那只咧嘴笑了"><br><b>收到其他会话的消息</b><br>对方读多久，他就等多久</td>
</tr>
</table>

## 其余的时候

<table>
<tr>
<td align="center" width="33%"><img src="docs/idle.gif" alt="一只蝴蝶飞到 Clawd 身边"><br><b>等你的时候</b><br>24 种小动作之一，大约每 40 秒来一次</td>
<td align="center" width="33%"><img src="docs/asleep.gif" alt="Clawd 站着睡着了"><br><b>安静五分钟</b><br>他会站着睡着</td>
<td align="center" width="33%"><img src="docs/click.gif" alt="Clawd 被点了一下，笑着挥手"><br><b>你点他一下</b><br>笑一笑，挥挥手。小 Clawd 也会跟着做</td>
</tr>
</table>

<details>
<summary><b>查看全部 24 种小动作</b></summary>
<br>

![全部 24 种小动作，每一种都标了名字](docs/idles.gif)

</details>

<details>
<summary><b>查看他出场亮相的九种方式</b></summary>
<br>

每次打开会话或重新启用他时，会随机换一种亮相方式。坐电梯、发芽和拆包裹比较少见。

![全部九种出场亮相方式，每一种都标了名字](docs/arrivals.gif)

</details>

## 给他挪个位置

他默认站在输入框右端上方。想把他挪开时，**按住他的身体约 0.35 秒，再横向拖动超过 6px**，他才会跟着你走。

- **不是一碰就动：** 普通点击、快速划过、按住后上下滚动、只按不拖，都不会移动他；按满之后竖向乱动也不会改位置。
- **只沿输入框上沿移动：** 他只在当前输入框的宽度内左右移动，会自动停在可见范围内，不会跑出窗口。
- **让开真正的控件：** 他脚下只有绘制出来的像素会接收鼠标事件，空白处和整块舞台都会让点击穿透；原生按钮、输入区和其他插件的控件永远优先。他在回复过程中会自动待在任务队列和输入框上方，绝不盖住“插话发送”等按钮；窗口缩小时也会自动让出空间。
- **记得住：** 松手后的位置存在本浏览器里，刷新和重开仍在。换到更窄的窗口会自动夹回可见范围，换回宽窗口后保留你选的位置。
- **想回原位：** 右键打开衣柜，点 **复位位置**。之后他会回到默认的右侧位置并跟随输入框宽度。
- **点击和右键照旧：** 短按仍然是挥手，小 Clawd 也会挥；右键仍然打开衣柜。位置只影响 Clawd 所在的那一列，衣柜会跟着他走，并自动避开 DSH 顶栏、任务队列和输入框。

### 新会话与性能

- **新会话页面不会浮到标题上：** 他仍站在输入框上沿；避让只认输入区工具栏里真正可见的控件。欢迎标题、工作区选择器和 Clawd 自己的像素都不再被当成障碍物，所以他不会“越开关越往上漂”。
- **动画只画在一块画布上：** 每个动画帧只更新一块 `<canvas>`，不再为每个像素创建或重绘 DOM 节点；画面没变化时连画布也不重绘。测量避让时的多次布局通知会合并到下一帧，静止或后台时降低活动频率，挥手和移动时才按帧刷新。

## 衣柜

![Clawd 和他的五只小 Clawd 从绅士变成海盗、医生、魔法师、精灵和蜜蜂](docs/wardrobe.gif)

**右键 Clawd**，衣柜会在输入框上方、靠近他的位置打开。按 **Esc**、点右上角关闭按钮，或点面板外面都能关掉。普通会话里它会避开顶部栏、输入框和任务队列；在空间不足的新会话欢迎页或矮窗口里，会改为完整的视口对话框，保留足够高度并在面板内滚动，不会为了挤在输入框上方而把标签页压扁，也不会被 DSH 标题遮住。

- **中文界面：** 标题、标签页、19 个团队名、套装、约 120 件帽子、衣服和配饰、按钮、空状态与无障碍标签全部是中文。保存的穿搭只用内部 id，改显示名称不会弄丢你已经穿上的东西或收藏。
- **团队：** 一键给六只一起换装：海盗船长配水手、Clawd 医生配护士、蜜蜂女王配工蜂……一共 19 个团队。
- **套装：** 某个团队成员的全套穿搭，可以只给顶部选中的那一位。
- **帽子、衣服、配饰：** 一共约 120 件，每类同一时间穿一件，可以给他穿，也可以给任意一只小 Clawd 穿。再点一次已经穿上的那件就脱下来。
- **收藏：** 搭好一套喜欢的造型，点 ☆ 保存这套穿搭，之后一键就能穿回来；点 ★ 可以移出收藏。
- **脱装：** 可以给他或当前选中的小 Clawd 脱掉，也可以一键让所有 Clawd 全部脱掉。
- **保存：** 穿戴、收藏和上次看到的标签页存在本浏览器的 `localStorage` 里，所有会话和重启后都还在；同一浏览器的另一个标签页改了，这边也会同步。

## 他会看什么

他只看这些：

- 聊天节点或块的类型（助手步骤、工具调用、重试、手动压缩、用户消息）、助手步骤的状态、是否有重试正在进行、压缩是否已经落地；
- **工具的名称**、执行成功还是失败，以及消息是否来自另一个会话（`source.kind === 'agent-message'`）。

他从不读取消息正文、推理文本、工具参数或工具输出，不打开文件，也不发起网络请求。画面和衣柜图片都在页面内现场生成，React 复用的是页面自己的模块表。唯一保存的东西是：他和每只小 Clawd 的穿戴、收藏的穿搭、你拖到的位置、上次出场方式和衣柜上次停留的标签页；这些只写进本浏览器的 `localStorage`，不会离开本机。

## 已知限制

- **没有后台命令终端，也没有额度用尽的睡帽：** Harness 客户端快照没有暴露后台 shell 或账户额度周期，所以不画这两个场景。
- **子智能体消息画成信件：** Harness 没有告诉快照某个 `send_message` 的目标名字对应哪只小 Clawd，因此发给子智能体的消息会画成寄给另一个会话的信，而不是纸飞机或电话。
- **仅 Web 端：** 他注册在 Web 客户端的 `conversation.input.overlay` 插槽里，终端和无界面环境不会显示。

## 使用须知

- **他反应很快：** 当前动作收尾后会接上下一个状态，通常在约半秒内。
- **窗口较窄** 时显示的小 Clawd 会变少；**启用“减弱动态效果”** 时他会保持静止。
- 需要 Web 客户端带 `conversation.input.overlay` 插槽的 DeepSeek Harness；本版在 0.3.0-rc.5 上开发和验证。
- **npm 注册表上暂时还没有这个包：** 目前请用上面的 `github:` 地址或本地目录安装。预编译的 `.tgz` 包附在 GitHub Releases；npm 发布仍待配置凭据。

## 开发

```sh
npm install --no-save esbuild
npm run build     # 生成 lib/client.js 和 lib/index.js
npm test          # 20 项测试：活动映射、信件、衣柜图片、中文文案、存储、拖动判定和衣柜布局
```

| 文件 | 内容 |
|---|---|
| `src/client/index.tsx` | 注册到 `conversation.input.overlay` |
| `src/client/Clawd.tsx` | 用单块画布按需逐帧绘制、处理点击和拖动、打开衣柜，并测量需要避让的 DSH 工具栏 |
| `src/client/activity.ts` | 把会话和聊天快照转换成他演的动作 |
| `src/client/Wardrobe.tsx` | 衣柜面板，使用页面自己的 React 和主题 token |
| `src/client/wardrobe-view.ts` | 衣柜的图片、卡片和名称 |
| `src/client/zh.ts` | 衣柜全部中文显示名；只改文字，不改引擎 id |
| `src/client/placement.ts` | 拖动阈值、可见范围夹取、像素命中判定与衣柜布局 |
| `src/client/closet.ts` | 穿戴、收藏和位置的本地存储 |
| `src/engine/` | 从 busy-clawd 移植的动画引擎和衣柜数据 |
| `src/index.js` | 打包结果的 Host 部分，不做任何事 |

## 许可

代码使用 [MIT 许可](LICENSE)。该许可不覆盖 Clawd 角色形象或 Claude 标志，这些属于 Anthropic。原项目的版权与许可声明保留在仓库中；本项目是独立的衍生作品，不是 Anthropic、DeepSeek 或 busy-clawd 原作者的官方发行。
