"use strict";

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const config = require("./config");
const { createPalette } = require("./lib/palette");
const { quantize } = require("./lib/quantize");
const { sliceTile, buildMacro } = require("./lib/ahk");
const { resolveLayout } = require("./lib/layout");

const OUTPUT_FILE_PATTERN = /^(part_\d+_\d+\.ahk|image\.png)$/;

function fail(message) {
  console.error(`Ошибка: ${message}`);
  process.exit(1);
}

function readPng(inputPath) {
  try {
    return PNG.sync.read(fs.readFileSync(inputPath));
  } catch (error) {
    if (error.code === "ENOENT") fail("не удается найти исходный файл!");
    fail(`не удалось прочитать PNG (${error.message})`);
  }
}

/** Удаляет только файлы, созданные прошлыми запусками, не трогая остальное. */
function prepareOutputDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    return;
  }

  for (const file of fs.readdirSync(dir)) {
    if (OUTPUT_FILE_PATTERN.test(file)) fs.unlinkSync(path.join(dir, file));
  }
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    fail(
      "не указано название исходного файла! Пример: node itpe.js картинка.png",
    );
  }

  const png = readPng(inputPath);
  const { width, height } = png;
  const size = config.canvas.size;

  if (width % size !== 0 || height % size !== 0) {
    fail(
      `размер изображения ${width}x${height}, а обе стороны должны быть кратны ${size}!`,
    );
  }

  const layout = resolveLayout(config);
  const palette = createPalette(config.hasExtendedColors);
  const indices = quantize(png.data, width, height, palette);

  // Сначала собираем все макросы в памяти, чтобы при ошибке не оставить
  // наполовину записанный результат.
  const macros = [];
  for (let left = 0; left < width; left += size) {
    for (let top = 0; top < height; top += size) {
      const tile = sliceTile(indices, width, left, top, size);
      macros.push({
        name: `part_${left / size + 1}_${top / size + 1}.ahk`,
        content: buildMacro(tile, layout),
      });
    }
  }

  const outputDir = config.outputDir;
  prepareOutputDir(outputDir);
  fs.writeFileSync(path.join(outputDir, "image.png"), PNG.sync.write(png));
  for (const { name, content } of macros) {
    fs.writeFileSync(path.join(outputDir, name), content);
  }

  console.log(
    `Готово: превью и ${macros.length} ahk-файл(ов) в каталоге «${outputDir}».`,
  );
}

main();
