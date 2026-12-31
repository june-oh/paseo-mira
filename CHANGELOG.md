# Changelog

Newest first. ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) marks changes that alter what you see or how a list behaves.

| Badge | Meaning |
| --- | --- |
| ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) | Changes behavior you rely on |
| ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) | New feature |
| ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) | Existing feature works differently |
| ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) | Bug fix |
| ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) | Cost, privacy or testing caveat |

## 1.10.0 · 2027-01-01

- Go back with **Previous chat**, or search for a workspace or chat in **Search / Quick ask**. On iPad, use a hardware keyboard to select results and return to the composer.
- Chats you joined start unchecked in the cleaner. You can stop new archive batches. A long right swipe archives eligible rows immediately when released in the last 10% of the sidebar after crossing half its width.
- Cancel dictation during startup, recording or transcription without sending your draft. Side questions omit unsupported thinking options for Haiku. Pin participating plugins on mobile with a right swipe.
- **Follow-up** keeps questions and forms from new final answers visible until you send a message or check off the reminder. Mira detects them locally without another model call. It can miss a question or flag one by mistake.
- **Completed** separates My chats from Subagents. Each group has its own **Check all off** button. On desktop, each list scrolls independently.
- Workspaces group delegated tabs you haven't messaged. Archive idle tabs together, or use the broom to select inactive workspaces and all their chats. Both actions ask once and show progress. Cleanup skips the current workspace, managed worktrees and workspaces with terminals or active tasks.
- Dragging a pinned workspace on desktop temporarily collapses it. On mobile, open the reorder controls from the pinned header or swipe a pinned row.
- Side chats appear in Recent and activity lists. Fast answers skip the destination picker. Continue in the same chat, rename it or prepare a draft in another workspace. Only simple opening questions in new side chats get the short-answer instruction.
- Closing a side question only hides the row. At the first sidebar connection after startup and when you start a side chat, Mira archives single questions inactive for 12 hours. Follow-ups, pending requests and background work stay open.
- Mira accounts for agents waiting on other agents when checking for background activity. Undo now asks for confirmation before it changes a chat or files.

<details>
<summary>한국어 · 1.10.0 주요 변경 사항</summary>

- **돌아가기**로 직전 대화를 열고 **검색 / 빠르게 묻기**에서 워크스페이스와 대화를 찾습니다. iPad에서는 외장 키보드로 검색 결과를 선택하고 입력창으로 돌아갈 수 있습니다.
- 직접 대화한 항목은 일괄 정리에서 기본 선택을 해제합니다. 보관 중단은 다음 묶음부터 적용됩니다. 보관 가능한 행을 사이드바 너비의 절반 넘게 밀어 오른쪽 끝 10% 안에서 놓으면 바로 보관합니다.
- 받아쓰기 시작부터 변환이 끝나기 전까지 취소하면 초안이 남고 전송되지 않습니다. Haiku에는 지원하지 않는 사고 옵션을 보내지 않습니다. 휴대폰에서는 지원하는 플러그인을 오른쪽으로 밀어 고정할 수 있습니다.
- **회신 필요**는 마지막 답변에 남은 질문과 선택 요청을 모읍니다. 대화를 열어도 남고, 메시지를 보내거나 직접 체크하면 사라집니다. 별도 AI 호출 없이 판별하므로 일부 질문을 놓칠 수 있습니다.
- 완료 알림은 내 대화와 하위 에이전트에서 따로 확인합니다. 고정한 워크스페이스는 PC에서 끌 때 잠시 접히고, 휴대폰에서는 행을 밀어 순서를 바꿀 수 있습니다.
- 하위 에이전트이나 비활성 워크스페이스를 골라 한 번에 보관할 수 있습니다. 워크스페이스 안의 대화도 함께 보관합니다. 한 번 확인한 뒤 진행 상황을 보여 줍니다.
- 딴 질문도 최근순과 활동 목록에 표시됩니다. 같은 대화에서 이어 묻거나 다른 워크스페이스에 초안을 만들 수 있습니다. 12시간 동안 활동이 없던 단발 질문만 자동 보관하며, 답변 대기와 백그라운드 작업은 보호합니다.
- 다른 에이전트를 기다리는 상태도 반영합니다. 되돌리기 실행 전에 한 번 더 확인합니다.

</details>

<details>
<summary>日本語 · 1.10.0 の主な変更点</summary>

