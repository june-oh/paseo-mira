# Mira for Paseo

**Find the right workspace, chat and agent in the Paseo sidebar.** Two workspaces share the Research tag. Which one has your papers? Mira puts icons and service badges next to each workspace so you can tell at a glance.

![The same nine workspaces in the default Paseo sidebar and in Mira](assets/workspaces.png)

## Find the right chat before you send

You start typing about GPU memory and realize you're still in a design chat. Select **Find chat** above the input. Mira compares your draft with open chat titles on the same host. Pick a match to copy the text into an empty draft. If the destination already has a draft, Mira opens it without overwriting it. The original stays where you wrote it. You decide when to send.

**New in 1.1** · **Needs reply** separates questions from tool approvals. Active rows stay in place as agents report progress. If you left **Running** open, it comes back after you check **Completed** and return to a workspace.

## Keep the names you chose

Mira shortens the first request once for new chats and workspaces. Start a title with a category like `[Research] GPU memory` to keep it intact. Mira leaves custom titles alone and defers to Context Titles when that plugin is enabled.

Under **Shared AI model and automation**, choose one provider and model for classification, optional title refinement and chat matching. Mira puts recommended models first and hides options Paseo reports as unavailable. A fixed provider stays fixed.

Local matching and basic titles need no model call. **Ask AI to match** sends the draft and the current and candidate titles to the selected model. AI title refinement is off by default and sends up to 60 characters of the first line when enabled. Provider charges may apply.

## Install

Mira requires Paseo 0.21.5 or later. Plugins run on your Paseo host. Review the source before you install Mira.

```sh
paseo plugin add git:june-oh/paseo-mira --ref v1.1.0
```

Open **Settings → Sidebar → View** and choose **Icon sidebar**.

## Find your workspace

In this example, both workspaces have the **Research** tag. Look for arXiv to get back to the papers, or Python and NVIDIA CUDA to check on model training.

![Paper review and Model training share a category but have different service badges](assets/icons.png)

Click a workspace icon to change the category or add a badge. Search by name or browse 305 logos in 16 groups. Icons turn gray after three days of inactivity. You can change that interval in **Sidebar appearance**.

## See which agent needs you

If a deployment stalls while you're reviewing another project, select **Approval** at the top of the sidebar. Open the waiting conversation to see what the agent needs.

| Status | What it means |
| --- | --- |
| Approval | An agent needs permission to continue. |
| Needs reply | An agent has a question for you. |
| Running | An agent is starting or working on a reply. |
| Background | A command or monitor is still running after the reply. |
| Completed | You have an unread completion notice. |
| Error | A session reported an error. |

Mira counts each agent once and leaves out child agents and hidden helpers.

## Pin the plugins you use on desktop

Expand **Plugins**, pin your favorites and collapse the list. Here, Agent Observatory and Tasks stay visible. Two more workspaces now fit on screen.

![Six plugins expanded and the same list collapsed with two pins](assets/plugins.png)

## Reopen a conversation

Click the arrow beside the timestamp to see the sessions in a workspace. If you closed a tab, look under **Previous chats**. Switch to **Compact** to hide tags and fit more rows on screen.

![Previous chats in standard and compact views](assets/sessions.png)

Drag a row within its group to change the order. A dashed outline shows where the row will land. Press Esc to cancel.

## Data and privacy

Mira saves icons and tags in workspace metadata on your Paseo host. This device remembers your pins, row order and display preferences.

**Automatic classification is off by default.** Mira contacts your model provider for **Ask AI**, batch requests and automatic classification. It sends the workspace title, workspace name, project name and recognized service tags. Your provider may charge for these requests.

Mira uses a temporary background agent for each AI task. It tries to delete that agent with the Paseo CLI when the request ends. If that fails, it tries to archive the agent.

## Compatibility

On phones, Mira temporarily switches to the default sidebar when a long plugin list leaves too little space to scroll. Collapse **Plugins** to return to Mira. We confirmed scrolling on an iPhone. Plugin pinning is available only on desktop.

We tested Mira on Windows. We haven't verified macOS or Linux. Mira follows Paseo's language setting for English, Korean, Japanese and Simplified Chinese. Plugin pinning, right-click menus and drag sorting depend on Paseo's desktop layout and may break after an update.

The screenshots show Mira running in Paseo with sample workspace names, conversations and tags.

## Development

With Node.js 22.19 or later, run `npm ci`, `npm run typecheck` and `npm test`.

## Credits

Service marks come from [Simple Icons](https://simpleicons.org/) (CC0), [selfh.st icons](https://selfh.st/icons/) (Fastmail, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and [SVG Logos](https://github.com/gilbarbara/logos) (Cohere, CC0) through [Iconify](https://iconify.design/). Mira resizes and recolors icons for the sidebar. Trademarks belong to their respective owners.

[Support Mira on GitHub Sponsors](https://github.com/sponsors/june-oh)
