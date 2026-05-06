# Surgery Schedule Recommender（手术室排程推荐引擎）

## 项目简介

手术室排程推荐引擎 — 输入手术申请和资源约束，输出「下一个最优可用手术室+时间槽」推荐。

核心模块：
- **HIS数据适配器**：从医院信息系统读取手术申请数据
- **约束图建模引擎**：将手术申请和资源约束建模为图结构
- **回溯搜索推荐引擎**：使用回溯搜索算法找最优可用手术室+时间槽
- **甘特图可视化**：ASCII/文本输出手术室排班甘特图
- **CLI/API接口**：命令行工具和REST API两种交互方式

## 功能特性

- 查看手术申请列表
- 获取手术室推荐
- 查看手术室当日状态
- 批量推荐
- 甘特图可视化
- 冲突检测
- CLI和API两种交互方式

## 技术栈

- **运行时**：Node.js / TypeScript
- **数据库**：SQLite（better-sqlite3）
- **CLI**：Chalk（彩色输出）、Figlet（ASCII艺术字）
- **API**：Express + Cors
- **测试**：Jest + ts-jest

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
