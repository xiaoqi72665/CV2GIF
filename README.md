# 动图萌转

## 项目概述

动图萌转是一款现代、简洁、采用 Material You 设计风格的本地 GIF 转换工具。它提供了直观的用户界面，支持将 APNG 和常见视频格式转换为高质量 GIF 动画，并提供丰富的参数调节选项，满足各种 GIF 制作需求。

## 项目截图

![动图萌转界面](docs/images/1.png)

## 核心功能

- **多格式支持**：支持 APNG 和常见视频格式转换为 GIF
- **丰富的参数调节**：
  - 缩放比例控制
  - 帧率调整
  - 总帧数限制
  - 循环次数设置
  - 颜色数量调整
  - 有损压缩阈值控制
  - 抗锯齿效果开关
- **现代 UI 设计**：采用 Material You 风格，界面简洁美观
- **多平台支持**：可通过 Electron 或 Tauri 打包为桌面应用
- **实时预览**：转换前可预览效果

## 技术栈

- **前端框架**：React 18 + TypeScript
- **样式方案**：TailwindCSS v3.4+
- **UI 组件**：shadcn/ui（基于 Radix UI + Tailwind）
- **图标库**：Lucide
- **状态管理**：Zustand
- **动画效果**：Framer Motion
- **构建工具**：Vite
- **桌面端**：Electron / Tauri（可选）
- **媒体处理**：FFmpeg + gifsicle

## 环境配置要求

- **Node.js**：v16.0 或更高版本
- **npm**：v7.0 或更高版本
- **Electron 开发**：（可选）
- **Tauri 开发**：（可选）Rust 环境

## 安装步骤

### 1. 克隆项目

```bash
git clone <项目仓库地址>
cd CV2GIF
```

### 2. 安装依赖

```bash
npm install
```

### 3. 安装 FFmpeg（必需，用于桌面端）

由于打包体积原因，`ffmpeg.exe` 和 `ffprobe.exe` 不随安装包提供。

请手动下载 Windows 版本并放到项目根目录的 `ffmpeg/` 目录中：

```
ffmpeg/
  ffmpeg.exe
  ffprobe.exe
```

推荐下载来源（示例）：

```
https://www.gyan.dev/ffmpeg/builds/
```

> 注意：gifsicle 已随应用打包，无需额外安装。
便携版（portable）目录结构示例：

```
动图萌转.exe
resources/
  ffmpeg/
    ffmpeg.exe
    ffprobe.exe
```
打包后的应用请将 FFmpeg 放到安装目录下的 `resources/ffmpeg/`：

```
<安装目录>/resources/ffmpeg/
  ffmpeg.exe
  ffprobe.exe
```

## 使用方法

### 本地开发运行

```bash
npm run dev
```

这将启动 Vite 开发服务器，您可以在浏览器中访问应用。

### Electron 开发运行

```bash
npm run dev:electron
```

这将启动 Electron 开发环境，以桌面应用形式运行。

### 构建生产版本

#### Web 版本

```bash
npm run build
```

构建产物将生成在 `dist/` 目录中。

#### Electron 版本

```bash
npm run build:electron
```

### 基本使用流程

1. **选择文件**：点击文件选择按钮，选择要转换的 APNG 或视频文件
2. **调整参数**：根据需要调整右侧面板中的各项参数
3. **预览效果**：查看实时预览窗口中的效果
4. **开始转换**：点击转换按钮，等待转换完成
5. **保存结果**：转换完成后，点击保存按钮将 GIF 保存到本地

## Tauri 配置（可选）

### 1. 初始化 Tauri

```bash
cargo install tauri-cli
npx tauri init
```

### 2. 配置 Tauri 窗口

在 `src-tauri/tauri.conf.json` 中添加以下配置：

```json
{
  "tauri": {
    "windows": [
      {
        "title": "CV2GIF Studio",
        "width": 1200,
        "height": 760,
        "minWidth": 960,
        "minHeight": 640,
        "resizable": true,
        "decorations": false,
        "transparent": false
      }
    ]
  }
}
```

### 3. 启用窗口控制功能

```bash
npm install @tauri-apps/api
```

并在 `WindowControls` 组件中使用 `@tauri-apps/api/window` 替换内置的全局 `__TAURI__` 调用。

## 常见问题解答 (FAQ)

### Q: 转换速度很慢怎么办？

A: 转换速度取决于原始文件大小和您的电脑性能。对于较大的文件，建议：
- 降低输出分辨率
- 减少总帧数
- 使用 Electron 版本（利用本地 FFmpeg，速度更快）

### Q: 转换后的 GIF 文件太大怎么办？

A: 可以尝试以下方法减小文件大小：
- 降低颜色数量
- 增加有损压缩阈值
- 减少帧率
- 缩短动画时长

### Q: 为什么某些视频格式无法导入？

A: 目前支持的视频格式取决于您使用的 FFmpeg 版本。如果遇到格式不支持的问题，可以：
- 尝试将视频转换为常见格式（如 MP4）后再导入
- 更新 FFmpeg 到最新版本

### Q: 如何在 Tauri 中使用窗口控制按钮？

A: 请参考上文的 Tauri 配置部分，安装 `@tauri-apps/api` 并修改 `WindowControls` 组件。

### Q: 可以在纯前端环境中使用吗？

A: 可以，但对于较大的文件可能会遇到性能问题。纯前端环境建议使用 `@ffmpeg/ffmpeg` (FFmpeg.wasm)，适合体量较小的视频或 APNG。

## 贡献指南

我们欢迎社区贡献！如果您想为项目做出贡献，请遵循以下步骤：

### 1.  Fork 仓库

在 GitHub 上 fork 项目仓库到您自己的账号。

### 2.  创建分支

```bash
git checkout -b feature/your-feature-name
```

### 3.  提交更改

确保您的代码符合项目的代码风格和质量要求：

```bash
# 运行代码检查
npm run lint

# 运行类型检查
npm run typecheck

# 提交更改
git commit -m "Add your feature description"
```

### 4.  推送到远程

```bash
git push origin feature/your-feature-name
```

### 5.  创建 Pull Request

在 GitHub 上创建一个新的 Pull Request，描述您的更改和实现细节。

## 开发规范

- 代码风格：遵循项目现有的代码风格和命名规范
- 提交信息：清晰、简洁地描述您的更改
- 测试：为新功能添加适当的测试
- 文档：更新相关文档以反映您的更改

## 许可证

[MIT License](LICENSE)

## 联系方式

如果您有任何问题或建议，请通过以下方式联系我们：

- GitHub Issues：在项目仓库中创建 Issue
- 电子邮件：<您的邮箱地址>

---

**感谢使用 CV2GIF Studio！** 希望它能帮助您创建出精美的 GIF 动画。