- 直前の会話に戻ったり、ワークスペースと会話を検索したりできます。iPad では外付けキーボードでも候補を選べます。
- 返信済みの会話は一括整理の対象から初期状態で外れます。保管は次のグループから中止できます。対象の行をサイドバーの幅の半分以上右にスワイプし、右端10%で離すとすぐに保管します。
- 音声入力を取り消すと下書きが残り、送信されません。Haiku には未対応の思考設定を送りません。スマートフォンでは対応プラグインを右にスワイプして固定できます。
- **要返信**には最後の回答に残った質問やフォームが表示されます。会話を開いても残り、メッセージを送るかチェックすると消えます。追加の AI 呼び出しはありませんが、判定を誤る場合があります。
- 自分の会話とサブエージェントで完了通知を別々に確認できます。固定したワークスペースは PC でドラッグ中だけ折りたたまれ、スマートフォンでは行をスワイプして並べ替えられます。
- サブエージェントや操作のないワークスペースをまとめてアーカイブできます。ワークスペース内の会話も対象です。一度確認すると進捗が表示されます。
- 「別の質問」も最近の会話や活動一覧に表示されます。同じ会話で質問を続けたり、別のワークスペースに下書きを作ったりできます。自動アーカイブの対象は、12 時間動きがない単発の質問だけです。応答待ちやバックグラウンド処理中の会話は残ります。
- 他のエージェントを待っている状態も反映します。「元に戻す」の実行前に確認画面が開きます。

</details>

<details>
<summary>简体中文 · 1.10.0 主要更新</summary>

- 可返回上次对话，也可搜索工作区和对话。iPad 支持用外接键盘选择搜索结果。
- 批量清理时，默认不勾选你已回复的对话。停止归档从下一批生效。将可归档的行向右滑过侧边栏宽度的一半，并在最右侧 10% 区域松手，即可立即归档。
- 取消听写会保留草稿，不会发送问题。使用 Haiku 时不再传入不支持的思考选项。在手机上可向右滑动置顶支持此功能的插件。
- **待回复提醒**会列出最终答复中留下的问题和表单。打开会话后提醒仍会保留，发送消息或手动勾选后才会消失。识别过程无需额外调用 AI，但可能有误判。
- 自己的会话和 子代理可以分别批量确认完成通知。在电脑上拖动置顶工作区时，列表会暂时折叠。在手机上可滑动置顶行来调整顺序。
- 可批量归档 子代理或不活跃的工作区。归档工作区也会归档其中的会话。确认一次后即可查看进度。
- “顺便问”中的会话也会出现在最近会话和活动列表中。可以继续追问，也可以在其他工作区创建草稿。只有连续 12 小时无活动的单次提问才会自动归档。等待回复或仍有后台任务的会话会保留。
- 现在也会识别等待其他 Agent的状态。撤回前会再次请求确认。

</details>

## 1.9.1 · 2026-12-27

- Approvals and questions appear together. Mark all covers the visible completion list and preserves newer results that arrive during a check.
- Quick side questions match titles locally. Hidden replies show an unread count. A follow-up within 30 seconds also gets a week of retention. Failed dictation stops submission.
- Reply rejects stale history after a rewind. Undo shows the original text and warns about drafts and images before you confirm.
- The pin editor starts in sidebar order. Claude context reports are cached per session. Link-only requests respect the automatic AI title setting.

- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) The check mark on a completed chat is now in an empty ring, so it does not look done before you tap it. When you tap it, green fills the ring and the chat leaves the list. **Check all off** clears the rows one after another.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Side answers show at once.** A short answer is fully visible under your question. A long one shows its first line, and a tap opens the rest. Icons on the line go on from the answer, open its chat or close it.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) Older side answers fold. The newest two stay open, older ones show only the question, and from the sixth on they go behind **Earlier questions**. A green dot marks a folded answer you have not seen.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) Side answers use the font size of the chat rows, and each one has the Mira mark. The rabbit is only on the switch for fast answers.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) Side questions now ask for a short, plain answer. Before, an answer with drawn cards could show as code in the sidebar.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) Tap HTML and image links in the answer. Mira no longer adds an **Open** button or lists files mentioned in plain text. **Reply** and **Undo** stay in place.

## 1.9.0 · 2026-12-27

- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Check off completed chats.** Each row in **Completed** has a check mark, and **Check all off** is below the list. You do not need to open the chat. The host remembers it for all your devices, and the green dots in Mira go too. When a chat completes again, it comes back.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Completed counts the chats you wrote in.** Tabs that an agent opened, and that you never wrote in, are now in one line, **Agent tabs**. Approvals, questions and errors of these tabs show as before.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **A swipe shows two buttons with names.** Before, a chat showed five icons without names. Now you see **Archive** and **More** on a chat, and **New chat** and **More** on a workspace. The row moves 42% less for a chat and 27% less for a workspace. **More** opens all actions as a list. If you press and hold a row, the same list opens.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Choose if side questions ask for approval.** Open the Mira settings, then **Side question permissions**. **Ask for approval** is the default. **Never ask (bypass)** lets a side question run commands and change files without asking. The choice applies to new questions.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) In 1.8.0 each side question got its own chat, and a new chat always asked. If your old side chat did not ask, choose **Never ask (bypass)** to get that back.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The dot in the default sidebar of Paseo stays until you open the chat, because Paseo has no public call to clear it.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Tested in the Android app on an emulator and in the desktop layout. Not tested on an iPhone.

## 1.8.0 · 2026-12-27

- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Open the files that an answer names.** An answer that names HTML files or pictures now has an **Open** button next to **Reply** and **Undo**. One file opens at once, and more files show in a list. It works on the phone and on the desktop, also for older answers that have buttons.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Each side question gets its own chat.** Before, all questions went to one chat, so every new question sent the old ones again. Now a question starts clean. To go on from an answer, tap **Ask more about this**. Mira tells the chat to answer at once and not to use skills, so a small question does not wait for an approval.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) Mira archives a side chat when you tap X on its answer. It also archives side chats after one day without a new message, or one week if you asked more. Your older side chat stays as it is. The offer to summarize or compact it is gone.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Order your pinned workspaces.** Tap the arrows next to **Compact**, on the phone too. The host keeps the order, so all your devices show the same.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Icons and categories come sooner.** Automatic classification now works while the first answer is still on its way. It also covers chats and workspaces that an agent made. Before, some of them stayed without an icon.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) On a phone, the list goes back to its place when you finish typing. Before, the lines with your answers could stay out of view.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) In this version, **Open** worked around a Better Paseo setting that made a tap copy a file path on phones. From 1.9.1, turn off **Plugin markdown for replies** in Better Paseo if this happens.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Tested in the Android app on an emulator and in the desktop layout. Not tested on an iPhone.

## 1.7.2 · 2026-12-25

- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **The icon picker has capsule tabs.** Before, it showed all icons at once. Now you tap Basics, AI, Dev, Apps & cloud, Work, Design & media or Everyday, and each tab shows its icons under short titles. The picker opens on the tab of the icon in use. The icons are larger, and work icons with the same drawing show once.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) The search in the picker now finds topic and category icons too, not only logos. **Auto** stays in view on each tab.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **The Sass, Vue and Tauri logos are back, in their original colors.** Mira shows the files of the owners on a white tile and does not change their colors. The Dify logo now works the same way.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The Sass, Vue and Tauri logos are not for commercial use. The [list of logos](licenses/LOGOS.md) explains it.

## 1.7.1 · 2026-12-25

- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Mira has a license now: Apache-2.0.** You can use, change and share it. The [list of logos](licenses/LOGOS.md) shows the license of each logo that has its own.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **The Sass, Vue and Tauri logos are gone.** Their licenses do not allow commercial use, and the one of Tauri does not allow changes. A workspace that used one of them now shows its topic or category icon. You can pick another logo.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) The README is short now. The details moved to the [guide](OVERVIEW.md).

## 1.7.0 · 2026-12-25

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) **Ask again while an answer is on its way.** A side question moves up into its own line, and the box is free at once. The mark on the line hops until the answer is there, and then a green dot shows. Tap the line to read the answer, or X to remove it. Before, the box stayed open and locked until the answer came.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **A side chat that rested starts on the light model again.** When the prompt cache is gone, the whole chat is read again anyway. The next question then uses the quick model at low effort, or the side question model from the settings. While the chat goes on, the model and effort that you picked stay. Mira reads the cache time from the Claude Code log (5 minutes or 1 hour). For Codex it assumes 30 minutes, and for others 1 hour.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) The effort of the quick model no longer stays on high forever after you raise it once.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) On a phone, the box no longer slides above the list while you type.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Recent** leaves out side chats, so they do not push out the chats you work in.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Questions that overlap use more than one side chat. Mira uses those chats again later.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Tested on an Android emulator and in the phone and desktop layouts, in the light and Midnight themes. Not tested on an iPhone.

## 1.6.1 · 2026-12-24

- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Reply** has a corner arrow now. The old arrow looked almost the same as the one of **Undo**.

