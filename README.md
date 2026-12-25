# Mira for Paseo

[![Latest release](https://img.shields.io/github/v/release/june-oh/paseo-mira?style=flat-square&label=release&labelColor=25262A&color=C83E12)](https://github.com/june-oh/paseo-mira/releases/latest)
[![Paseo 0.21.5 or later](https://img.shields.io/badge/Paseo-0.21.5%2B-455469?style=flat-square&labelColor=25262A)](#install)
![Four languages](https://img.shields.io/badge/i18n-4_languages-455469?style=flat-square&labelColor=25262A)
![Desktop, iOS and Android](https://img.shields.io/badge/platforms-desktop_%C2%B7_iOS_%C2%B7_Android-455469?style=flat-square&labelColor=25262A)
[![Changelog](https://img.shields.io/badge/changelog-newest_first-455469?style=flat-square&labelColor=25262A)](CHANGELOG.md)

**Find workspaces by their tools. Pick up where you left off.**

*¡Mira!* is Spanish for "Look!". Mira shows you which chat needs you, and which one is done. Paseo is a Spanish word too. It means a walk.

Mira follows one rule: it looks and works like a part of Paseo. We build each feature to be as easy on a phone as on a computer, and to do the same thing on both.

[![Mira for Paseo tour. Recent keeps the chat you wrote in first, approvals and results get their own tabs, service badges tell Research workspaces apart and pinned plugins stay visible.](docs/mira-tour.webp)](https://github.com/june-oh/paseo-mira/releases/download/v1.4.0/Mira-1.4.0.mp4)

[Watch with sound · 26 seconds](https://github.com/june-oh/paseo-mira/releases/download/v1.4.0/Mira-1.4.0.mp4) · [Before and after](assets/workspaces.png) · [한국어](OVERVIEW.ko.md) · [日本語](OVERVIEW.ja.md) · [简体中文](OVERVIEW.zh-CN.md)

## What's new in 1.7

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) **Ask again while an answer is on its way.** Each side question gets its own line above the box. A green dot tells you that the answer is there.
- **Start light after a break.** When a side chat rested too long, the next question starts on the light model again.
- **Recent shows only your own chats.** Side questions no longer take a place there.

## What's new in 1.6

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) **Reply and Undo under every answer.** Before, only the last answer had them.
- **Reply to one message.** Tap **Reply** under an answer to attach it to your message. Press and hold to quote one part.
- **Undo from any answer.** Tap **Undo** under it. Choose the chat only, or the chat and the files.
- **Attach an answer from another chat.** Tap + in the message box, then **Reply**.

## What's new in 1.5

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) **Approve and answer in the list.** Tap a row in **Approval** or **Needs reply**, and it opens in place.
- **See what fills the context.** A button above the message box shows how full it is. Tap it for the parts.
- **Speak a side question.** With [Live Dictation](https://github.com/june-oh/paseo-live-dictation) on desktop, the words appear while you speak.
- **An icon for each chat.** Mira picks one from the first request. You can change it.

[Full changelog](CHANGELOG.md)

## Install

Mira requires Paseo 0.21.5 or later. Plugins run on your Paseo host. Review the source before installing.

```sh
paseo plugin add git:june-oh/paseo-mira
```

Open **Settings → Sidebar → View** and choose **Icon sidebar**.

The comparison shows the same nine sample workspaces in Paseo 0.21.5. We captured the left side before installing Mira. On the right, we chose icons and service badges for each workspace.

<details>
<summary>What if I switch back to the default sidebar?</summary>

Paseo can still display the tags saved on each workspace. Switching views keeps that metadata.

<img src="assets/default-with-tags.png" width="320" alt="The default Paseo sidebar with saved category and service tags">

</details>

## Get back to the chat you wrote in

You ask about GPU memory, then a staging check finishes in another chat. **Recent** keeps your GPU question first. It shows the five chats you wrote in most recently, including closed chats. Select **Show more** for five more or **Collapse** to return to the first five. Reading a reply or switching tabs leaves the order alone.

![Recent lists the chats you wrote in last. Approval shows the command with Deny and Accept. Needs reply shows the question with its options](assets/activity.png)

Open **Approval** for permission requests or **Needs reply** for questions. Tap a row to accept, deny or answer without opening the chat. A **Completed** row shows the last answer in one line. To read results one by one, choose **Completed**. Mira remembers your selection when you come back. A completed chat stays in the list while you read it and leaves when you switch to another chat. The tab disappears after the last one.

## Tell similar workspaces apart

Two workspaces share the Research tag. Look for **arXiv** to get back to your papers, or **Python** and **NVIDIA CUDA** to check on training.

![The service badges distinguish paper review from model training](assets/icons.png)

Click a workspace icon to pick a topic or service. Search 58 categories in English, Korean, Japanese or Simplified Chinese. Pair a subject with an activity to distinguish `[ASR Research]` from `[ASR Dev]`. The service picker has 305 logos in 16 groups.

Select a workspace to see its conversations before you switch. With one open chat, Mira shows its title first and opens it directly. If it has none, Mira opens the workspace. Find closed tabs under **Previous chats**.

## Keep favorite plugins visible

On desktop, pin the plugins you use and collapse **Plugins**. In this example, two more workspaces fit below the pinned plugins.

![Six plugins expanded and the same list collapsed with two pins](assets/plugins.png)

## Customize the sidebar

Switch to **Compact** to hide tags and fit more rows on screen. Drag a row within its group to reorder it on desktop. Press Esc to cancel. Icons fade after three days of inactivity. Change the interval in **Sidebar appearance**.

![Previous chats in standard and compact views](assets/sessions.png)

## Swipe right for actions on iOS and Android

Swipe **from left to right (→)** or hold a row to reveal actions on its left edge.

- **Workspace** · Tap **+** and choose a model to start an empty chat. You can also pin or unpin the workspace, change its icon or archive it.
- **Chat** · Rename the chat from its content, change its icon, copy the title, copy the agent ID or archive the chat.

On a computer, right-click the row. The menu of Paseo opens with **Rename from chat** added. To change an icon, click it.

Swiping never archives anything. Tap the orange archive icon, check the name and confirm.

Swipe left across an open row to close its menu. With the menu closed, swipe left to dismiss the sidebar. Scroll vertically through activity and workspaces in one list. When you reopen the drawer, Mira remembers which activity you selected.

![Mobile row menus and swipe directions for workspaces and chats](assets/mobile.png)

Pasted the wrong text on your phone? Tap the trash icon above the input and confirm. Mira clears the unsent text and keeps your attachments and chat history.

## Reply, undo and check the context

**Reply** and **Undo** sit under each answer. **Context** sits above the message box.

![Reply and Undo under an answer, and the attached answer in the message box](assets/reply.png)

- **Reply** attaches the answer above the button to your message, like a file. Tap the x to remove it. To quote one part, or an older message, press and hold it. A long message opens into its paragraphs, list items and table rows, so you can quote one part. The agent gets 80 characters at most, so a reply adds little to the context. To bring in the last answer of another chat, tap + and then **Reply**. The agent gets up to 4,000 characters of that answer.
- **Undo** takes back the message before that answer, and everything after it. It tells you how many messages go. It also works while an answer is still running. Choose the chat only, or the chat and the files. Your text goes back into an empty message box. After an undo, you can only undo messages that you send after it.
- **Context** shows how full the context window is. Tap it for the parts: messages, tools, skills, memory files and more. Agents other than Claude show only the total.

Mira adds a row with the buttons to the chat when an answer ends. The model does not get this row. Answers from before 1.6.0 have no row, so only the last one has buttons. If you remove Mira, Paseo shows "Plugin timeline item unavailable." in place of each row. To stop new rows, turn off **Reply and Undo under every answer** in the Mira settings.

## Ask a side question

To ask something else without leaving the chat, use the side question box under the tabs. Type, or tap the microphone. Turn on the rabbit for a quick model. On desktop, Mira uses [Live Dictation](https://github.com/june-oh/paseo-live-dictation) if you have it, and the words appear while you speak. Everywhere else it uses the dictation of Paseo.

Each question moves up into its own line, and the box is free for the next one. You can ask again while an answer is on its way. A green dot tells you that the answer is there. Tap the line to read it. If the chat rested so long that the provider dropped its prompt cache, the next question starts on the light model again. Mira reads the cache time from the Claude Code log (5 minutes or 1 hour). For Codex it assumes 30 minutes, and for others 1 hour.

![Two questions run while you type a third. Then green dots mark the answers. A tap opens one](assets/side-questions.png)

## Find the right chat for a draft

You wrote a question about GPU memory in a design chat. Select **Find chat** above the input. Mira compares your draft with open chat titles on the same host.

![Find chat offers to copy the draft or open a chat that already has one](assets/chat.png)

Choose a match to copy your text into an empty draft. If the destination already has a draft, Mira opens the chat and leaves both drafts untouched. You decide when to send.

## Activity reference

| Status | What it means |
| --- | --- |
| Approval | An agent needs permission to continue. |
| Needs reply | An agent has a question for you. |
| Running | An agent is starting or working on a reply. |
| Background | A command, monitor or subagent is still running after the reply. |
| Completed | You have an unread completion notice, or you are reading one. |
| Error | A session reported an error. |

Each agent counts toward one status. Recent is a separate list, so a chat can appear there and under a status. Mira skips child agents and hidden helpers.

## Keep the names you chose

Mira shortens the first request once for new chats and workspaces. Start a title with a category like `[Research] GPU memory` to keep it intact. Mira leaves custom titles alone and defers to Context Titles when that plugin is enabled.

Under **Shared AI model and automation**, choose one provider and model for classification, optional title refinement and chat matching. Mira puts recommended models first and hides options Paseo reports as unavailable. A fixed provider stays fixed.

Local matching and basic titles need no model call. **Ask AI to match** sends the draft and the current and candidate titles to the selected model. AI title refinement is off by default. When it is on, and when you rename a chat by hand, Mira sends up to 800 characters of the first request. Provider charges may apply. The **Quick side question** box sends your text and up to five chat titles to the selected model when no chat title clearly matches.

## Data and privacy

Mira saves icons and tags in workspace metadata on your Paseo host. This device remembers your pins, row order and display preferences.

**Automatic classification is off by default.** Mira contacts your model provider for **Ask AI**, batch requests and automatic classification. It sends the workspace title, workspace name, project name and recognized service tags. Your provider may charge for these requests.

To read the parts of the context, Mira runs `claude -p "/context"` on a copy of the chat. It uses no tokens and does not save the copy. Dictation sends the sound to the speech service that you set in Paseo, or to Live Dictation on your host. To pick a chat icon, automatic classification sends the chat title and up to 800 characters of the first request.

Mira uses a temporary background agent for each AI task. It tries to delete that agent with the Paseo CLI when the request ends. If that fails, it tries to archive the agent.

## Compatibility

On phones, Mira temporarily switches to the default sidebar when a long plugin list leaves too little space to scroll. Collapse **Plugins** to return to Mira. We confirmed scrolling on an iPhone. Plugin pinning is available only on desktop.

We tested Mira on Windows. We haven't verified macOS or Linux. Mira follows Paseo's language setting for English, Korean, Japanese and Simplified Chinese. Plugin pinning, right-click menus and drag sorting depend on Paseo's desktop layout and may break after an update.

The images and video use English sample data. The video animates interactions for the tour. The activity, side question, reply and phone pictures show Mira in Paseo 0.22.4 on a test host. The chat example renders Mira components with a simulated host. We tested the phone gestures, the buttons under each answer and the side question box on an Android emulator. We have not confirmed them on an iPhone.

## Development

With Node.js 22.19 or later, run `npm ci`, `npm run typecheck` and `npm test`.

## Credits

Service marks come from [Simple Icons](https://simpleicons.org/) (CC0), [selfh.st icons](https://selfh.st/icons/) (Fastmail, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and [SVG Logos](https://github.com/gilbarbara/logos) (Cohere, CC0) through [Iconify](https://iconify.design/). Mira resizes and recolors icons for the sidebar. Trademarks belong to their respective owners.

[Support Mira on GitHub Sponsors](https://github.com/sponsors/june-oh)
