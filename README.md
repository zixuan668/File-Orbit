<p align="center">
  <img src="assets/icon.png" width="78" height="78" alt="">
</p>

<h1 align="center">File Orbit</h1>

<p align="center">Windows 与 macOS 本地文件整理与交付工具</p>

<p align="center">
  <a href="https://github.com/zixuan668/File-Orbit/releases/latest/download/File.Orbit.exe"><strong>下载 Windows x64 安装包</strong></a> ·
  <a href="https://github.com/zixuan668/File-Orbit/releases/latest">发行说明与校验文件</a> ·
  <a href="https://github.com/zixuan668/File-Orbit/issues">反馈问题</a>
</p>

File Orbit 将主文件、配套材料和阅读说明一起打包。接收者完整解压 ZIP 后，打开 **`先看这里.html`** 就能看到推荐的阅读顺序、每份附件的用途以及对应的文件链接，无需安装 File Orbit。

![File Orbit 工作区。圆心是校园出行调研报告，周围按用途列出数据、图表、参考资料和附件，右侧可编辑交付信息。](docs/images/workspace.png)

## 安装与校验

### macOS 测试版

按“关于本机”显示的芯片选择 [Apple 芯片版（M 系列）](https://github.com/zixuan668/File-Orbit/releases/download/v1.9.0/File-Orbit-1.9.0-mac-arm64.dmg) 或 [Intel 版](https://github.com/zixuan668/File-Orbit/releases/download/v1.9.0/File-Orbit-1.9.0-mac-x64.dmg)。打开 DMG，将 File Orbit 拖入“应用程序”。快捷收集会打开系统文件选择框。

这两个版本使用本地临时签名，未经 Apple Developer ID 签名和公证，macOS 可能阻止首次启动。发布页提供对应的 `SHA256-mac-arm64.txt` 和 `SHA256-mac-x64.txt` 校验文件。

### Windows

支持 **Windows 10 / 11 x64**。从 [GitHub Releases](https://github.com/zixuan668/File-Orbit/releases/latest) 下载 `File.Orbit.exe`，运行安装程序并选择安装目录。使用发行版无需安装 Node.js。

安装程序未进行代码签名，Windows 可能显示“未知发布者”。如需校验，请从同一发布页下载 `SHA256SUMS.txt`，将两个文件放在同一目录，在该目录打开 PowerShell 并执行以下命令。结果为 `True` 表示文件与发布的校验值一致。

```powershell
$expected = ((Get-Content -LiteralPath .\SHA256SUMS.txt -Raw) -split '\s+')[0]
(Get-FileHash -LiteralPath .\File.Orbit.exe -Algorithm SHA256).Hash -eq $expected
```

## 第一次交付

以图中的校园出行调研为例，接收者需要先读报告，再核对第三章引用的数据和图表。

1. **指定主文件。** 将 `校园出行调研报告.pdf` 拖到圆心。主文件决定阅读起点，文件是否定稿可单独标记。
2. **收集附件。** 把统计表拖到“数据资料”，把图表放入“图片与素材”。也可以批量添加文件，在“智能分类”中核对建议后确认。
3. **说明材料之间的关系。** 选中 `出行方式统计.csv`，按 `F2` 填写“第三章图 3 的分组统计数据”。单份文件的说明可以留空，整包的阅读顺序写在“交付信息”中。
4. **检查并导出。** 核对文件是否可读、是否需要附带历史版本。点击“预览交付包”查看接收者页面，确认后选择“导出 ZIP”。

### 接收者如何阅读

完整解压后，用浏览器打开 `先看这里.html`。左侧目录按用途分组，每个条目包含文件链接和发送者填写的说明。打开具体文件仍需设备支持相应格式。

![接收者的离线说明页。主报告排在首位，下方是第三章用到的统计表和图表。](docs/images/recipient.png)

<details>
<summary>查看示例交付包的目录结构</summary>

```text
校园出行调研.zip
├── 先看这里.html
├── README.txt
├── manifest.json
└── 文件/
    ├── 00_主文件/
    │   └── 校园出行调研报告.pdf
    ├── 01_数据资料/
    │   ├── 出行方式统计.csv
    │   └── 分时段客流.csv
    ├── 02_图片与素材/
    │   └── 出行方式分布.png
    ├── 03_参考文献/
    │   └── 问卷设计.pdf
    └── 05_其他附件/
        └── 访谈提纲.md
```

`README.txt` 提供纯文本说明。`manifest.json` 记录文件关系、相对路径和 SHA-256 校验值，供重新导入时核对。目录名和编号跟随项目的分类设置，空分类不会生成目录。

</details>

## 保存项目与分享文件

| 使用目的 | 选择 | 文件与访问范围 |
| --- | --- | --- |
| 稍后继续整理 | 保存项目 `.orbit` | 保存源文件路径、分类、说明和交付设置。原文件需保留在本机，改名或移动后可重新定位。 |
| 提交作业、归档或跨设备交付 | 导出 ZIP | 包含本次选定的文件副本和离线说明。可通过“导入交付包”校验并恢复为可编辑项目。 |
| 在同一局域网内临时分发 | 生成只读链接 | 通过本机 HTTP 服务提供生成时的文件快照。拿到链接且能连接本机的人可以查看和下载材料。 |

整理、移除和重新分类只更新项目记录，不会移动或删除磁盘上的原文件。每个项目最多包含 2,000 个文件。导出大文件时，请为临时快照和 ZIP 留出足够的磁盘空间。

局域网分享期间需要保持程序运行。修改材料后需重新生成链接。停止分享或退出程序会使链接失效，接收者已经下载的副本仍会保留。

## 工作区与快捷操作

- **分类与模板**　可从课程作业、毕业论文、设计交付等模板开始，在“设置 → 圆盘分类”中调整名称、颜色、图标和顺序，保存为个人模板。每个项目支持 2 至 24 个分类。
- **重复与版本**　同一路径的文件可以直接定位。遇到同名文件时可核对后决定如何处理。更换主文件时，原主文件归入历史版本。
- **悬浮收集**　单击悬浮球展开圆盘，双击返回工作区。选中资源管理器中的文件后，默认按 `Ctrl + 1` 选择放入位置。可在“设置 → 快捷键”中修改组合键。
- **操作引导**　点击工作区右上角的问号，按任务启动分步引导，或搜索常见问题。

## 从源码运行

在 Windows x64 上使用 Node.js 22.12 或更高版本。克隆仓库后，在项目根目录运行以下命令。

```powershell
npm.cmd ci
node node_modules/electron/install.js
npm.cmd start
```

| 命令 | 用途 |
| --- | --- |
| `npm.cmd test` | 验证项目读写、文件选择、局域网分享与预览 |
| `npm.cmd run test:upgrade` | 验证分类、模板、重复文件处理和导出后的重新导入 |
| `npm.cmd run test:ui` | 运行 Electron 界面回归测试 |
| `npm.cmd run build -- --publish never` | 构建 Windows x64 安装程序 `release/File Orbit.exe` |
| `npm.cmd run test:packaged` | 在构建后验证打包版的启动、导入、导出、预览和草稿保存 |

完整命令见 [package.json](package.json)。提交 [问题反馈](https://github.com/zixuan668/File-Orbit/issues) 时，请提供应用版本、Windows 版本、复现步骤、预期行为和实际结果。请先隐去截图中的个人信息和本地路径。

## 版本与许可

[版本记录](RELEASE_NOTES.md) · [MIT 许可证](LICENSE)

早期界面重构参考了 Damir Sokolovsky 的 [unslop](https://github.com/heydamir/unslop)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），并根据文件整理与交付流程调整了布局和交互。
