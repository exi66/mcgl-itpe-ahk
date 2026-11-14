"use strict";

const { TRANSPARENT, findClosestColor } = require("./palette");

/** Пиксели с альфой ниже порога считаются прозрачными, остальные — непрозрачными. */
const ALPHA_THRESHOLD = 128;

/** Распределение ошибки Флойда–Стейнберга: [dx, dy, вес]. */
const FLOYD_STEINBERG = [
  [1, 0, 7 / 16],
  [-1, 1, 3 / 16],
  [0, 1, 5 / 16],
  [1, 1, 1 / 16],
];

const clamp = (value) => (value < 0 ? 0 : value > 255 ? 255 : value);

/**
 * Приводит RGBA-изображение к палитре с дизерингом Флойда–Стейнберга.
 * Буфер data изменяется на месте и после вызова содержит превью результата.
 *
 * Прозрачные пиксели не участвуют в дизеринге: они не получают и не отдают ошибку.
 *
 * @param {Buffer|Uint8Array} data RGBA-данные изображения
 * @param {number} width
 * @param {number} height
 * @param {number[][]} palette
 * @returns {Int8Array} индексы цветов палитры построчно (TRANSPARENT для прозрачных пикселей)
 */
function quantize(data, width, height, palette) {
  const indices = new Int8Array(width * height);
  let currentRowError = new Float32Array(width * 3);
  let nextRowError = new Float32Array(width * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const offset = pixel * 4;

      if (data[offset + 3] < ALPHA_THRESHOLD) {
        indices[pixel] = TRANSPARENT;
        data.fill(0, offset, offset + 4);
        continue;
      }

      const r = clamp(data[offset] + currentRowError[x * 3]);
      const g = clamp(data[offset + 1] + currentRowError[x * 3 + 1]);
      const b = clamp(data[offset + 2] + currentRowError[x * 3 + 2]);

      const index = findClosestColor(palette, r, g, b);
      const [pr, pg, pb] = palette[index];

      indices[pixel] = index;
      data[offset] = pr;
      data[offset + 1] = pg;
      data[offset + 2] = pb;
      data[offset + 3] = 255;

      const errR = r - pr;
      const errG = g - pg;
      const errB = b - pb;

      for (const [dx, dy, weight] of FLOYD_STEINBERG) {
        const nx = x + dx;
        if (nx < 0 || nx >= width) continue;

        const row = dy === 0 ? currentRowError : nextRowError;
        row[nx * 3] += errR * weight;
        row[nx * 3 + 1] += errG * weight;
        row[nx * 3 + 2] += errB * weight;
      }
    }

    [currentRowError, nextRowError] = [nextRowError, currentRowError];
    nextRowError.fill(0);
  }

  return indices;
}

module.exports = { quantize };
