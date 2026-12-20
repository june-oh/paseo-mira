Mira adds icons and service badges to the Paseo sidebar. Two workspaces can both say **Research**. The arXiv badge tells you where you left your papers. Python and NVIDIA CUDA mark the training run.

On desktop, pin the plugins you use most, then collapse **Plugins**. Your pins stay visible. To find a conversation that needs permission, select **Approval** at the top of the sidebar.

**Running** shows agents working on a reply. **Background** shows sessions with a command or monitor still running after the reply. **Completed** shows unread completion notices. Errors have their own count. Each session appears once. Child agents and hidden helpers stay out of the list.

## Set up the sidebar

Choose **Icon sidebar** in Paseo 0.21.5 or later. The interface follows the app language in English, Korean, Japanese and Simplified Chinese. The screenshots use English sample data. We tested the Windows desktop app. We have not verified macOS or Linux.

On phones, Mira temporarily switches to the default sidebar when a long plugin list leaves too little space to scroll. Collapse **Plugins** to return to Mira.

Select a workspace icon to choose a topic, category or service logo. Search 305 logos across 16 groups. Select the arrow beside the time to see conversations in a workspace with two or more sessions. **Previous chats** includes conversations without an open tab.

Drag items within a group to reorder them. Press Escape to cancel. **Compact** hides the tags and reduces row spacing. Inactive icons turn gray after three days. Change the interval in **Sidebar appearance**.

## Data and model use

Icons and tags live in workspace metadata. This device remembers the order, display preferences and plugin pins. Desktop right-click menus, drag controls and plugin pinning depend on Paseo's sidebar layout. An update may affect them.

Automatic classification starts off. Under **Automatic classification**, choose a provider and model before enabling it or running a batch. The automatic model option picks a lightweight model from available providers. After a completed turn, automatic classification fills missing categories and skips manual selections.

**Ask AI** previews suggestions before you save. Each classification sends the workspace title, workspace name, project name and recognized service tags to the model provider. Charges may apply. The plugin uses a temporary background agent and tries to delete it with the Paseo CLI. If deletion fails, it tries to archive the agent.
