# Mira for Paseo

[English](README.md) · [한국어](README.ko.md) · **日本語** · [简体中文](README.zh-CN.md)

Mira は、PC とスマートフォンでエージェントとの会話を管理する Paseo プラグインです。会話を状態別にまとめ、各回答の下に**返信**と**元に戻す**を追加します。会話を開かずに、サイドバーで実行を承認したり質問に答えたりできます。

[使い方](docs/guide.ja.md) · [データとモデルの利用](docs/guide.ja.md#データとモデルの利用) · [変更履歴](CHANGELOG.md) · [操作ガイド動画（英語、1分35秒、MP4）](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4) · [要返信のプレビュー（英語、45秒、MP4）](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@b511eee25ea28b5394fca1ae031e4fa2022313d3/Mira-Twelve-Agents-EN.mp4)

## インストール

Paseo 0.21.5 以降が必要です。Paseo のホストで次のコマンドを実行します。

```sh
paseo plugin add git:june-oh/paseo-mira
```

Paseo の**設定 → サイドバー → 表示**で**アイコンサイドバー**を選びます。

## 開発

Node.js 22.19 以降を使い、リポジトリのルートで次のコマンドを実行します。

```sh
npm ci
npm run typecheck
npm test
```

## ライセンス

[Apache-2.0](LICENSE). 各サービスのロゴには[個別のライセンス](licenses/LOGOS.md)が適用されます。このうち 3 点は商用利用できません。

[GitHub Sponsors で Mira を支援する](https://github.com/sponsors/june-oh)
