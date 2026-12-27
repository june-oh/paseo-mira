# Mira for Paseo

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · **简体中文**

Mira 是用于在电脑和手机上管理智能体会话的 Paseo 插件。它在侧边栏中按状态整理会话，并在每条回答下方添加**回复**和**撤回**按钮。无需打开会话，即可在侧边栏批准执行请求或回答问题。

[使用指南](docs/guide.zh-CN.md) · [数据和模型使用](docs/guide.zh-CN.md#数据和模型使用) · [更新记录](CHANGELOG.md) · [操作视频（英文，1 分 35 秒，MP4）](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4) ? [???????????45 ??MP4?](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@b511eee25ea28b5394fca1ae031e4fa2022313d3/Mira-Twelve-Agents-EN.mp4)

## 安装

需要 Paseo 0.21.5 或更高版本。在 Paseo 主机上运行以下命令。

```sh
paseo plugin add git:june-oh/paseo-mira
```

在 Paseo 的**设置 → 侧边栏 → 视图**中选择**图标侧边栏**。

## 开发

使用 Node.js 22.19 或更高版本，在仓库根目录运行以下命令。

```sh
npm ci
npm run typecheck
npm test
```

## 许可证

[Apache-2.0](LICENSE). 服务标志采用[各自的许可证](licenses/LOGOS.md)，其中三个禁止商用。

[通过 GitHub Sponsors 支持 Mira](https://github.com/sponsors/june-oh)
