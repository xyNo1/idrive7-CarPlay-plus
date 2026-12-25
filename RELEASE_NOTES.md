## Cockpit+ v1.0.14 (BMW iDrive 7 FullView 1632×720 · 可调 @1x/@2x 比例尺)

### 套件版本
- `id7_cockpit_plus`：**1.0.14**
- `cluster-render`：**2.9.19**（基于上游 `0.9.7`）
- `waze-on-cluster`：**2.9.11**（基于上游 `0.16.7`，`1632×720` 默认 `@1x 320×142mm` 广视野，支持菜单切回 `@2x 207×92mm`，依赖 `mgu-deploy >= 0.8.35`）
- `robertn_waze_cluster`：**0.7.5**（基于上游 `0.7.2`，支持原车导航自动让位）
- `cockpit-fullview`：**1.2.2**

### 本次核心更新与修复
- **新增「CarPlay 全屏地图比例尺」配置（默认 `@1x 广视野小比例尺 320×142mm`）**：
  - 在 Cockpit+ 仪表设置中可自由选择 **`广视野小比例尺 (@1x, 320×142mm, 默认)`**（~130 PPI，`1632×720 pt` 逻辑画布，高德路网/路名明显缩小、视野大幅变广）或 **`标准清晰 (@2x, 207×92mm)`**（~200 PPI，`816×360 pt`）；切换后在 **Maps on cluster** 点一次「移除补丁 → 应用补丁」并重启 iDrive 即可生效。
- **Disk-Backed TTF 磁盘按需读字体（省 ~10MB 常驻内存）**：
  - `cjk_gothic.pack` 与车机 `BMWTARG.ttf / BMWTALG.ttf` 改为仅常驻紧凑索引表、按需 `fs.readSync` 读取单个字形轮廓 + 700 字 LRU 缓存，显著降低 OAP 进程内存占用。
- **BDC 休眠防唤醒保护（`BDC sleep guard`）**：
  - 监听 `VehicleCondition / vehicleConditionNoCrc` 与主机 `Lifecycle` 电源状态，锁车离车或进入休眠后在 UDS 底层硬拦截所有诊断请求，杜绝熄火唤醒 BDC 导致电瓶放电警告。
- **修复实车开启 Cards Pro（高德/百度截屏导航卡）后不显示的根因**：
  1. 适配开源 `waze-on-cluster 0.16.x` 的 `status.json` 格式（`{"ev":"status","state":"showing","target":"map","cluster":1,"hosted":1}`），不再依赖旧版闭源字段 `dm_navigation / enabled / cluster_enabled`；
  2. 移除对开源 `status.json` 的 10 秒 `mtime` 过期误杀（新版 `waze-on-cluster` 仅在状态变化时重写 `status.json`）；
  3. `/dev/shm/cockpit-cards-pro.json` 与 `/dev/shm/cockpit-cards-day.json` 改为原子写入 + 显式 `0644` 权限，避免 OAP 进程与 `hmi_5000` 跨用户读权限问题。

### 本次核心更新
1. **同步更上游 `robertnisipeanu/idrive-apps` 最新稳定底座（`cluster-render 0.9.7` + `waze-on-cluster 0.16.6`）**
   - **CarPlay / AA 源头 30fps 限速（#379）**：从手机端源头限制仪表推流最高 30fps，显著降低手机发热、Wi-Fi 带宽占用与断连概率；
   - **字典索引块压缩 & 跳过过期手机帧（#385）**：大幅降低仪表地图传输流量，跳帧不排队，彻底适配 KOMBI4 SDF 透明度羽化着色器（`mask_block_shader(bool indexed)`）；
   - **安全带警告后自动继续隐藏原厂转向框（#384）**、**Maps on Cluster 并发停止加速（#382）** 与上传上限安全校验（#116）。
2. **车速表施密特迟滞防抖**
   - 增加 ±0.75 双向迟滞死区 + 350ms 反向毛刺抑制，消除定速巡航时 `62 ↔ 63` 高频跳字，加减速与刹停归零零拖尾。
3. **高德 / 百度截屏导航卡全屏适配与位置可选**
   - 全屏模式自动画在 `panel` 原生画布（`z=22`），新增 `截屏导航卡位置 (全屏)` 设置，支持 **顶部居中（默认保留右侧 BC）** 与 **右侧仪表区（Cards Pro 原版）** 热切换，并在桌面模拟器 `bench` 支持实时预览。
4. **移除重复镜像 `mgu-render`**：避免与 `robertnisipeanu/mgu-store` 官方渲染器冲突。
