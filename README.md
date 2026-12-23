# Himaru

一颗小樱桃，纯净追剧世界。

Himaru 是一款面向 Android 的免费影视客户端：浅橙 × 白的原创界面、海内外片源聚合、多源弹幕与多线路自动换源，收藏、观看进度与设置全部保存在本机，无需注册账号。

本仓库同时提供已签名的正式版安装包：[下载 Himaru 1.0.0](https://github.com/lxl626/Himaru-/releases/download/v1.0.0/Himaru-v1.0.0.apk)，或前往 [Releases](https://github.com/lxl626/Himaru-/releases) 查看全部版本。

## 功能

- **片库与搜索**：剧集、电影、综艺、动漫、纪录片频道，按类型 / 地区 / 年份筛选；支持片名、拼音、首字母搜索，附影视热搜与联想。
- **多线路播放**：自动探测可用线路，播放失败自动换源；可手动切换线路与清晰度。
- **多源弹幕**：腾讯、爱奇艺、优酷、芒果、B 站弹幕聚合，颜色、字号、透明度、显示区域与屏蔽词可调。
- **倍速与手势**：0.5x–3x 倍速；长按临时加速；双击两侧快退 / 快进 10 秒；横屏自动进入全屏。
- **跳过片头片尾**：自动跳过开场，播完自动下一集。
- **投屏**：DLNA 投到电视，手机作为遥控器。
- **TVBox 路线**：导入单仓 / 多仓配置，接入自定义片源与网盘。
- **离线下载**：直链线路可下载到本机，断网也能观看，下载管理页可查看进度与删除。
- **我的空间**：收藏、按日期分组的观看历史、看过 / 收藏 / 在看数据概览。
- **本地优先**：收藏、历史、搜索记录与偏好全部保存在设备本地，不上传云端。

## 界面

浅橙 × 白配色，原创布局：悬浮顶栏卡（品牌 + 搜索 + 频道胶囊）、今日主推大卡、五格快捷入口、三列海报墙、岛屿式底部导航、抽屉式播放信息区、浮动标签设置分组。

功能与设置合并在「功能」页：内容发现、播放增强、我的空间、离线四组功能卡，下方为播放设置、数据清理与关于（含开源致谢）。

## 安装

1. 下载 [`Himaru-v1.0.0.apk`](https://github.com/lxl626/Himaru-/releases/download/v1.0.0/Himaru-v1.0.0.apk)（也在仓库根目录）。
2. 允许「安装未知来源应用」后安装。
3. 最低支持 Android 7.0（API 24）。

> 安装包使用项目自有密钥签名。如需自行编译，请使用自己的 keystore（见下文）。

## 构建

环境：JDK 17、Node.js、Android SDK（compileSdk 37 / build-tools 37.0.0）。

```bash
npm install
npm run build:mobile                 # 构建移动端 Web 包（dist-mobile）
cd android
echo "sdk.dir=/path/to/android-sdk" > local.properties
printf 'storeFile=himaru.keystore\nstorePassword=******\nkeyAlias=himaru\nkeyPassword=******\n' > keystore.properties
./gradlew assembleRelease
```

产物：`android/app/build/outputs/apk/release/app-release.apk`。

## 开源致谢

Himaru 基于以下开源项目构建，感谢它们的作者与贡献者：

| 项目 | 许可 | 地址 |
| --- | --- | --- |
| PandaTv | MIT | https://github.com/7788dev/PandaTv |
| React | MIT | https://github.com/facebook/react |
| hls.js | Apache-2.0 | https://github.com/video-dev/hls.js |
| QuickJS | MIT | https://github.com/bellard/quickjs |
| Lucide Icons | ISC | https://github.com/lucide-icons/lucide |
| Base UI | MIT | https://github.com/base-ui/base-ui |
| Inter / Noto Sans SC | OFL | https://github.com/google/fonts |

完整第三方许可文本见应用内「功能 → 关于 → 开源许可」与仓库 `THIRD_PARTY_NOTICES.md`、`resources/licenses/`。

## 免责声明

- 本项目是开源播放器框架，提供界面、播放调度、弹幕与本地记录功能；项目不运营、不托管、不上传任何影视内容。
- 内置第三方片源仅用于播放器可用性与兼容性测试，由各自提供方运营，本项目不保证其可用性与合法性。
- 请遵守当地法律法规、版权规定与第三方使用条款；请勿点击片源中的可疑广告、扫码付款或填写个人信息。
- 本应用仅供个人学习研究使用，不作商业用途。
