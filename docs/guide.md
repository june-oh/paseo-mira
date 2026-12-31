# Mira · User guide

**English** · [한국어](guide.ko.md) · [日本語](guide.ja.md) · [简体中文](guide.zh-CN.md)

[← Back to README](../README.md) · [Changelog](../CHANGELOG.md)

In Paseo, select **Settings → Sidebar → View → Icon sidebar**.

## Follow along on your phone

English video with a sample race registration project. Select a time to jump to that step.

- [0:00](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4#t=0) Find the sidebar tabs
- [0:07](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4#t=7) Review a build command and decide whether to allow it
- [0:22](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4#t=22) Choose a race distance and submit the answer
- [0:39](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4#t=39) Clear one notice without removing the chat
- [0:54](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4#t=54) Ask for a conversion in a separate chat
- [1:10](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4#t=70) Hold Reply to quote a single paragraph

## Contents

- [Permissions and questions](#permissions-and-questions)
- [Review completed chats in order](#review-completed-chats-in-order)
- [Open a web preview on your phone](#open-a-web-preview-on-your-phone)
- [Reply, undo and check the context](#reply-undo-and-check-the-context)
- [Side questions](#side-questions)
- [Find the right chat before you send](#find-the-right-chat-before-you-send)
- [Swipe right for actions on iOS and Android](#swipe-right-for-actions-on-ios-and-android)
- [Find a workspace by its tools](#find-a-workspace-by-its-tools)
- [Set up the sidebar](#set-up-the-sidebar)
- [Keep favorite plugins visible](#keep-favorite-plugins-visible)
- [Keep the names you chose](#keep-the-names-you-chose)
- [Data and model use](#data-and-model-use)
- [Credits](#credits)

## Permissions and questions

To check a command, expand the request in **Approval**. Choose **Accept** or **Deny**. For a question, expand **Needs reply**, select an option or enter your own answer, then send it. You can keep the current chat open.

**Follow-up** collects new answers that end with a question or contain a choice form. Tap a row to reply in the original chat. Opening it or checking off all completed results leaves the reminder in place. Send a message or check off that reminder to clear it. Mira detects requests locally and may miss or misclassify them. It stores the turn ID and last user message time in chat metadata, without calling a model.

![Approval and Needs reply in the sidebar](../assets/activity.png)

## Review completed chats in order

Open **Recent** to see the last five chats you wrote in. When another agent finishes, the order stays the same. Select **Previous chat** to go back to the chat you just left. Select **Show more** for another five or **Collapse** to return to five. A chat can also appear under its current status.

On desktop and iPad, a chat you open from **Completed** stays in the list until you switch chats. On phones it leaves when you open it.

Tap the check mark next to a completed chat to clear its notice. The ring turns green and the row disappears. In Completed, the **My chats** and **Subagents** headings each have a **Check all off** button. You can clear subagents while collapsed. The other group and new results stay unread. Mira remembers what you checked on all devices connected to this host. A new result brings the chat back. Paseo keeps its own dot until you open the chat.

Mira groups chats created by another agent under **Subagents** until you send a message there. This group starts collapsed in Running, Background and Completed. Approvals and questions stay visible. Side questions stay with your own chats.

**Running** shows agents working on a reply. **Background** shows sessions with a command, monitor or subagent still running after the reply. **Completed** shows unread completion notices. Errors have their own count. Each session counts toward one status. Child agents and hidden helpers stay out of the list.

![Checking off the site build leaves Registration unread](../assets/completed.png)


## Open a web preview on your phone

Open the chat from **Completed**. Tap the HTML link in the answer. To view a page from your PC, install [Lobi](https://github.com/june-oh/paseo-local-view) separately on the host. Allow Lobi on your phone and select it as the HTML viewer. Lobi also opens localhost links. Return to the chat and tap **Reply** to request changes.

Paseo handles image links. If tapping a link only copies its path, turn off **Plugin markdown for replies** in Better Paseo. Mira does not add a separate file button.

## Reply, undo and check the context

**Reply** and **Undo** sit under each answer. **Context** sits above the message box.

- **Reply** attaches the answer above the button to your message, like a file. Tap the x to remove it. To quote one part, or an older message, press and hold it. A long message opens into its paragraphs, list items and table rows, so you can quote one part. The agent gets 80 characters at most, so a reply adds little to the context. To bring in the last answer of another chat, tap + and then **Reply**. The agent gets up to 4,000 characters of that answer.
- **Undo** takes back the message before that answer, and everything after it. Mira tells you how many messages it will remove. It also works while an answer is still running. File restoration depends on host support. Messages from before a provider switch are excluded. If you have a draft, copy the original text first. Reattach any images. Your text goes back into an empty message box. After an undo, you can only undo messages that you send after it. Choose what to undo, then confirm. Cancel to keep the conversation as it is.
- **Context** shows how much of the context window you have used. Tap it to see how much space messages, tools, skills and memory files take up. Agents other than Claude show only the total.

![Reply and Undo under an answer](../assets/reply.png)

Mira adds a row with the buttons to the chat when an answer ends. The model does not get this row. Answers from before 1.6.0 have no row, so only the last one has buttons. If you remove Mira, Paseo shows "Plugin timeline item unavailable." in place of each row. To stop new rows, turn off **Reply and Undo under every answer** in the Mira settings.

We tested these buttons on an Android emulator, and dictation with Live Dictation on the desktop layout. We have not tested them on an iPhone.

## Side questions

Search by workspace name or chat title. Tap a result to open it without sending a message. On a supported keyboard, use the arrow keys to select a result and Enter to open it. With no selection, Enter sends a side question. The send button always sends the question.

Type in **Search / Quick ask** or tap the microphone. While dictating, tap × to cancel and keep your draft. Canceling also stops a pending send. On desktop, Mira uses [Live Dictation](https://github.com/june-oh/paseo-live-dictation) if you have it, and the words appear while you speak. Everywhere else it uses the dictation of Paseo.

Ask another question while you wait. Mira shows short answers in full and the first line of longer ones. Tap to expand. The newest question stays open. Older answers fold, and **Earlier questions** collects everything beyond the five most recent questions. A green dot marks an unread answer.

Questions continue in the chat shown above the input. Tap **+ New chat** to change topics. Tap **Ask more about this** on an older answer to return to that chat. X closes only the row. When the sidebar first connects after Mira starts or when you start a new side chat, Mira archives single-question chats after at least 12 hours of inactivity. Chats with follow-ups, running or background work, or pending requests stay out of automatic archiving.

Side chats appear in **Recent**. Use **…** to rename one. **Keep working in this session** disables automatic archiving and model switching. The original instructions stay in effect.

**Continue in a regular chat** lets you choose a workspace and model. Review and edit up to eight recent messages before placing them in a new draft. Long messages may be shortened. Nothing sends automatically. The original chat, files and running tasks stay in place.

A side question asks for approval before it runs a command or changes a file. To change this, open the Mira settings and set **Side question permissions** to **Never ask (bypass)**. Then it does both without asking.

If you go on after a long rest and the provider dropped its prompt cache, the question starts on the light model again. Mira reads the cache time from the Claude Code log (5 minutes or 1 hour). For Codex it assumes 30 minutes, and for others 1 hour.

![Search for the Race results chat](../assets/search.png)


## Find the right chat before you send

You start typing about GPU memory and realize you're still in a design chat. Select **Find chat** above the input. Mira compares your draft with open chat titles on the same host. Pick a match to copy the text into an empty draft. If the destination already has a draft, Mira opens it without overwriting it. The original stays where you wrote it. You decide when to send.

On a phone, the chat title appears briefly when it differs from the workspace name. Check it before you type.

## Swipe right for actions on iOS and Android

Swipe a row **from left to right (→)** to see the available actions. Tap **More**, or press and hold the row, to see all actions as a list.

- **Workspace** · The buttons are **New chat** and **More**. For a new chat, choose a model. **More** also lets you pin or unpin the workspace, change its icon or archive it. With two or more pinned workspaces, swipe right on a pinned row to see **Reorder**.
- **Chat** · The buttons are **Archive** and **More**. **More** also lets you rename the chat from its content, change its icon, copy the title or copy the agent ID.

Swipe more than half the sidebar width and reach the rightmost 10% to see the archive prompt. Release there to archive immediately. Drag back until the prompt disappears to cancel. Menu actions and managed worktrees still require confirmation before archiving.

Swipe left on an open row to close its buttons first. Tap the trash icon above the mobile input and confirm to clear unsent text. Swipe **from right to left (←)** to close the sidebar. Scroll vertically through activity and workspaces in one list. When you reopen the drawer, Mira remembers which activity you selected.

On phones, Mira temporarily switches to the default sidebar when a long plugin list leaves too little space to scroll. Collapse **Plugins** to return to Mira.

On mobile, swipe right on a participating plugin’s row to pin it. Other plugins may only support pinning on desktop.

## Find a workspace by its tools

Two workspaces can both say **Research**. The arXiv badge tells you where you left your papers. Python and NVIDIA CUDA mark the training run.

Select a workspace to expand its chats. If the only open chat is outside the agent group, select its title to open it directly. If there are no chats, the workspace opens. Search 58 categories across all four languages. Use labels such as `[ASR Research]` and `[ASR Dev]` to tell projects apart.

Select a workspace icon to choose a topic, category or service logo. The icons are in seven capsule tabs. Tap a tab to see its groups, or search all tabs at once. There are 306 logos. Select the arrow beside the time to see conversations in a workspace with two or more sessions. **Previous chats** includes conversations without an open tab.

Use **Subagents → Clean up** inside a workspace to limit the list to that workspace.

The broom beside **Pinned** or **Workspaces** lists inactive workspaces and finished subagents. Select chats marked **You replied** individually, even when you use **Select all**. Unchecking a row keeps it excluded across devices on the same host. Deselect all applies once. Select all respects saved exclusions. Recheck an excluded row to allow cleanup of linked items.

**Archive** removes items from the list and includes every chat in a selected workspace. Confirm once to see progress. Mira skips active, current and pending chats. Workspace cleanup also skips the current workspace, managed worktrees and terminals. Clean up nested subagents from the bottom up. Choose **Stop archiving** or × to stop the next batch. Requests already sent may still finish.

## Set up the sidebar

Choose **Icon sidebar** in Paseo 0.21.5 or later. The interface follows the app language in English, Korean, Japanese and Simplified Chinese. The screenshots use English sample data. We tested the Windows desktop app. We have not verified macOS or Linux.

With two or more pinned workspaces, tap ☰ on a phone or swipe right in the app and choose **Reorder**. The arrows above the pinned list also change the order across devices. On desktop, drag within a group. An expanded workspace folds while you drag it and reopens when you drop it or press Escape to cancel. **Compact** hides the tags and reduces row spacing. Inactive icons turn gray after three days. Change the interval in **Sidebar appearance**.

If you switch back to the default sidebar, Paseo can still show the tags saved on each workspace.

## Keep favorite plugins visible

On desktop, pin the plugins you use most, then collapse **Plugins**. Your pins stay visible. To find a conversation that needs permission, select **Approval** at the top of the sidebar.

## Keep the names you chose

Mira shortens the first request once for new chats and workspaces. Start a title with a category like `[Research] GPU memory` to keep it intact. Mira leaves custom titles alone and defers to Context Titles when that plugin is enabled.

Under **Shared AI model and automation**, choose one provider and model for classification, optional title refinement and chat matching. Mira puts recommended models first and hides options Paseo reports as unavailable. A fixed provider stays fixed.

## Data and model use

**Previous chat** saves the last pair of chat IDs on the host. Switching chats on another device can change this shortcut. Local matching and basic titles need no model call. **Ask AI to match** sends the draft and the current and candidate titles to the selected model. AI title refinement is off by default. When it is on, and when you rename a chat by hand, Mira sends up to 800 characters of the first request. Provider charges may apply. Search uses local names and titles. Only sending a question starts a model request.

To read the parts of the context, Mira runs `claude -p "/context"` on a copy of the chat. It uses no tokens and does not save the copy. Dictation sends the sound to the speech service that you set in Paseo, or to Live Dictation on your host. To pick a chat icon, automatic classification sends the chat title and up to 800 characters of the first request.

Icons and tags live in workspace metadata. Your device remembers the order, display preferences and plugin pins. Desktop right-click menus, drag controls and plugin pinning depend on Paseo's sidebar layout. An update may affect them. The order of the pinned workspaces is on the host.

Automatic classification is off by default. Under **Shared AI model and automation**, choose a provider and model before enabling it or running a batch. The automatic model option picks a lightweight model from available providers. When a request goes out, automatic classification fills missing categories and chat icons, also for chats and workspaces that an agent made. It skips manual selections.

**Ask AI** previews suggestions before you save. Each classification sends the workspace title, workspace name, project name and recognized service tags to the model provider. Charges may apply. The plugin uses a temporary background agent and tries to delete it with the Paseo CLI. If deletion fails, it tries to archive the agent.

## Credits

| Work | Author and license | What Mira uses |
| --- | --- | --- |
| [Tidy Voice Prompt](https://github.com/YoungCatChen/paseo-tidy-voice-prompt) | YoungCat CHEN, MIT | The way to find the audio module of the app, in `client/microphone.ts`. |
| [Message Edit](https://github.com/UESTC-Simon/paseo-message-edit) | Shiteng Lu, MIT | The way to find the port of the host and connect, in `server/host.ts`. |
| [Simple Icons](https://simpleicons.org/), [SVG Logos](https://github.com/gilbarbara/logos), [selfh.st icons](https://selfh.st/icons/) | See the [list of logos](../licenses/LOGOS.md) | The service logos. |

The license texts are in [licenses](../licenses). Mira itself is under Apache-2.0. Trademarks belong to their owners.
