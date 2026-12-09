<img src="apps/id7_cockpit_plus/icon.png" width="76" align="right" alt="Cockpit+">

# Cockpit+ for BMW iDrive 7 (`id7_cockpit_plus`)

**BMW iDrive 7 (MGU / KOMBI4 液晶仪表 + HUD 抬头显示) 全屏导航与数字驾驶舱套件**  
[简体中文](#简体中文) | [English](#english)

---

<a id="简体中文"></a>

## 简体中文

> [!NOTE]
> **实车验证状态（`v1.0.11`）**：全屏透明度羽化地图投屏、中央小地图（原厂 `0x100` + 自绘右侧 BC 卡片）、原厂放大地图模式、GPU 极速重绘车速表（含 360° 白天防融纯黑描边、斜体七段数字与表显校准）、昼夜自适应磨砂玻璃、高德/百度可选截屏导航卡、硬件级精准 BC 按键切换（`0x40` 位锁定）、纯燃油低开销优化以及简繁英三语菜单均已在 **BMW iDrive 7（MGU + KOMBI4 + CarPlay）** 实车验证通过。在车机安装或调试前请做好配置备份，**切勿卸载 `mgu-store` 与 `mgu-deploy` 等基础组件**。

**Cockpit+** 是一套完全开源、只读 UDS 采集的 BMW iDrive 7 座舱增强套件。在车机 **MGU Store** 中添加单一开源软件源 `Hyperionism/idrive7-cockpit-plus`，即可一站式安装 `1224×540` 均衡流畅 FullView CarPlay / Android Auto 投屏组件与原生简体中文（`zh-CN`）/ 繁体中文（`zh-TW`）/ 英文界面。

### 核心功能一览

- **三种精简仪表地图模式**（由单一地图模式选项直接控制）：
  1. **`全屏地图 (fullview_dials`，默认)`**：采用 `cluster-render 2.9.18`（基于上游 `0.9.3`）**原生视频着色器透明度羽化（SDF Alpha-Feather）**，片元着色器内置外包框秒拒 + 先遮罩后采样 `discard` 提前剔除，并同步吸收零除法/零 `mod` 乘法解码与上游 SIMD 向量化加速，兼顾流畅帧率与 KOMBI4 表圈自然融合；支持标准档位及 **`28..160 px` 自定义边缘羽化宽度**。
  2. **`中央小地图 (center_panel)`**：回落宝马原生 `0x100` 梯形地图窗口并保留原车数字车速，呈现纯正原厂观感，同时在 `0x203` 覆盖层**完整保留右侧自绘 BC 卡片、顶部转向卡、底部 ETA 与外圈车况**。
  3. **`原厂地图模式 (native)`**：全程释放 `panel 0x203`，100% 回归宝马原生 `0x100` 地图与原厂 `0x200` 右侧 BC 卡片（`waze-on-cluster 2.9.8` 自动对原生小地图做适度放大裁切），同时 HUD（`0x323`）继续正常增强工作。
- **GPU 极速重绘车速表（全天候清晰可读）**：
  - 接入 `cluster-render` 原生 GPU 文本层（4 字节对齐 R8 字形图集）+ `statusCarSpeed2` 事件直驱刷新；内置 **3px 360° 全周纯黑实心描边 + 2px 柔和暗晕**（启动烘焙一次，行驶 0 额外开销），白天浅色地图下依然锐利清晰。
  - 支持 **运动斜体 / 运动粗体 / 斜体七段数字 / 原厂风格** 字体、**4 档字号调节**，以及**可选表显速度偏移**（原厂比例或手动 ±km/h 微调）。
- **昼夜自适应磨砂玻璃 & 高德/百度截屏导航卡（独立可选）**：
  - **昼夜磨砂玻璃主题（`glassTheme`）**：默认 `auto` 自动切换——夜间呈深色磨砂 + 纯白字，白天自动切为**苹果白瓷磨砂 + 深炭青黑字**；开启高德/百度截屏卡时直接通过 `fs.watch` 复用中控地图画面的实时日夜检测（进出隧道无感切换），未开启时按车机校准本地时钟兜底。
  - **高德 / 百度截屏导航卡（`amapCardsPro`，默认关闭）**：基于 **Benn** 开源的 [`BMW-iD7-CarPlay-Cards-Pro`](https://github.com/EMUHUME/BMW-iD7-CarPlay-Cards-Pro)（GPL-3.0）集成于 `cockpit-fullview` 独立 systemd 服务；关闭时零截屏、零 CPU/内存开销；开启后自动输出高德/百度多车道副卡、3D 路口放大图、翡翠绿高速出口牌与 ETA 条，并自动隐藏 Cockpit+ 自身转向卡与 ETA 防止重叠。
- **右侧多功能 BC 卡片与极速局部刷新**：
  - 支持高清专辑封面与连续歌词媒体卡、行程与动力总成（含行程平均能耗）、四轮胎压胎温与智能预警、插混充电完成时间预估；行程/胎压/充电页支持同页局部脏矩形刷新与径向光晕 LUT 缓存。
  - 锁定左拨杆真正 BC 按键位（`0x40` / `64`），**100% 屏蔽闪远光灯（`0x04`）、左右转向灯、远光常亮、自动远光（HBA）及长按重置行程误触发**；关闭多媒体卡片时自动彻底停止媒体代理与专辑封面解码，不影响 BC 翻页。
- **全栈性能优化与长途稳定性守护**：
  - 上游底座已同步至 `cluster-render 0.9.3` + `waze-on-cluster 0.15.2`：包含 **Rust 原生静态常驻守护（后台省 ~100MB 车机内存）**、iDrive 7 `CLOCK_MONOTONIC` DCSM 心跳修复、KOMBI 掉线自动重连、着色器分批下发防重启与 SSE4.2/SSSE3 向量化加速。
  - 主程序内置 **纯燃油（ICE）零无效扫描**、**纯仪表模式自动停用 HUD 状态轮询与视图代理**、**`Uint32Array` 脏矩形比对 + 复用上传缓冲**、**`fs.watch` 事件驱动监听**、**图层隐藏双保险（先隐藏再 drop）** 与 **Node 8 RSS 内存看门狗（160MB 自动优雅重启）**。
- **自由位置微调与安全防撞**：
  - 内置 **组件自由位置微调工作室（`LAYOUT_POS`）**：可选 `2 / 10 / 30 px` 步长，对转向卡、ETA、车速、档位、**实时油耗**、外圈读数与 HUD 自由微调 X/Y 坐标，全程内置 `GEAR_WIN` 防黑块硬边界保护。
  - 来电/通话与方向盘列表自动非抢占让位，挂断后平滑恢复；车内温度与智能异常预警默认关闭以降低后台总线唤醒，按需随时开启。

### 套件组件与版本

| 组件名 | 类型 | 版本 | 说明 |
| :--- | :--- | :--- | :--- |
| **`cluster-render`** | 工具 | `2.9.18` | 基于上游 `0.9.3`（DCSM 心跳修复、KOMBI 自动重连、着色器限速与 SIMD 加速），叠加 `1632x720`、`host_layers`、外包框秒拒 + 先遮罩后采样 SDF 羽化着色器与零除法乘法解码 |
| **`waze-on-cluster`** | 工具 | `2.9.8` | 基于上游 `0.15.2`（Rust 静态守护省 ~100MB 内存、异常帧修复、SSE4.1 缩放、`CLOCK_MONOTONIC` 队列修复），均衡 `1224x540` 全屏推流、`--safe 630x428+296+30`、原生纯地图 ShowUI 与 `0x100` 放大裁切 |
| **`robertn_waze_cluster`** | 应用 | `0.7.1` | *Maps on cluster* 车机控制界面（对齐上游 `0.7.0` 快速启动并识别 `1224x540` 全屏补丁状态） |
| **`mgu-render`** | 工具 *（可选）* | `0.6.26` | OpenGL ES 2 GPU 渲染守护进程（源自 `robertnisipeanu/mgu-store`） |
| **`cockpit-fullview`** | 工具 | `1.2.0` | 自动可逆修复 `cluster-render.local.conf` 槽位/通话让位配置，并内置按需零开销的 `cockpit-cards-pro.service`（基于 Benn 的 `BMW-iD7-CarPlay-Cards-Pro`） |
| **`id7_cockpit_plus`** | 应用 | `1.0.11` | **Cockpit+ 主程序**：全屏羽化地图、昼夜自适应磨砂玻璃、360° 纯黑描边 GPU 车速、高德/百度截屏卡联动、实时油耗 XY 调位、纯燃油/纯仪表按需零轮询、Node 8 内存看门狗与简繁英三语 |

### 通过 MGU Store 安装（Releases 源）

1. 让车机连接手机热点或 Wi-Fi，打开车机 **MGU Store → Sources（软件源）**。
2. 选择 **Releases** 类型添加仓库源：
   ```text
   Hyperionism/idrive7-cockpit-plus
   ```
3. 刷新后安装 **`Cockpit+ 驾驶舱增强`（`id7_cockpit_plus`）**，商店会自动按依赖安装 `cluster-render`、`waze-on-cluster` 与 `cockpit-fullview`。
4. 再安装 **`Maps on cluster`（`robertn_waze_cluster`）** 以管理 CarPlay / Android Auto 投屏补丁。
5. 长按中控音量旋钮约 30 秒重启一次 iDrive 即可生效。

> [!IMPORTANT]
> - 切勿卸载 **`mgu-store`** 和 **`mgu-deploy`**；新版 `waze-on-cluster 2.9.8` 依赖 **`mgu-deploy >= 0.8.35`**，如商店提示请先更新 `MGU Store / mgu-deploy`。
> - 如果此前曾通过其他源安装过 `cluster-render（仪表盘渲染器）` / `waze-on-cluster（地图仪表显示）`，请在 MGU Store 的 **Sources** 中**暂时仅保留 `Hyperionism/idrive7-cockpit-plus` 这一个包含这些组件的源，删除应用商店自带的默认源：`robertnisipeanu/idrive-apps`，装好之后再加回来。当后面遇到无法更新本应用的情况时，重复操作删掉这个源**，再点击更新，即可平滑升级至最新版 `cluster-render 2.9.18` 与 `waze-on-cluster 2.9.8`。

### 本地构建、测试与桌面模拟器

```sh
# 1. 使用 stub-SDK 构建安装包
python3 vendor/cauliflowermossgrape-idrive7-apps/kit/tools/build.py --app-root . --stub-sdk id7_cockpit_plus