## 1.6.0 · 2026-12-24

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) **Reply and Undo under every answer.** Before, only the last answer had them. **Reply** now attaches that answer to your message, like a file. Before, it typed the quote into the message box. Press and hold to pick one part or an older message. **Undo** goes back to before the message of that answer, and tells you how many later messages go with it.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Attach an answer from another chat.** Tap + in the message box, then **Reply**, and pick a chat. The agent gets up to 4,000 characters of its last answer.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Mira adds a row with the buttons to the chat when an answer ends. The model does not get this row. Older answers have no row, so in an old chat only the last answer has buttons until the next one ends.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) If you remove Mira, Paseo shows "Plugin timeline item unavailable." in place of each row. To stop new rows, turn off **Reply and Undo under every answer** in the Mira settings.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The buttons passed on an Android emulator and the desktop layout. They are not tested on an iPhone.

## 1.5.1 · 2026-12-24

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) **Reply and Undo moved.** They now sit right under the last answer. Before, they sat above the message box, where other buttons could push them off the screen.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) A quote holds 80 characters at most, not 280, and leaves out link addresses. A reply adds less to the context.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) Undo now also shows in a chat that Paseo had closed. Mira loads the chat first.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) If you undo twice in a row, Mira tells you to send a new message first. Before, it showed an internal error. The host of Paseo 0.22.4 cannot undo again before a new message.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The buttons passed on an Android emulator and the desktop layout. They are not tested on an iPhone.

## 1.5.0 · 2026-12-24

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Approve and answer in the list.** Tap a row in **Approval** or **Needs reply** and it opens in place. You see the command or the question, and you accept, deny or answer there. The chat stays closed. **Open chat** still takes you to it.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **An icon for each chat.** Chats in one workspace no longer share its icon or a plain speech bubble. With automatic classification on, the lightest model picks one icon per chat, once. A chat that is alone in its workspace keeps the workspace icon. To change it, click the icon, or swipe the row on a phone and tap the palette. Your choice stays.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Speak a side question.** Tap the microphone in the side question box. On desktop, Mira uses the Live Dictation plugin if you have it, and the words appear while you speak. Everywhere else it uses the dictation of Paseo, and the words appear when you stop.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Reply to one message.** Tap **Reply** above the message box, then pick a message. A long message opens into its paragraphs, list items and table rows. The part you tap goes into the message box as a quote.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **See what fills the context.** A small button above the message box shows how full the context window is. Tap it for the parts: messages, tools, skills, memory files and more. Other agents than Claude show only the total. On phones, the button hides while you type.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Undo the last message from the message box.** Paseo puts its undo button under your message, so a long answer pushes it out of sight. Tap **Undo** above the message box, check the message, and choose the chat only or the chat and the files. It also works while the answer is still running. Your text goes back into an empty message box. Pictures do not.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) To read the parts, Mira runs `claude -p "/context"` on a copy of the chat. It sends nothing to the model, uses no tokens and does not save the copy. It takes about 7 seconds.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Reply, undo and the context view passed on an Android emulator. They are not tested on an iPhone.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The sound goes to the speech service that you set in Paseo. The phone part passed on an Android emulator. It is not tested on an iPhone.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) To pick a chat icon, Mira sends the chat title and up to 800 characters of the first request to the selected model.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) The second line of a row shows the command, the question or the last answer. A tap on a **Completed** row still opens the chat.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) The side question box has a quieter look. Its border is blue only while you type in it, and the rabbit uses a light tint when it is on.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) The tabs stay in place while you type, so a tab that comes or goes no longer moves the field.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) On Android, a long question shows every line up to five, the status dot on a workspace icon is no longer cut off, and hiding the keyboard ends typing.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) A chat whose subagents still run after the reply now shows under **Background**. If Mira starts later than a subagent, the chat shows once that subagent writes its next output.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) Text in the side question box is set to sit in the middle of the field on iPhone.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) On phones, a field that grows to a new line stays above the keyboard. It also follows when the keyboard changes height. Typing the first letter no longer changes the field height. These fixes passed on an Android emulator. They are not tested on an iPhone.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Mira reads the request and the last answer from your host when you open the list. It does not store them.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Approvals and answers passed on the Windows desktop app at phone width. Answering a question also passed on an iPhone. Plan approvals and typed answers passed on an Android emulator.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Workspace names that fit every chat.** Right-click a workspace and choose **Rename from chat**, or tap **Rename** in the icon and category dialog. Mira reads the titles of the open chats and picks one name for all of them. With **Refine titles with AI** on, a name that Mira gave widens when another chat joins. Mira does not automatically replace a name you typed.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Naming a workspace sends up to 20 chat titles to the selected model.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Cursor in the chat input on return.** When you come back from another app, Mira puts the cursor in the input of the chat on screen. It is off by default. Turn it on for each device under **Sidebar display**.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Rabbit button for faster side answers.** Tap it to mark the box for fast answers. The rabbit lights up. The model changes only when you send a question, inside the same side chat, and the answer names the model. Turn it off and the next question goes back to your earlier model. The rabbit never archives or restarts the chat.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Chat name on phones.** The phone header shows only the workspace title. When you open a chat, Mira shows its name under the header for two seconds if the two differ.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) The side question box empties as soon as you press Enter. It shows your question and a spinner while it works.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) Side answers render Markdown.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The cursor on return passed on the Windows desktop app. It is not tested on a phone.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) On phones, the keyboard no longer covers the side question box. The list moves only when the keyboard covers the box, and only as far as needed. Enter answers at once when no chat matches.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Side questions no longer wait for chat matching.** A clear title match appears without a model call. Otherwise Mira answers at once and looks for a better chat meanwhile. If it finds one, a button to send the question there appears under the answer.

