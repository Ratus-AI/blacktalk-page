#!/usr/bin/env node
// 从原站存档里抽出题库、黑话词表，生成 lib/game/*.js。
// 用法：node scripts/extract-content.mjs [原站存档目录]
import { readFileSync, writeFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import path from "node:path";

const sourceDir =
  process.argv[2] ||
  path.join(process.env.HOME || "", "Downloads", "互联网牛马黑话大挑战_files");

// 四个脚本共享同一个沙箱：question-banks.js 会往 tasks.js 建好的词表上追加
const sandbox = { globalThis: {} };
sandbox.globalThis = sandbox;
const context = createContext(sandbox);
for (const file of ["tasks.js", "question-banks.js", "bosses.js"]) {
  runInContext(readFileSync(path.join(sourceDir, file), "utf8"), context, { filename: file });
}

const banks = sandbox.probationBanks;
const glossary = sandbox.probationContent.glossary;
const bosses = sandbox.probationBosses;
if (!banks || !glossary || !bosses) throw new Error("原站脚本没有导出预期内容");

const banner =
  "// 由 scripts/extract-content.mjs 从原站存档生成，请勿手改。\n" +
  "// 题库 3 档 × 50 题，字段：id / title / message / breakdown / terms / skills / isTrap / choices[]\n";

const out = (file, name, value, comment) => {
  const target = path.join(process.cwd(), "lib", "game", file);
  writeFileSync(
    target,
    `${banner}${comment ? `// ${comment}\n` : ""}export const ${name} = ${JSON.stringify(value, null, 2)};\n`,
    "utf8"
  );
  console.log("wrote", target);
};

const cleanBanks = Object.fromEntries(
  Object.entries(banks).map(([key, steps]) => [
    key,
    steps.map(({ id, title, message, breakdown, terms, skills, isTrap, choices }) => ({
      id,
      title,
      message,
      breakdown,
      terms,
      skills,
      isTrap,
      choices: choices.map(({ label, correct, why, credit }) => ({
        label,
        correct: Boolean(correct),
        // 正确项的复盘与原站「指令拆解」同文，Excel 里写成「正确。+拆解」。
        // 这里补成同一段文本，保证题库与 Excel 逐字段一致（界面答对时仍只显示拆解）。
        why: correct ? breakdown : why,
        credit,
      })),
    })),
  ])
);

const challengeMeta = bosses.map(({ id, title, boss, difficulty, description, trapCount }) => ({
  id,
  title,
  boss,
  difficulty,
  description,
  trapCount,
}));

out("questions.js", "QUESTION_BANK", cleanBanks, "三道难度各自独立的题库。");
out("glossary.js", "GLOSSARY", glossary, "复盘页展示的黑话释义。");
out("challenges.js", "CHALLENGES", challengeMeta, "三档上司设定，trapCount 决定本档抽几道陷阱题。");

const total = Object.values(cleanBanks).reduce((sum, steps) => sum + steps.length, 0);
console.log(`题库 ${total} 题，黑话 ${Object.keys(glossary).length} 条，难度 ${challengeMeta.length} 档`);