# 2. 运行全部自动化测试（核心 34 项 + 伴侣工具/语言包/Schema 2 目录 9 项，共 43 项）
REQUIRE_DIST=1 node test/run_tests.js
node test/fullview_companion_test.js

# 3. 启动本地桌面预览模拟器
npm run bench
```

---

<a id="english"></a>

## English

> [!NOTE]
> **Real-Vehicle Verified (`v1.0.11`)**: Transparency-feathered FullView map projection, OEM-style Center Small Map (`0x100` map + Cockpit+ right BC widgets), zoomed Pure Stock mode, GPU-accelerated speedometer (360° solid black outline + halo for bright daytime maps, 7-seg italic font & speed offset), Day/Night adaptive frosted glass, optional on-demand AMAP/Baidu Cards Pro, hardware-verified `0x40` BC stalk detection, pure-ICE/cluster-only zero-polling optimizations, and `zh-CN` / `zh-TW` / `en` localization have been verified on **BMW iDrive 7 (MGU + KOMBI4 + CarPlay)**. Always back up your configuration and **never uninstall `mgu-store` or `mgu-deploy`**.

**Cockpit+** is an open-source, read-only UDS **BMW iDrive 7 (MGU / KOMBI4 + HUD)** FullView navigation and digital cockpit suite packaged for **MGU Store (Releases feed)**. Adding **`Hyperionism/idrive7-cockpit-plus`** delivers balanced `1224x540` CarPlay / Android Auto cluster projection alongside calibrated KOMBI4 & HUD widgets.

### Key Features

- **Three Streamlined Map Modes** (single unified selector):
  1. **`FullView Map (fullview_dials`, default)**: Uses `cluster-render 2.9.18` (rebased on upstream `0.9.3`) with an **early bounding-box reject + mask-before-sample `discard` KOMBI4 bezel SDF shader** and zero-division multiply block decode, plus preset and custom **`28..160 px`** feather widths.
  2. **`Center Small Map (center_panel)`**: Unhosts the map cleanly to BMW's native `0x100` trapezoid slot with the native OEM digital speed readout while keeping **Cockpit+'s self-drawn right BC cards, top turn card, bottom ETA pill, and outer vitals** active on `0x203`.
  3. **`Pure Stock Map (native)`**: Releases `panel 0x203` completely for genuine stock `0x100` map (with `waze-on-cluster 2.9.8`'s ~1.33x centered zoom crop) and stock `0x200` BC card, while HUD (`0x323`) remains active.
- **All-Weather GPU Speedometer**:
  - Uses `cluster-render`'s native GPU text layer (4-byte aligned R8 glyph atlas) + event-driven `statusCarSpeed2` updates with a pre-baked **3px 360° solid black outline + 2px soft dark halo** (zero runtime overhead) for razor-sharp daytime legibility over bright white maps.
  - Configurable **Sport Italic / Sport Bold / 7-Segment Italic / OEM** fonts, **4 size scales**, and optional **speed display offset compensation**.
- **Day/Night Adaptive Frosted Glass & Optional AMAP/Baidu Cards Pro**:
  - **Adaptive Frosted Glass (`glassTheme`)**: Auto-switches between dark translucent glass (night) and **Apple frosted porcelain + charcoal ink (day)**; directly reuses real-time center-screen map daylight detection via `fs.watch` when Cards Pro is enabled, with calibrated car-clock fallback.
  - **AMAP / Baidu Screen-Capture Cards (`amapCardsPro`, off by default)**: Powered by **Benn**'s [`BMW-iD7-CarPlay-Cards-Pro`](https://github.com/EMUHUME/BMW-iD7-CarPlay-Cards-Pro) (GPL-3.0) bundled as an on-demand systemd service in `cockpit-fullview`; zero capture/CPU overhead when off, and auto-hides Cockpit+'s own turn card & ETA pill when enabled to prevent overlap.
- **Full-Stack Performance & Long-Drive Stability**:
  - Rebased native stack on upstream `cluster-render 0.9.3` + `waze-on-cluster 0.15.2` (**Rust static daemons saving ~100MB RAM**, iDrive 7 `CLOCK_MONOTONIC` DCSM heartbeat & queue fixes, KOMBI reconnect recovery, shader pacing, and SSE4.2/SSSE3 vectorization).
  - Pure-ICE zero-scan gating, cluster-only HUD proxy/file-poll shutdown, media proxy teardown when `widgetMedia=false`, `Uint32Array` dirty-rect diffing + reusable pack buffer, `fs.watch` event-driven status monitoring, hide-before-drop layer teardown, and a **160MB Node 8 RSS memory watchdog**.
- **Position Studio & Hardware Protection**:
  - In-car **Widget Position Studio (`LAYOUT_POS`, `2 / 10 / 30 px`)** covering turn card, ETA, speed, gear, **real-time fuel readout**, outer vitals, and HUD with strict `GEAR_WIN` anti-blackbox clearance.

### Components

| Component | Kind | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **`cluster-render`** | Tool | `2.9.18` | Upstream `0.9.3` base (DCSM heartbeat fix, KOMBI recovery, shader pacing, SIMD) + `1632x720`, `host_layers`, early-discard bezel SDF mask shader & multiply block decode |
| **`waze-on-cluster`** | Tool | `2.9.8` | Upstream `0.15.2` base (static Rust daemons saving ~100MB RAM, SSE4.1 scaling, `CLOCK_MONOTONIC` fix) + balanced `1224x540` FullView, `--safe 630x428+296+30`, map-only ShowUI & `0x100` zoom crop |
| **`robertn_waze_cluster`** | App | `0.7.1` | *Maps on Cluster* iDrive UI (aligned with upstream `0.7.0` fast-start, recognizes `1224x540` FullView patching) |
| **`mgu-render`** | Tool *(optional)* | `0.6.26` | 60 fps OpenGL ES 2 GPU renderer daemon (from `robertnisipeanu/mgu-store`) |
| **`cockpit-fullview`** | Tool | `1.2.0` | Reversibly configures `cluster-render.local.conf` and bundles the optional on-demand `cockpit-cards-pro.service` (by Benn, GPL-3.0) |
| **`id7_cockpit_plus`** | App | `1.0.11` | **Cockpit+**: alpha-feathered FullView, Day/Night frosted glass, 360°-outlined GPU speed, optional AMAP/Baidu Cards Pro bridge, Position Studio, demand-gated ICE/cluster-only optimizations & Node 8 RSS watchdog |

### Install via MGU Store (Releases Feed)

1. Connect the head unit to Wi-Fi / hotspot and open **MGU Store → Sources**.
2. Add a **Releases** source:
   ```text
   Hyperionism/idrive7-cockpit-plus
   ```
3. Install **`Cockpit+` (`id7_cockpit_plus`)** (auto-resolves `cluster-render`, `waze-on-cluster`, and `cockpit-fullview`; requires `mgu-deploy >= 0.8.35`) and **`Maps on cluster` (`robertn_waze_cluster`)**.
4. Reboot iDrive once (hold the volume knob for ~30 seconds).

### Local Build & Test

```sh
python3 vendor/cauliflowermossgrape-idrive7-apps/kit/tools/build.py --app-root . --stub-sdk id7_cockpit_plus
REQUIRE_DIST=1 node test/run_tests.js
node test/fullview_companion_test.js
npm run bench
```

---

## Credits & License

- Built upon [`chyiz/idrive7-cluster-plus`](https://github.com/chyiz/idrive7-cluster-plus), [`cauliflowermossgrape/idrive7-apps`](https://github.com/cauliflowermossgrape/idrive7-apps), [`robertnisipeanu/idrive-apps`](https://github.com/robertnisipeanu/idrive-apps), [`robertnisipeanu/mgu-store`](https://github.com/robertnisipeanu/mgu-store), and **Benn**'s [`EMUHUME/BMW-iD7-CarPlay-Cards-Pro`](https://github.com/EMUHUME/BMW-iD7-CarPlay-Cards-Pro) (GPL-3.0; see [`NOTICE`](./NOTICE)).
- `id7_cockpit_plus`, `waze-on-cluster`, `robertn_waze_cluster`, `cockpit-fullview` (`dashboard_cards.js`): **GPL-3.0-only / GPL-3.0-or-later**
- `cluster-render` client/protocol/kit: **MPL-2.0**; service: **GPL-3.0-or-later**
- `mgu-render`: **GPL-3.0 / MIT**
