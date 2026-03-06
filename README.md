# RSS Flow - 优雅的RSS阅读器

一个现代化、功能丰富的RSS阅读器，支持博客、播客和社交媒体订阅，采用深色主题设计，提供流畅的阅读体验。

![RSS Flow](./screenshot.png)

## ✨ 功能特性

### 📰 RSS订阅管理
- 添加/删除/刷新订阅源
- 支持 RSS 2.0 和 Atom 格式
- 自动获取订阅源标题、图标和描述
- 按博客、播客、社交媒体分类管理
- 导入/导出 OPML 文件

### 📖 内容阅读
- 文章列表浏览（标题、摘要、缩略图）
- 已读/未读状态标记
- 收藏功能
- 全文阅读模式
- 搜索文章
- 按分类和状态筛选

### 🎧 播客播放
- 内置音频播放器
- 播放/暂停/上一首/下一首
- 进度拖拽控制
- 播放速度调节 (0.5x - 2.0x)
- 音量控制
- 播放进度记忆

### 🎨 界面设计
- 现代化深色主题（支持浅色/自动模式）
- 响应式设计，支持移动端
- 流畅的动画过渡
- 侧边栏导航布局
- 优雅的字体排版

### 💾 数据管理
- 本地存储（localStorage）
- 数据导入/导出（JSON格式）
- OPML格式订阅导入
- 自动保存阅读进度

## 🚀 快速开始

### 方式一：直接打开
1. 下载本项目文件
2. 用浏览器直接打开 `index.html`
3. 开始添加你的RSS订阅源

### 方式二：本地服务器（推荐）
```bash
cd rss-reader

# Python 3
python -m http.server 8080

# Node.js
npx serve .

# 或使用 VS Code Live Server 插件
```

然后访问 `http://localhost:8080`

## 📋 使用说明

### 添加订阅源
1. 点击左侧「添加订阅」按钮
2. 输入RSS订阅地址
3. 选择分类（博客/播客/社交媒体）
4. 点击确认

### 推荐订阅源
- **博客**：阮一峰博客、36氪
- **播客**：忽左忽右、声东击西
- **社交媒体**：Twitter/X（需RSSHub）、YouTube频道

### RSSHub 推荐
RSSHub 是一个开源的RSS生成器，可以将各种网站转换为RSS订阅源。

```
GitHub Trending: https://rsshub.app/github/trending/daily/javascript
Twitter 用户: https://rsshub.app/twitter/user/username
YouTube 频道: https://rsshub.app/youtube/channel/channelId
Bilibili UP主: https://rsshub.app/bilibili/user/video/uid
```

更多订阅源请参考 [RSSHub 文档](https://docs.rsshub.app)

### 播客收听
- 带有音频的文章会显示「播放音频」按钮
- 点击后底部播放器条出现
- 支持播放控制、进度拖拽、速度调节

### 键盘快捷键
- `Space` - 播放/暂停（阅读文章时）
- `Esc` - 关闭弹窗/返回列表

## 🛠️ 技术栈

- **纯前端实现**：HTML5 + CSS3 + JavaScript
- **RSS解析**：rss2json API
- **音频播放**：Howler.js
- **图标**：Lucide Icons
- **数据存储**：localStorage

## 📁 项目结构

```
rss-reader/
├── index.html          # 主页面
├── css/
│   └── style.css       # 样式文件
├── js/
│   ├── app.js          # 主应用逻辑
│   ├── rss-parser.js   # RSS解析模块
│   ├── player.js       # 音频播放器模块
│   └── storage.js      # 本地存储管理
└── README.md           # 使用说明
```

## ⚙️ 自定义设置

点击左下角「设置」按钮可以调整：
- 主题：深色/浅色/跟随系统
- 字体大小：小/中/大
- 自动标记已读
- 显示文章摘要

## 🌐 浏览器兼容性

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## ⚠️ 注意事项

1. **RSS跨域问题**：使用rss2json免费API有请求频率限制（每小时100次），如需高频使用建议：
   - 自建 rss2json 服务
   - 使用浏览器扩展绕过CORS
   - 部署到本地使用代理

2. **音频格式**：播客播放依赖源站提供的音频格式（通常为MP3/M4A），某些格式可能无法播放

3. **数据存储**：所有数据存储在浏览器本地，清除浏览器数据会丢失订阅列表

## 📄 许可证

MIT License

## 🙏 致谢

- [rss2json](https://rss2json.com/) - RSS解析服务
- [Howler.js](https://howlerjs.com/) - 音频播放库
- [Lucide](https://lucide.dev/) - 图标库
- [RSSHub](https://rsshub.app/) - RSS生成器

---

Made with ❤️ for RSS lovers
