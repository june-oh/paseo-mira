**Act where you look.** Mira puts each button next to the thing you read. You approve in the list, reply under the answer and ask on the side.

*Mira* is Spanish for "look". Mira shows you which chat needs you, and which one is done.

Mira follows one rule: it looks and works like a part of Paseo. We build each feature to be as easy on a phone as on a computer, and to do the same thing on both.

## Find a workspace by its tools

Two workspaces can both say **Research**. The arXiv badge tells you where you left your papers. Python and NVIDIA CUDA mark the training run.

![The service badges distinguish paper review from model training](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/icons.png)

Select a workspace to expand its chats. Mira shows the only open chat by title and opens it directly or opens the workspace if it has no chats. Search 58 categories across all four languages. Use labels such as `[ASR Research]` and `[ASR Dev]` to tell projects apart.

Select a workspace icon to choose a topic, category or service logo. The icons are in seven capsule tabs. Tap a tab to see its groups, or search all tabs at once. There are 306 logos. Select the arrow beside the time to see conversations in a workspace with two or more sessions. **Previous chats** includes conversations without an open tab.

## Swipe right for actions on iOS and Android

Swipe a row **from left to right (→)** to see two buttons. Tap **More**, or press and hold the row, to see all actions as a list.

- **Workspace** · The buttons are **New chat** and **More**. For a new chat, choose a model. **More** also lets you pin or unpin the workspace, change its icon or archive it.
- **Chat** · The buttons are **Archive** and **More**. **More** also lets you rename the chat from its content, change its icon, copy the title or copy the agent ID.

Swiping never archives anything. Tap **Archive**, check the name and confirm.

Swipe left on an open row to close its buttons first. Tap the trash icon above the mobile input and confirm to clear unsent text. Swipe **from right to left (←)** to close the sidebar. Scroll vertically through activity and workspaces in one list. When you reopen the drawer, Mira remembers which activity you selected.

On phones, Mira temporarily switches to the default sidebar when a long plugin list leaves too little space to scroll. Collapse **Plugins** to return to Mira.

On an iPhone, we confirmed scrolling and answering a question. We tested the menus on an Android emulator. Plugin pinning requires the desktop app.

## Review completed chats in order

![Recent lists the chats you wrote in last. Approval shows the command with Deny and Accept. Needs reply shows the question with its options](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/activity.png)

**Recent** shows the five chats you wrote in most recently, including closed chats. Select **Show more** for another five or **Collapse** to return to five. Finishing a task leaves the order alone. A chat can also appear under its current status.

Select **Completed** to review unread results one by one. A chat stays in the list while you read it and leaves when you switch away. Mira keeps your selection when you return.

To clear a chat without opening it, tap its check mark. **Check all off** clears the whole list. The host remembers this, so your other devices show the same. When the chat completes again, it comes back. Paseo keeps its own dot in the default sidebar until you open the chat.

Tabs that an agent opened, and that you never wrote in, stay together in one line, **Agent tabs**. Tap it to see them. They do not count in the number on **Completed**.

![Completed has a check mark on each chat and Check all off below. Agent tabs are folded into one line](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/completed.png)

**Approval** lists permission requests. **Needs reply** lists questions. Tap a row in either tab to respond without opening the chat.

**Running** shows agents working on a reply. **Background** shows sessions with a command, monitor or subagent still running after the reply. **Completed** shows unread completion notices. Errors have their own count. Each session counts toward one status. Child agents and hidden helpers stay out of the list.

## Reply, undo and check the context

**Reply**, **Undo** and **Open** sit under each answer. **Context** sits above the message box.

- **Reply** attaches the answer above the button to your message, like a file. Tap the x to remove it. To quote one part, or an older message, press and hold it. A long message opens into its paragraphs, list items and table rows, so you can quote one part. The agent gets 80 characters at most, so a reply adds little to the context. To bring in the last answer of another chat, tap + and then **Reply**. The agent gets up to 4,000 characters of that answer.
- **Undo** takes back the message before that answer, and everything after it. It tells you how many messages go. It also works while an answer is still running. Choose the chat only, or the chat and the files. Your text goes back into an empty message box. After an undo, you can only undo messages that you send after it.
- **Open** shows the HTML files and pictures that the answer names. One file opens at once. For more files you get a list. You see the button only when a file exists. It opens the file tab of Paseo, also for files outside the workspace. Use it when a tap on a link in an answer only copies the link.
- **Context** shows how full the context window is. Tap it for the parts: messages, tools, skills, memory files and more. Agents other than Claude show only the total.

