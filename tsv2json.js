// tsv2json.js
// 使い方: node tsv2json.js input.tsv output.json
// オプションを変えたい時はコード内の settings を編集してください。

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('Usage: node tsv2json.js input.tsv output.json');
  process.exit(1);
}
const [inputPath, outputPath] = args.map(p => path.resolve(p));

const settings = {
  delimiter: '\t',
  quoteChar: '"',
  newlineReplacement: ' ', // 引用内の改行を何に置き換えるか: ' ' / '\\n' / '<br>' など
  useHeader: true,         // 1行目をヘッダーに使う
  convertNumeric: true,    // 数字だけのセルを number に変換する
};

function parseTSV(text, opts = {}) {
  const { delimiter, quoteChar, newlineReplacement, useHeader, convertNumeric } = { ...settings, ...opts };

  // 正規化：CRLF -> LF
  text = text.replace(/\r\n/g, '\n');

  const rows = [];
  let i = 0;
  const N = text.length;

  let cur = '';
  let inQuotes = false;
  let row = [];
  while (i < N) {
    const ch = text[i];

    if (ch === quoteChar) {
      // quote handling: if starting quote (and cur is empty) -> enter quotes
      // if already in quotes:
      //   - if next char is quoteChar => escaped quote -> append one quote and skip next
      //   - else -> exit quotes
      if (inQuotes) {
        if (i + 1 < N && text[i + 1] === quoteChar) {
          cur += quoteChar;
          i += 2;
          continue;
        } else {
          inQuotes = false;
          i += 1;
          continue;
        }
      } else {
        // only treat as opening quote if cur is empty (handles: abc"def"  のような不正を避ける)
        if (cur === '') {
          inQuotes = true;
          i += 1;
          continue;
        } else {
          // 見慣れないパターンでも、単純に追加
          cur += ch;
          i += 1;
          continue;
        }
      }
    }

    if (!inQuotes && ch === delimiter) {
      row.push(convertCell(cur, convertNumeric));
      cur = '';
      i += 1;
      continue;
    }

    if (!inQuotes && ch === '\n') {
      row.push(convertCell(cur, convertNumeric));
      rows.push(row);
      row = [];
      cur = '';
      i += 1;
      continue;
    }

    // inside quoted field, newline replacement
    if (inQuotes && ch === '\n') {
      cur += newlineReplacement;
      i += 1;
      continue;
    }

    // 普通の文字
    cur += ch;
    i += 1;
  }

  // 最終フィールド/行の処理
  if (cur !== '' || inQuotes || row.length > 0) {
    row.push(convertCell(cur, convertNumeric));
    rows.push(row);
  }

  if (useHeader && rows.length > 0) {
    const header = rows.shift().map(h => (typeof h === 'string' ? h.trim() : h));
    const objects = rows.map(r => {
      const obj = {};
      for (let j = 0; j < header.length; j++) {
        const key = header[j] === '' ? `col${j+1}` : header[j];
        obj[key] = j < r.length ? r[j] : '';
      }
      return obj;
    });
    return objects;
  } else {
    return rows;
  }
}

function convertCell(s, convertNumeric) {
  if (typeof s !== 'string') return s;
  const t = s.trim();
  if (convertNumeric && /^[+-]?\d+$/.test(t)) {
    // 先頭ゼロがあるなら数字にしたくないケースもあるが、ここでは純粋な整数だけ number にする
    // 例えば "001" は文字列扱いしたければ settings.convertNumeric を false にするか以下の判定を変えてください
    if (!/^0[0-9]+$/.test(t)) {
      return Number(t);
    }
  }
  return s;
}

try {
  const raw = fs.readFileSync(inputPath, { encoding: 'utf8' });
  const parsed = parseTSV(raw, settings);
  fs.writeFileSync(outputPath, JSON.stringify(parsed, null, 2), 'utf8');
  console.log(`Converted: ${inputPath} -> ${outputPath}`);
  console.log(`Rows: ${Array.isArray(parsed) ? parsed.length : 'unknown'}`);
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
}
