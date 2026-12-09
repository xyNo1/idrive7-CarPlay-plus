## Cockpit+ v1.0.11 (BMW iDrive 7 FullView 1224×540)

### 套件版本
- `id7_cockpit_plus`：**1.0.11**
- `cluster-render`：**2.9.18**（基于上游 `0.9.3`）
- `waze-on-cluster`：**2.9.8**（基于上游 `0.15.2`，依赖 `mgu-deploy >= 0.8.35`）
- `robertn_waze_cluster`：**0.7.1**
- `cockpit-fullview`：**1.2.0**

### 本次核心更新
1. **底层原生底座大升级（解决偶发闪退与 CarPlay 断连）**
   - 同步上游 Rust 静态常驻守护（后台省 ~100MB 车机内存防 OOM）、iDrive 7 `CLOCK_MONOTONIC` DCSM 心跳修复、KOMBI 断线自动重连与 SIMD 加速。
2. **全天候可读性 & 昼夜自适应磨砂玻璃**
   - GPU 车速表升级为 **3px 360° 纯黑实心描边 + 2px 暗晕**，白天白底地图下依然清晰锐利；
   - 新增 **磨砂玻璃昼夜主题**（默认自动）：夜间深色通透、白天切为苹果白瓷磨砂 + 深炭字，支持实时复用中控画面日夜检测与时钟兜底。
3. **可选高德 / 百度中控截屏导航卡（默认关闭，零开销）**
   - 基于 Benn 的 `BMW-iD7-CarPlay-Cards-Pro`（GPL-3.0）集成于 `cockpit-fullview` 独立服务，开启后自动隐藏 Cockpit+ 自身转向卡与 ETA 避免重叠。
4. **实车稳定性与性能细节优化**
   - FullView 车速表防重影保护（未投屏/断连瞬间不重叠原厂车速）；
   - 变速箱油温（EGS）双源读数修复 + `DA12` 兜底；
   - 纯燃油（ICE）/ 纯仪表零无效轮询、关多媒体停代理、Node 8 160MB 内存看门狗、`fs.watch` 监听与图层先隐藏再销毁双保险；
   - 移除重复镜像的 `mgu-render`，避免与 `robertnisipeanu/mgu-store` 官方渲染器冲突。
