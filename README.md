# Mira for Paseo

[![Latest release](https://img.shields.io/github/v/release/june-oh/paseo-mira?style=flat-square&label=release&labelColor=25262A&color=C83E12)](https://github.com/june-oh/paseo-mira/releases/latest)
[![Paseo 0.21.5 or later](https://img.shields.io/badge/Paseo-0.21.5%2B-455469?style=flat-square&labelColor=25262A)](#install)
![Desktop, iOS and Android](https://img.shields.io/badge/platforms-desktop_%C2%B7_iOS_%C2%B7_Android-455469?style=flat-square&labelColor=25262A)
![Four languages](https://img.shields.io/badge/i18n-4_languages-455469?style=flat-square&labelColor=25262A)

![Mira, a plugin for Paseo. Act where you look. Approve in the list, reply or undo one answer, know each workspace, ask on the side](assets/hero.png)

**Act where you look.** Mira puts each button next to the thing you read. You approve in the list, reply under the answer and ask on the side.

*Mira* is Spanish for "look", and *Paseo* means a walk. When many agents run at once, one of them often waits for you. Mira shows you which one, and lets you act right there.

[Watch the tour](https://github.com/june-oh/paseo-mira/releases/download/v1.4.0/Mira-1.4.0.mp4) · [Guide](OVERVIEW.md) · [한국어](OVERVIEW.ko.md) · [日本語](OVERVIEW.ja.md) · [简体中文](OVERVIEW.zh-CN.md)

## Install

```sh
paseo plugin add git:june-oh/paseo-mira
```

Then open **Settings → Sidebar → View** and choose **Icon sidebar**.

## In the list

- **Approve and answer.** Tap a row in **Approval** or **Needs reply**. It opens in the list, and the chat stays closed.
- **Check off what is done.** Tap the check mark in **Completed**, or check all off. Tabs that an agent opened stay in one line.
- **Go back to your chat.** **Recent** puts the chats you wrote in last on top. A finished agent does not move them.
- **Order your pins.** Tap the arrows next to **Compact**. The phone and the desktop show the same order.
- **Know each workspace.** Choose from 58 categories and 306 service logos.

![Completed has a check mark on each chat and Check all off below. Agent tabs are folded into one line](assets/completed.png)

## In the chat

- **Reply to one answer.** Mira attaches it to your message, like a file.
- **Undo.** Go back to before the message of that answer. Everything after it goes too. You can also restore the files.
- **Open the files an answer names.** Tap **Open** to see an HTML file or a picture, on the phone too.
- **Move a message to the right chat.** Did you type it in the wrong one? **Find chat** finds the match and copies your text there. You decide when to send.

![Tap Reply under an answer. Mira attaches the answer to your next message](assets/reply.png)

![Open under an answer lists the HTML file and the picture that the answer names](assets/open.png)

## On the side

Ask a quick question while your agents work. Ask the next one before the first answer is there. A green dot marks a new answer. Each question gets its own chat, so old questions do not fill the context. Tap **Ask more about this** to go on from an answer.

![Two questions run while you type a third. Then green dots mark the answers. Under an open answer, Ask more about this goes on in the same chat](assets/side-questions.png)

## On your phone

Everything above works on a phone and on a desktop. On a phone, swipe a row to the right for two buttons. Tap **More**, or press and hold the row, for all actions by name.

![A swipe shows New chat or Archive, and More. More opens a list with the name of each action](assets/mobile.png)

The [guide](OVERVIEW.md) explains each feature. The [changelog](CHANGELOG.md) lists what is new.

## Good to know

- **AI is off by default for sorting and titles.** Side questions, **Ask AI** and **Ask AI to match** send text to your model provider, which may charge you. [What Mira sends](OVERVIEW.md#data-and-model-use)
- **Tested on** Windows and an Android emulator. On an iPhone, we confirmed scrolling and answering a question, but not the newer buttons. We have not tested macOS or Linux.

## Development

With Node.js 22.19 or later, run `npm ci`, `npm run typecheck` and `npm test`.

## License

[Apache-2.0](LICENSE). The service logos keep [their own licenses](licenses/LOGOS.md), and three of them are not for commercial use. See the [credits](OVERVIEW.md#credits).

[Support Mira on GitHub Sponsors](https://github.com/sponsors/june-oh)
