/**
 * CLI 主入口
 * 手术室排程推荐引擎命令行工具
 */

import dotenv from 'dotenv';
dotenv.config();

import { initDatabase, getDatabase } from '../db/db';
import chalk from 'chalk';

// 初始化数据库
initDatabase();
getDatabase();

// 动态导入命令模块
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  // 全局 --help 检查：仅在没有子命令时触发
  // 场景: node cli.js --help, node cli.js help --help, node cli.js (no args)
  // 排除: node cli.js list --help (由 list 命令自己处理)
  const isGlobalHelp =
    (command === 'help' && (!args[1] || args[1] === '--help' || args[1] === '-h')) ||
    (command === '--help' || command === '-h');

  if (isGlobalHelp) {
    showHelp();
    return;
  }

  switch (command) {
    case 'list':
      await import('./commands/list').then(m => m.default());
      break;
    case 'recommend':
      await import('./commands/recommend').then(m => m.default());
      break;
    case 'status':
      await import('./commands/status').then(m => m.default());
      break;
    case 'batch-recommend':
      await import('./commands/batch-recommend').then(m => m.default());
      break;
    case 'gantt':
      await import('./commands/gantt').then(m => m.default());
      break;
    case 'conflicts':
      await import('./commands/conflicts').then(m => m.default());
      break;
    case 'history':
      await import('./commands/history').then(m => m.default());
      break;
    case 'help':
    default:
      showHelp();
      break;
  }
}

function showHelp() {
  console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║         手术室排程推荐引擎 - CLI 帮助                    ║
╠══════════════════════════════════════════════════════════════╣
║  用法: node cli.js <命令> [选项]                          ║
╠══════════════════════════════════════════════════════════════╣
║  命令:                                                      ║
║    list              列出手术申请列表                       ║
║    recommend <id>    获取手术室推荐                         ║
║    status            查看手术室状态                         ║
║    batch-recommend   批量推荐                               ║
║    gantt             甘特图视图                             ║
║    conflicts <id>    检测约束冲突                           ║
║    history           查看推荐历史                           ║
║    help              显示此帮助                             ║
╠══════════════════════════════════════════════════════════════╣
║  选项:                                                      ║
║    --date YYYY-MM-DD    指定日期                           ║
║    --json              输出JSON格式                        ║
║    --csv               输出CSV格式                        ║
║    --or <name>         指定手术室名称                      ║
╚══════════════════════════════════════════════════════════════╝
  `));
}

// 捕获错误
process.on('uncaughtException', (err) => {
  console.error(chalk.red('错误:'), err.message);
  process.exit(1);
});

main().catch(err => {
  console.error(chalk.red('执行失败:'), err.message);
  process.exit(1);
});
