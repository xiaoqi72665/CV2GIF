# 动图萌转 · CV2GIF

一款 Windows 本地 GIF 转换工具，使用 React、Electron、FFmpeg 和 gifsicle，采用 Material You 风格。支持 APNG 和常见视频格式导入、批量转换、尺寸、帧率、循环、调色板等参数调整。媒体文件在本机处理，不上传；字体随应用提供，无需连接 Google Fonts。

![软件界面](docs/images/1.png)

## 使用与开发

目前维护 Windows 桌面版本。Vite 网页预览只用于开发 UI，不具备本地转换能力。未实现 Tauri、macOS 或 Linux 打包。

环境：Node.js 22 或 24、npm、Git、Windows x64。

```powershell
git clone https://github.com/xiaoqi72665/CV2GIF.git
cd CV2GIF
npm ci
```

从 [gyan.dev](https://www.gyan.dev/ffmpeg/builds/) 获取 Windows FFmpeg（建议 essentials build），解压后将 ffmpeg.exe、ffprobe.exe、LICENSE 和 README.txt 放入项目根目录的 ffmpeg/。可选：从 [Gifsicle](https://www.lcdf.org/gifsicle/) 获取 Windows 版本并将 gifsicle.exe 放入 gifsicle/。缺少 gifsicle 时会跳过可选的调色板后处理。两个工具分别运行于独立进程，二进制文件不纳入源码仓库。

```powershell
npm run dev:electron
npm run typecheck
npm run build
npm run build:electron
```

如 PowerShell 阻止 npm.ps1，改用 npm.cmd。前端产物位于 dist-renderer/，本地安装包位于 release/。打包前准备上述工具；打包命令不会自动上传 Release。

## 转换

导入 APNG / MP4 / MOV / WebM / GIF 等文件，设置转换参数后从队列开始处理。输出 GIF 位于输入文件同一目录；如果目标已经存在，转换会报告冲突而不是覆盖。GIF 本身仅支持最多 256 色及单一透明索引，不能无损保留 APNG 半透明边缘。

## 许可证与第三方组件

自有源码采用 [MIT](LICENSE)。第三方代码、字体、媒体工具和其他素材仍适用各自授权，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。本项目的源码许可证不等同于 FFmpeg / gifsicle 二进制的分发授权。发布包含它们的安装包前须履行对应许可证义务。

欢迎通过 [GitHub Issues](https://github.com/xiaoqi72665/CV2GIF/issues) 提出建议或报告问题；提交问题前请删除日志中的私人文件路径、文件名和其他个人信息。

作者：[不鹤](https://github.com/xiaoqi72665)
