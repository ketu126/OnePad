# OnePad TL3228X 工程说明

## 软件分层

| 位置 | 用途 |
| --- | --- |
| fw/tl/main.c、port.h、board.c、pins.h | TL3228X D25F 启动、时钟、按键映射、ADC、LED、Flash 和定时器 |
| fw/tl/imu.h | GSPI、FIFO DMA 和 CTB 原始值采集 |
| fw/tl/link.h、radio.c | 帧长和角色校验、收发、确认、相位调整与超时恢复 |
| fw/tl/control.h、usb.c | USB0 设备、标准请求、WebHID Feature、XInput 兼容描述符、DS4 查询 |
| fw/PadCommon | V1.15 输入、压缩、触摸、体感和休眠算法，已替换目标板采样路径 |
| fw/PadUSB/APP | 双侧合并、映射、轮盘、队列、USB 报告、设置存储和遥测 |
| driver | 控制台、本地烧录入口和原版 Windows 轮盘程序 |
| sdk | 泰凌 Platform SDK 4.2.1 构建所需子集。保留 RF 示例入口供核对厂商注释 |
| tests、fw/test*.c | Windows 主机逻辑测试，少数旧寄存器名仅用于旧版模拟输入 |

### 外设与时序

- PLL 192 MHz，D25F 96 MHz，HCLK、PCLK 与 MSPI 48 MHz。系统定时器 24 MHz，累计差分换算为旧版逻辑时钟 1600 Hz。手柄 Timer0 目标 32 kHz，四次扫描合成一点。接收器 Timer0 目标 8 kHz。以实际中断周期和丢点计数为准。
- ADC1 通道 M、L、R 分别为 PB4、PB5、PB6。DMA2 循环双缓冲，每缓冲四组数据。先用 SDK 校准为毫伏，再按 3300 mV 标称满量程映射至 0–4095。报文有 12 位空间，物理有效位数受参考电压、符号位和噪声限制。
- ICM-42688-P 工作于四线 SPI 模式 0。DMA3 发、DMA4 收，FIFO 路径故障时允许降速及直接读取。CTB0、CTB1 轮询当前通道与计数器，按电极各取 128 个基准样本。触摸信号需在最终材料和安装距离下重新定标。
- USB0 使用 EP0 控制、EP1 OUT、EP2 游戏 IN 和 EP3 键鼠 IN。48 字节 Feature 报告走控制管道。沿用原项目的 1A86:FE0A、1A86:FE09 和 054C:09CC 兼容测试标识，未取得量产授权。产品出货前需使用有权使用的标识，复核驱动绑定与协议许可。当前 USB 序列号按角色生成，同时接入两块同角色板可能冲突。
- RF 使用泰凌 2.4 GHz 收发外设，信道参数 17，访问码 0x29417671，发射功率设置 0 dBm。手柄以每 8 个新点一包为目标，可因同步和积压调整点数。短包轮流请求确认，携带丢包恢复、配对、体感、灯效协议和省电所需数据。主控按 UID 过滤独立左右角色。配对用于设备筛选，不提供加密或身份认证。
- 接收器对失联侧执行约 100 ms 的超时释放。休眠关闭 ADC、CTB 和体感，保留定时器唤醒。当前不是断电关机。保存配置时同步擦写，期间可能发生 USB 或无线停顿，需独立统计。
- 板标识优先用 eFuse IEEE 字段，无效时尝试 Flash UID。烧录后需验证每个同角色设备的标识不同，尤其是空白或换过 Flash 的板子。

### 存储布局

| 区域 | 地址或范围 |
| --- | --- |
| 可执行程序 | 从 0x000000 开始，BIN 限制小于 512 KiB，SDK 初始化保护程序所在低地址区 |
| 存档 A | Flash 容量减 0x8000，长度 4096 字节 |
| 存档 B | Flash 容量减 0x7000，长度 4096 字节 |
| 末尾保留区 | 最后 0x6000 字节不分配给本工程存档 |

