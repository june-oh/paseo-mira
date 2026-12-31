# Mira for Paseo

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · **简体中文**

在 Paseo 侧边栏返回上次对话、查看已完成的任务，还能在手机和电脑上批量归档已完成工作的子代理。

[使用指南](docs/guide.zh-CN.md) · [数据和模型使用](docs/guide.zh-CN.md#数据和模型使用) · [更新记录](CHANGELOG.md) · [No More Scroll. (英文，29 秒，MP4)](Mira-No-More-Scroll.mp4) · [操作视频（英文，1 分 35 秒，MP4）](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4)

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
