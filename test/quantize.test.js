"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { TRANSPARENT, createPalette } = require("../lib/palette");
const { quantize } = require("../lib/quantize");

const palette = createPalette(true);

function image(pixels) {
  return Buffer.from(pixels.flat());
}

test("цвета палитры остаются без изменений", () => {
  const data = image([
    [255, 255, 255, 255],
    [0, 0, 0, 255],
    [9, 160, 233, 255],
    [186, 174, 143, 255],
  ]);
  const indices = quantize(data, 2, 2, palette);
  assert.deepEqual([...indices], [0, 1, 16, 47]);
});

test("прозрачные и полупрозрачные пиксели", () => {
  const data = image([
    [0, 0, 0, 0],
    [200, 100, 50, 0], // прозрачный с «мусорным» цветом
    [255, 255, 255, 100], // почти прозрачный
    [255, 255, 255, 200], // почти непрозрачный
  ]);
  const indices = quantize(data, 4, 1, palette);
  assert.deepEqual([...indices], [TRANSPARENT, TRANSPARENT, TRANSPARENT, 0]);
  assert.deepEqual([...data.subarray(0, 12)], new Array(12).fill(0));
  assert.deepEqual([...data.subarray(12)], [255, 255, 255, 255]);
});

test("прозрачные пиксели не получают ошибку дизеринга", () => {
  // Серый 120 даёт большую ошибку, но соседний прозрачный пиксель
  // должен остаться прозрачным.
  const data = image([
    [120, 120, 120, 255],
    [0, 0, 0, 0],
  ]);
  const indices = quantize(data, 2, 1, palette);
  assert.equal(indices[1], TRANSPARENT);
});

test("ошибка распространяется и на левый столбец", () => {
  // Пиксель (1, 0) отдаёт 3/16 ошибки пикселю (0, 1).
  const gray = [128, 128, 128, 255];
  const data = image([gray, gray, gray, gray]);
  const withError = quantize(Buffer.from(data), 2, 2, palette);

  const isolated = image([gray]);
  const alone = quantize(isolated, 1, 1, palette);

  // Без ошибки серый 128 всегда переходит в один и тот же цвет;
  // в шахматном дизеринге левый нижний пиксель должен отличаться.
  assert.notEqual(withError[2], alone[0]);
});
