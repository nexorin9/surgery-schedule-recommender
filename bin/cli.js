#!/usr/bin/env node
/**
 * CLI 入口点
 * 手术室排程推荐引擎 - 命令行工具
 */

require('ts-node/register');
const path = require('path');

// 设置 CLI 模块根目录
process.chdir(path.join(__dirname, '..'));

// 动态加载并执行主 CLI 模块
const cliPath = path.join(__dirname, '..', 'src', 'cli', 'index.ts');
require(cliPath);
