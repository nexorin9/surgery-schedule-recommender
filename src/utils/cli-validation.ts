/**
 * CLI 输入验证工具
 * 提供统一的输入参数验证功能
 */

import chalk from 'chalk';

/**
 * 验证日期格式（YYYY-MM-DD）
 */
export function validateDateFormat(dateStr: string): boolean {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateStr)) {
    return false;
  }
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
}

/**
 * 验证日期范围（不能是未来太远的日期，例如超过1年）
 */
export function validateDateRange(dateStr: string): boolean {
  const date = new Date(dateStr);
  const now = new Date();
  const oneYearLater = new Date();
  oneYearLater.setFullYear(now.getFullYear() + 1);

  return date >= now && date <= oneYearLater;
}

/**
 * 打印日期格式错误
 */
export function printDateFormatError(dateStr: string, command: string): void {
  console.error(chalk.red(`错误: 无效日期格式 "${dateStr}"`));
  console.log(chalk.yellow(`用法: ${command} [--date YYYY-MM-DD]`));
  console.log(chalk.dim('  日期格式示例: 2026-05-06\n'));
}

/**
 * 验证手术申请ID（必须为正整数）
 */
export function validateSurgeryId(idStr: string): { valid: boolean; id?: number; error?: string } {
  const id = parseInt(idStr, 10);

  if (isNaN(id) || id <= 0) {
    return {
      valid: false,
      error: `无效的手术申请ID "${idStr}"，请输入正整数`
    };
  }

  return { valid: true, id };
}

/**
 * 打印手术申请ID错误
 */
export function printSurgeryIdError(idStr: string, command: string): void {
  console.error(chalk.red(`错误: 无效的手术申请ID "${idStr}"`));
  console.log(chalk.yellow(`用法: ${command} <手术申请ID>`));
  console.log(chalk.dim('  ID必须是正整数，例如: 1, 2, 3...\n'));
}

/**
 * 验证手术室代码
 */
export function validateRoomCode(code: string): boolean {
  // 手术室代码应为非空字符串
  return code !== undefined && code !== null && code.trim().length > 0;
}

/**
 * 打印缺少必要参数错误
 */
export function printMissingRequiredArg(argName: string, command: string, example: string): void {
  console.error(chalk.red(`错误: 缺少必要参数 "${argName}"`));
  console.log(chalk.yellow(`用法: ${command} ${example}`));
}

/**
 * 验证并解析布尔选项
 */
export function parseBooleanOption(args: string[], option: string): boolean {
  return args.includes(option);
}

/**
 * 通用CLI参数解析器
 * 返回 { command?, options } 对象
 */
export interface CliArgResult {
  command?: string;
  subcommand?: string;
  options: Record<string, string | boolean>;
  errors: string[];
}

export function parseCliArgs(args: string[], config: {
  command?: string;
  requiredArgs?: string[];
  optionalArgs?: string[];
  options?: string[];
}): CliArgResult {
  const result: CliArgResult = {
    options: {},
    errors: []
  };

  let i = 0;

  // 如果有命令配置
  if (config.command) {
    if (args[i] === config.command) {
      result.command = args[i++];
    }
  }

  // 如果有子命令配置
  if (config.requiredArgs && config.requiredArgs.length > 0) {
    // 第一个必需的参数
    if (i < args.length && !args[i].startsWith('--')) {
      result.subcommand = args[i++];
    } else if (config.requiredArgs[0]) {
      result.errors.push(`缺少必要参数: ${config.requiredArgs[0]}`);
    }
  }

  // 解析选项
  while (i < args.length) {
    const arg = args[i];

    if (arg.startsWith('--')) {
      const optionName = arg.substring(2);
      const nextArg = args[i + 1];

      // 检查是否是布尔选项（后面不是值）
      if (config.options?.includes(optionName) && (i + 1 >= args.length || args[i + 1].startsWith('--'))) {
        result.options[optionName] = true;
        i++;
      } else if (nextArg !== undefined && !nextArg.startsWith('--')) {
        result.options[optionName] = nextArg;
        i += 2;
      } else {
        result.options[optionName] = true;
        i++;
      }
    } else {
      i++;
    }
  }

  return result;
}

/**
 * 打印错误并显示帮助
 */
export function printErrorAndHelp(message: string, helpText: string): void {
  console.error(chalk.red(`错误: ${message}`));
  console.log(chalk.dim(helpText));
}

/**
 * 验证JSON选项（与--csv互斥）
 */
export function validateOutputFormat(args: string[]): 'json' | 'csv' | 'text' {
  if (args.includes('--json')) {
    return 'json';
  }
  if (args.includes('--csv')) {
    return 'csv';
  }
  return 'text';
}