配置写入交替槽，按页写入并回读，启动按有效校验和代次选择。4 MiB Flash 两槽起点为 0x3F8000 与 0x3F9000。按 SDK 表仅接受 MID 146085、156085、166085、1460C8、1560C8。其他型号可能无法启动或保存。在已有数据的板上使用前要先核实这两个扇区没有另作他用，网页烧录备份不涉及这两个扇区。

## 重新构建

Windows x64，Python 3.10 或更新，泰凌 Andes V5F GCC 12.2.0。已在本机将工具链解压至 %LOCALAPPDATA%\OnePadTools\TL3228X-gcc12。程序自动将源文件暂存到临时目录解决项目路径中的中文问题。新电脑需另取工具链，固件和网页使用不依赖 GCC。

1. 下载 [泰凌 Windows V53xf 工具链](https://doc.telink-semi.cn/tools/vsc/windows/toolchains/V53xf_Windows.tar.xz)。保留 toolchains 与 cygwin 相对路径。若解压到其他位置，将 ONEPAD_TOOLCHAIN 环境变量设为包含 riscv32-elf-gcc.exe 的 bin 目录。
2. 在项目目录运行以下命令。Build.cmd 依次构建两套，也可以单独运行 Python 命令。

~~~powershell
.\Build.cmd
# 单独重建时按需选一条
python build.py
python build.py --rf 2
~~~

3. images 放置主镜像，images/diagnostic-2M 放置诊断镜像。每套含 .bin、.elf、.map、build.log 和 SHA256SUMS.txt。检查 TL 启动标记、标头长度、入口与三个 IRQ 符号，确认无未解析符号后才复制输出。两套产物都保留，网页会读取两份清单。

## 可重复测试

主机 C 测试需要 Zig 0.13.0，在 PATH 提供 zig 或将 ZIG 设为 zig.exe 的全路径。网页测试需要 Edge 以及 Node 可解析的 playwright 包，必要时将 NODE_PATH 设为相应 node_modules。先关闭正在运行的控制台，避免占用本机端口 3228。每次执行测试都不向真实板子写入。

~~~powershell
python tools/test.py
.\driver\runtime\node.exe tests/program.cjs
.\driver\runtime\node.exe tools/test_ui.cjs
~~~

用 Python 运行 tools/wiring.py 从 CSV 更新接线网页。将环境变量 OP_DOCS 设为 1 后重新运行 UI 测试可同步生成三份 PDF。

### 可追溯来源

- [Platform SDK](https://gitee.com/telink-semi/tl_platform_sdk) 版本 4.2.1，提交 16fc4fc8075707612fd37a83193668122c07cd95。参见 [SDK 版本说明](sdk/doc/release_note/tl_platform_sdk_Release_Note.md) 与 [快速入门](https://doc.telink-semi.cn/doc/zh/software/res/sdk/driver/getting_started/platform_sdk_get_started_cn/)。
- 工具链归档 SHA-256 为 E3D43CE1703BC3A172A42FDAF719886F193B2D6AEC2AC0028FA4E295614A097B。
- [泰凌 Windows BDT](https://doc.telink-semi.cn/tools/bdt/Windows/BDT.zip) 使用其中命令行组件。下载包 SHA-256 为 CB76AB06CC7775374B35607453D645B3EBE04083C75797417B415F8CC421E84B。
- [TL3228XEVK96D 设计源文件](https://doc.telink-semi.cn/doc/hardware/design_file/devboard/TL3228XEVK96D.zip)、[EVK 手册](https://doc.telink-semi.cn/doc/hardware/devboard/UM-TL3228X-C_TL3228X_Development_Board_User_Manual.pdf) 和 [硬件设计指南](https://doc.telink-semi.cn/doc/hardware/design_guideline/TL322x_Hardware_Design_Guideline_CN.pdf) 随附供查阅。
- 网页、Node 运行时、Three.js、OnePadWheel 源码及程序和原始算法来自本工作区 V1.15。请保留原始许可和版权标记。本交付供本地工程验证，第三方工具、库、参考资料及标识的再分发需遵循各自授权。
