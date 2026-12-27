# Mira for Paseo

**English** · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

Mira is a Paseo plugin for managing agent chats on desktop and mobile. It groups chats by status and adds **Reply** and **Undo** below each answer. You can approve a request or answer a question in the sidebar without opening the chat.

[User guide](docs/guide.md) · [Data and model use](docs/guide.md#data-and-model-use) · [Changelog](CHANGELOG.md) · [45-second demo (MP4)](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@5309cb5ad53ffd8666ab320a6d578d9196f10939/Mira-In-Stride-EN.mp4)

## Installation

Requires Paseo 0.21.5 or later. Run this command on the Paseo host.

```sh
paseo plugin add git:june-oh/paseo-mira
```

In Paseo, select **Settings → Sidebar → View → Icon sidebar**.

## Development

Use Node.js 22.19 or later. Run these commands from the repository root.

```sh
npm ci
npm run typecheck
npm test
```

## License

[Apache-2.0](LICENSE). Service logos have [separate licenses](licenses/LOGOS.md). Three prohibit commercial use.

[Support Mira on GitHub Sponsors](https://github.com/sponsors/june-oh)
