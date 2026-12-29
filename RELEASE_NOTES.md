## Cockpit+ v1.1.2 (CarPlay 一体深黑导航卡 + Cards Pro 底部 ETA 胶囊 + 模拟器配置修复)

基于 `v1.1.1` 的体验升级版（原生组件 `cluster-render 2.9.20` / `waze-on-cluster 2.9.16` / `cockpit-fullview 1.2.26` 保持不变，支持 GitHub Actions `reuse_native_from: v1.1.0` fast 1 分钟出包）：
1. **仪表顶部「CarPlay 一体深黑导航卡」（默认启用，支持 `turnCardStyle` 切回经典分离样式）**：
   - 全天候深炭黑半透明磨砂大圆角底板，白天白地图/夜间黑地图均高对比清晰；
   - 上半区纯白转向箭头 + 大号纯白中文距离单位（`米` / `公里`）+ 纯白加粗路名；
   - 有高德 C++ 视觉车道或 CarPlay 原生车道时，黑卡向下无缝延展并居中平铺无竖线纯净多车道箭头（可行纯白、不可行暗灰），并自动隐藏仪表底部重复独立车道条以释放视野。
2. **底部 ETA 到达胶囊参考 Cards Pro 样式**：
   - 全天候深炭黑半透明满圆角胶囊，按文本实际宽度自适应居中；
   - 全纯白加粗、三段宽空格分隔（如 `18:08 到达   14 分钟   3.7 公里`），去除浅蓝前缀与生硬竖线。
3. **修复配置项类型与模拟器中文化**：
   - 修复 `app.json` 中 `carplayMapScale` / `glassTheme` 误标 `select` 导致模拟器缺失下拉项的问题（改为标准 `choice`），并为 `bottomFuelNudgeX` / `bottomFuelNudgeY` 补齐 `steps` 数组；
   - 桌面模拟器 `bench/server.js` 支持实时中文化渲染全部设置项。

---

## Cockpit+ v1.1.1 (CarPlay 内存补丁诊断修复 + 扫码日志增强)

基于 `v1.1.0` 的快速迭代修复版（原生组件 `cluster-render 2.9.20` / `waze-on-cluster 2.9.16` 保持不变，支持 fast 复用构建）：
1. **修复 `app.json` 屏幕组件注册**：将 `DIAG_CARPLAY_RES` 正确注册进 `DIAG` 屏，将 `carplayMapScale` 与 `glassTheme` 补入经典菜单（消除 `WARN no RHMI component named DIAG_CARPLAY_RES`）。
2. **手机扫码日志新增 CarPlay 内存补丁精确检测**：`carplay_patch_status.txt` 直接采集 `/var/opt/waze-on-cluster/inmem-carplay.json`、`/run/waze-on-cluster/carplay.result` 并执行 `carplay_patch.js overlay --plan`，输出当前内存补丁实际注入的 `mm` 物理尺寸（`320x142mm` / `207x92mm` / `138x61mm`）。
3. **修复 `journal_services.txt` 时钟跳变空日志**：`journalctl` 改用 `-b 0` 按本次开机抓取，并新增收集 `waze-on-cluster-patchd` 与 `waze-on-cluster-boot` 日志。

---

## Cockpit+ v1.1.0 (FullView 1632×720 + 原生 C++ 视觉服务整合版)

本版本以正式版上游 `Hyperionism/idrive7-cockpit-plus v0.10.6` 为新基线，完整整合 **原生 C++ 高德视觉服务、手机扫码日志导出、图形化车机菜单与 1632×720 字典块压缩**，同时 **100% 保留本地实车精调的全部 8 项定制优化**。

### 一、新增上游 `v0.10.6` 四大核心能力
1. **原生 C++ 中控视觉服务 `cockpit-cid-vision`**（全面替代旧 Node.js Cards Pro）：
   - 实时识别中控高德多车道箭头并原生重绘，仪表右侧 BC 栏自动显示 2D/3D 实景路口图；
   - 新增手机浏览器校准网页（`cockpit_vision_web.js`）与原生车道注入器（`cockpit_lane_inject.js`）；
   - CI 通过 Ubuntu 18.04 Docker 编译并校验 MGU `ld-linux-x86-64.so.2` ABI。
2. **手机扫码一键导出诊断日志**：`diag_recorder.js` + `qr_gen.js` + `cockpit-logs.socket/.service`（按需触发，零常驻开销）。
3. **底层渲染与 CPU 降载优化**：
   - 将 `cluster-render` 字典索引块去重 + bank 差分上传扩展至 `1632×720` 全屏模式；
   - 回移植 `idrive-apps` PR #438：无线 CarPlay 期间停用持续 `dlt-receive` 监听，显著降低车机 CPU 占用并提升连接稳定性；
   - 新增渲染缓冲复用与性能采样器（`perf_sampler.js`）、Disk-Backed TTF（省 ~10MB 内存）及 BDC 休眠防唤醒保护。
4. **图形化车机操作界面 & 俯视车体健康卡片**：新增 `cockpit_menu.js` 全屏交互式菜单与右侧 BC 俯视车体胎压/温度健康卡片（`car_schematic.js`）。

### 二、完整保留本地 8 项实车精调定制
1. **实车大视野仪表盘边框**：完整保留 `halfW=834 / topY=50 / botY=634` GLSL 轮廓、托管画布 `x=96, y=0, w=1728, h=668`、`0..160px` 自定义羽化（支持 `0px` 硬边）与 `boot-fullview.conf` 开机瞬间托管。
2. **更上游原生基线 + 可配置 CarPlay 比例尺**：锁定 `idrive-apps@4709af7d`（原车导航自动让位 PR #390），保留 `carplayMapScale`（默认 `1x` `320×142mm` 广视野 / 可选 `2x` `207×92mm`）。
3. **车速表三项增强**：`digital` 斜体七段数字字体、360° 实心纯黑白天防融描边（`SHADOW_R = 5`）、施密特迟滞防抖（±0.75 双向死区 + 350ms 反向毛刺抑制，消除 `62 ↔ 63` 跳字）。
4. **昼夜自适应磨砂玻璃**：保留 `glassTheme`（`auto` / `night` / `day`）。
5. **实时油耗 XY 轴自由微调**：保留左下角实时油耗悬浮块（`bottom_fuel`）与 `bottomFuelNudgeX` / `bottomFuelNudgeY` 自由定位。
6. **纯燃油 / 无 HUD 低开销默认配置**：默认关闭 `cabinTempDisplay` 与 `smartAlerts`，纯燃油模式跳过 `/dev/shm/cluster-info` 空闲目录扫描。
7. **变速箱油温 EGS `DA12` 双源读取**。
8. **DIAG 诊断页顶部新增 `DIAG_CARPLAY_RES`**：实车一键查看 CarPlay 实际码流分辨率、配置文件与比例尺状态。

### 三、本次打包组件版本
- `id7_cockpit_plus`: **`1.1.0`**
- `cockpit-fullview`: **`1.2.25`**（内含 `cockpit-cid-vision` 原生 C++ 服务）
- `cluster-render`: **`2.9.20`**（1632×720 MapUpload 字典块压缩 + 本地大边框遮罩）
- `waze-on-cluster`: **`2.9.16`**（PR #390 原车导航让位 + PR #438 关闭持续 DLT + 可配 1x/2x 比例尺）
- `robertn_waze_cluster`: **`0.7.6`**