## 1.4.2 · 2026-12-23

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Quick side question.** A box under the activity tabs takes a stray question. Mira suggests the chat it belongs to, or answers it in place in a dedicated BTW chat. Nothing is sent to your chats until you pick. After two days, Mira offers to summarize the side chat into a new one or compact it. It uses the lightest model, or the one you pick in settings.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) On phones, a completed chat leaves **Completed** as soon as you open it. Desktop still keeps it while you read.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Pressing Enter in the box sends your text and up to five chat titles to the selected model to find a match.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) **Automatic titles work again with Context Titles installed.** Context Titles keeps a title it finds on a new chat. Paseo puts the first line there, so neither plugin renamed the chat. Mira now steps aside only when Context Titles may replace existing titles.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) A first line that is only a link no longer blocks the title. Mira uses the next line, or asks the model to name the task.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) A plugin reload or a busy turn no longer cancels naming. Mira checks chats from the last day again on their next turn.
- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) The title model names the request instead of answering it.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Name chats by hand.** Right-click a chat row and choose **Rename from chat**. On a phone, swipe the row and tap the sparkle. In settings, **Name chats that still show the first line** renames up to 30 recent chats at once.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Recent shows each chat's state by the time.** Green means done, orange means waiting on you, red means error. Running keeps its spinner. The green dot stays while you read the chat and clears when you leave it.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The side question box and the phone changes still need testing on a phone.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) AI titles now send up to 800 characters of the first request. Type checking and 81 tests passed on Windows.

## 1.4.1 · 2026-12-23

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Completed keeps the chat you are reading.** Opening a completed chat no longer removes it at once. It stays in its place until you switch to another chat. The tab disappears after the last one.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) A thin divider separates the activity tabs from your workspaces.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) Type checking and 77 tests passed on Windows.

## 1.4.0 · 2026-12-23

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Start a chat from a workspace.** Swipe right on a workspace and tap **+**. The picker lists every connected provider in Paseo's order, with provider tabs and search.
- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Recent includes closed chats.** It shows the five chats you wrote in most recently. Use **Show more** and **Collapse**.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) A workspace with one open chat shows that chat's title and opens it directly.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) New 26-second tour.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) The new-chat picker still needs testing on a phone.

## 1.3.0 · 2026-12-22

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) **Recent follows your last message.** Agent replies and finished tasks no longer reorder it.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) On phones, swipe left across an open row menu to close it. Tap the trash icon above the input to clear unsent text after confirmation.

## 1.2.0 · 2026-12-22

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Swipe right for row actions on iOS and Android.** Pin, change the icon, copy the title or agent ID, or archive. Archiving always asks first.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) Mira remembers your activity filter after you leave the sidebar.
- ![changed](https://img.shields.io/badge/changed-455469?style=flat-square) A row with several chats expands in place. Labels drop repeated category words.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) 58 searchable categories in four languages.

## 1.1.0 · 2026-12-21

- ![important](https://img.shields.io/badge/!-important-C83E12?style=flat-square) ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Find chat** above the input suggests where an unsent draft belongs and copies it there.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) **Needs reply** lists questions apart from **Approval**.
- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) One shared model setting for classification, titles and chat matching.
- ![note](https://img.shields.io/badge/note-B07A1E?style=flat-square) **Ask AI to match** sends your draft and chat titles to the selected provider. Charges may apply.

## 1.0.1 · 2026-12-20

- ![fixed](https://img.shields.io/badge/fixed-6B6F78?style=flat-square) On iPhone, a long plugin list no longer blocks scrolling. Activity and workspaces scroll together on phones.

## 1.0.0 · 2026-12-20

- ![new](https://img.shields.io/badge/new-2E7D5B?style=flat-square) Workspace icons, service badges, the Approval list and pinned plugins.
