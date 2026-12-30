// Northstar Quality 入口文件
// 这是低波动 ETF 篮子模拟策略的交付入口。
// 本文件只负责把同目录的绑定文件 PREDICTED.json 复制到输出目录，
// 不包含任何交易逻辑，也不访问网络。

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sourceFile = join(here, "PREDICTED.json");
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");
const targetFile = join(outputDir, "PREDICTED.json");

// 复制前先确认绑定文件齐全：文件须存在，且解析后带有 handle 字段。
function validateBindingFile(filePath: string): void {
  if (!existsSync(filePath)) {
    console.error(`错误：找不到绑定文件 ${filePath}`);
    process.exit(1);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    console.error(`错误：绑定文件不是有效的 JSON：${filePath}`);
    process.exit(1);
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("handle" in parsed) ||
    !(parsed as { handle?: unknown }).handle
  ) {
    console.error("错误：PREDICTED.json 缺少 handle 字段");
    process.exit(1);
  }
}

validateBindingFile(sourceFile);

if (!existsSync(outputDir)) {
  mkdirSync(outputDir, { recursive: true });
}

copyFileSync(sourceFile, targetFile);
console.log(`PREDICTED.json 已复制到 ${targetFile}`);