To ask something else without leaving the chat, use the side question box under the tabs. Type, or tap the microphone. On desktop, Mira uses [Live Dictation](https://github.com/june-oh/paseo-live-dictation) if you have it, and the words appear while you speak. Everywhere else it uses the dictation of Paseo.

Each question moves up into its own line, and the box is free for the next one. You can ask again while an answer is on its way. A green dot tells you that the answer is there. Tap the line to read it. 

Each question gets its own chat, so it does not carry the questions before it. To go on from an answer, tap **Ask more about this**. The next question then goes to the same chat. When you tap X on an answer, Mira archives its chat, unless you opened it or asked more. Mira also archives a side chat after one day without a new message, or after one week if you asked more in it. This happens when you ask the next question. You can find these chats in the archive of Paseo.

A side question asks for approval before it runs a command or changes a file. To change this, open the Mira settings and set **Side question permissions** to **Never ask (bypass)**. Then it does both without asking.

If you go on after a long rest and the provider dropped its prompt cache, the question starts on the light model again. Mira reads the cache time from the Claude Code log (5 minutes or 1 hour). For Codex it assumes 30 minutes, and for others 1 hour.

Mira adds a row with the buttons to the chat when an answer ends. The model does not get this row. Answers from before 1.6.0 have no row, so only the last one has buttons. If you remove Mira, Paseo shows "Plugin timeline item unavailable." in place of each row. To stop new rows, turn off **Reply, Undo and Open under every answer** in the Mira settings.

We tested these buttons on an Android emulator, and dictation with Live Dictation on the desktop layout. We have not tested them on an iPhone.

## Find the right chat before you send

![Find chat offers to copy the draft or open a chat that already has one](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/chat.png)

You start typing about GPU memory and realize you're still in a design chat. Select **Find chat** above the input. Mira compares your draft with open chat titles on the same host. Pick a match to copy the text into an empty draft. If the destination already has a draft, Mira opens it without overwriting it. The original stays where you wrote it. You decide when to send.

## Keep favorite plugins visible

![Six plugins expanded and the same list collapsed with two pins](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/plugins.png)

On desktop, pin the plugins you use most, then collapse **Plugins**. Your pins stay visible. To find a conversation that needs permission, select **Approval** at the top of the sidebar.

## Set up the sidebar

Choose **Icon sidebar** in Paseo 0.21.5 or later. The interface follows the app language in English, Korean, Japanese and Simplified Chinese. The screenshots use English sample data. We tested the Windows desktop app. We have not verified macOS or Linux.

To order the pinned workspaces, tap the arrows next to **Compact**. It works on the phone too, and all your devices show the same order. On desktop, you can also drag items within a group. Press Escape to cancel. **Compact** hides the tags and reduces row spacing. Inactive icons turn gray after three days. Change the interval in **Sidebar appearance**.

![The arrows next to Compact open a list. Move each pinned workspace to the top, up or down](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/pins.png)

![Previous chats in standard and compact views](https://raw.githubusercontent.com/june-oh/paseo-mira/main/assets/sessions.png)

If you switch back to the default sidebar, Paseo can still show the tags saved on each workspace.

## Keep the names you chose

Mira shortens the first request once for new chats and workspaces. Start a title with a category like `[Research] GPU memory` to keep it intact. Mira leaves custom titles alone and defers to Context Titles when that plugin is enabled.

Under **Shared AI model and automation**, choose one provider and model for classification, optional title refinement and chat matching. Mira puts recommended models first and hides options Paseo reports as unavailable. A fixed provider stays fixed.

## Data and model use

Local matching and basic titles need no model call. **Ask AI to match** sends the draft and the current and candidate titles to the selected model. AI title refinement is off by default. When it is on, and when you rename a chat by hand, Mira sends up to 800 characters of the first request. Provider charges may apply. The **Quick side question** box sends your text and up to five chat titles to the selected model when you press Enter.

To read the parts of the context, Mira runs `claude -p "/context"` on a copy of the chat. It uses no tokens and does not save the copy. Dictation sends the sound to the speech service that you set in Paseo, or to Live Dictation on your host. To pick a chat icon, automatic classification sends the chat title and up to 800 characters of the first request.

Icons and tags live in workspace metadata. This device remembers the order, display preferences and plugin pins. Desktop right-click menus, drag controls and plugin pinning depend on Paseo's sidebar layout. An update may affect them. The order of the pinned workspaces is on the host.

Automatic classification starts off. Under **Shared AI model and automation**, choose a provider and model before enabling it or running a batch. The automatic model option picks a lightweight model from available providers. When a request goes out, automatic classification fills missing categories and chat icons, also for chats and workspaces that an agent made. It skips manual selections.

**Ask AI** previews suggestions before you save. Each classification sends the workspace title, workspace name, project name and recognized service tags to the model provider. Charges may apply. The plugin uses a temporary background agent and tries to delete it with the Paseo CLI. If deletion fails, it tries to archive the agent.

## Credits

| Work | Author and license | What Mira uses |
| --- | --- | --- |
| [Tidy Voice Prompt](https://github.com/YoungCatChen/paseo-tidy-voice-prompt) | YoungCat CHEN, MIT | The way to find the audio module of the app, in `client/microphone.ts`. |
| [Message Edit](https://github.com/UESTC-Simon/paseo-message-edit) | Shiteng Lu, MIT | The way to find the port of the host and connect, in `server/host.ts`. |
| [Simple Icons](https://simpleicons.org/), [SVG Logos](https://github.com/gilbarbara/logos), [selfh.st icons](https://selfh.st/icons/) | See the [list of logos](https://github.com/june-oh/paseo-mira/blob/main/licenses/LOGOS.md) | The service logos. |

The license texts are in [licenses](https://github.com/june-oh/paseo-mira/tree/main/licenses). Mira itself is under Apache-2.0. Trademarks belong to their owners.
