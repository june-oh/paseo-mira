# Mira for Paseo

**Find a workspace by its tools. Open the chat that needs you.**

![The same nine workspaces in the default Paseo sidebar and in Mira](assets/workspaces.png)

## Tell similar workspaces apart

Two workspaces share the Research tag. Look for **arXiv** to get back to your papers, or **Python** and **NVIDIA CUDA** to check on training.

![The service badges distinguish paper review from model training](assets/icons.png)

Click a workspace icon to pick a topic or service. Search 58 categories in English, Korean, Japanese or Simplified Chinese. Pair a subject with an activity to distinguish `[ASR Research]` from `[ASR Dev]`. The service picker has 305 logos in 16 groups.

## Swipe right for actions on iOS and Android

Swipe **from left to right (→)** or hold a row to reveal three actions on its left edge.

- **Workspace** · Pin or unpin the workspace, change its icon or archive it.
- **Chat** · Copy the title, copy the agent ID or archive the chat.

Swiping never archives anything. Tap the orange archive icon, check the name and confirm.

Swipe **from right to left (←)** to close the sidebar. Scroll vertically through activity and workspaces in one list. When you reopen the drawer, Mira remembers which activity you selected.

![Mobile row menus and swipe directions for workspaces and chats](assets/mobile.png)

## Review completed chats one at a time

Select **Completed** and open a chat. When you come back, the next unread result is in the same list. **Approval** collects tool requests. **Needs reply** collects questions.

![Completed stays selected above a workspace with three conversations](assets/activity.png)

Select a workspace to see its conversations before you switch. If it has one chat, Mira opens it directly. If it has none, Mira opens the workspace. Find closed tabs under **Previous chats**.

## Find the right chat for a draft

You wrote a question about GPU memory in a design chat. Select **Find chat** above the input. Mira compares your draft with open chat titles on the same host.

![Find chat offers to copy the draft or open a chat that already has one](assets/chat.png)

Choose a match to copy your text into an empty draft. If the destination already has a draft, Mira opens the chat and leaves both drafts untouched. You decide when to send.

## Keep favorite plugins visible

On desktop, pin the plugins you use and collapse **Plugins**. In this example, two more workspaces fit below the pinned plugins.

![Six plugins expanded and the same list collapsed with two pins](assets/plugins.png)

## What's new in 1.2

- **Mobile row menus.** [See the swipe guide](#swipe-right-for-actions-on-ios-and-android) for workspace and chat shortcuts.
- **Activity selection.** Mira remembers your last filter when you leave the sidebar. It no longer switches back to Running after you open a chat.
- **Workspace navigation.** Select a row with multiple chats to expand it in place.
- **Shorter labels.** Mira drops repeated category words in the sidebar. It keeps familiar terms such as ASR, TTS, API and MCP across languages.

## Install

Mira requires Paseo 0.21.5 or later. Plugins run on your Paseo host. Review the source before installing.

```sh
paseo plugin add git:june-oh/paseo-mira
```

Open **Settings → Sidebar → View** and choose **Icon sidebar**.

## Customize the sidebar

Switch to **Compact** to hide tags and fit more rows on screen. Drag a row within its group to reorder it on desktop. Press Esc to cancel. Icons fade after three days of inactivity. Change the interval in **Sidebar appearance**.

![Previous chats in standard and compact views](assets/sessions.png)

| Status | What it means |
| --- | --- |
| Approval | An agent needs permission to continue. |
| Needs reply | An agent has a question for you. |
| Running | An agent is starting or working on a reply. |
| Background | A command or monitor is still running after the reply. |
| Completed | You have an unread completion notice. |
| Error | A session reported an error. |

Mira counts each agent once and leaves out child agents and hidden helpers.

## Keep the names you chose

Mira shortens the first request once for new chats and workspaces. Start a title with a category like `[Research] GPU memory` to keep it intact. Mira leaves custom titles alone and defers to Context Titles when that plugin is enabled.

Under **Shared AI model and automation**, choose one provider and model for classification, optional title refinement and chat matching. Mira puts recommended models first and hides options Paseo reports as unavailable. A fixed provider stays fixed.

Local matching and basic titles need no model call. **Ask AI to match** sends the draft and the current and candidate titles to the selected model. AI title refinement is off by default and sends up to 60 characters of the first line when enabled. Provider charges may apply.

## Data and privacy

Mira saves icons and tags in workspace metadata on your Paseo host. This device remembers your pins, row order and display preferences.

**Automatic classification is off by default.** Mira contacts your model provider for **Ask AI**, batch requests and automatic classification. It sends the workspace title, workspace name, project name and recognized service tags. Your provider may charge for these requests.

Mira uses a temporary background agent for each AI task. It tries to delete that agent with the Paseo CLI when the request ends. If that fails, it tries to archive the agent.

## Compatibility

On phones, Mira temporarily switches to the default sidebar when a long plugin list leaves too little space to scroll. Collapse **Plugins** to return to Mira. We confirmed scrolling on an iPhone. Plugin pinning is available only on desktop.

We tested Mira on Windows. We haven't verified macOS or Linux. Mira follows Paseo's language setting for English, Korean, Japanese and Simplified Chinese. Plugin pinning, right-click menus and drag sorting depend on Paseo's desktop layout and may break after an update.

The images use English sample data. The mobile menu, activity and chat examples render Mira components with a simulated host. We tested phone gestures in a component harness. We have not confirmed them on a physical device.

## Development

With Node.js 22.19 or later, run `npm ci`, `npm run typecheck` and `npm test`.

## Credits

Service marks come from [Simple Icons](https://simpleicons.org/) (CC0), [selfh.st icons](https://selfh.st/icons/) (Fastmail, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and [SVG Logos](https://github.com/gilbarbara/logos) (Cohere, CC0) through [Iconify](https://iconify.design/). Mira resizes and recolors icons for the sidebar. Trademarks belong to their respective owners.

[Support Mira on GitHub Sponsors](https://github.com/sponsors/june-oh)
