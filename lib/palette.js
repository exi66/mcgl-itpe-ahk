"use strict";

/** Индекс прозрачного цвета: ячейка слева от первого цвета палитры. */
const TRANSPARENT = -1;

/** Количество цветов в одном ряду палитры. */
const COLUMNS = 16;

/** Цвета в том порядке, в котором они расположены в палитре игры. */
const STANDARD_COLORS = [
  [255, 255, 255],
  [0, 0, 0],
  [85, 85, 85],
  [0, 0, 170],
  [85, 85, 255],
  [0, 170, 0],
  [85, 255, 85],
  [0, 170, 170],
  [85, 255, 255],
  [170, 0, 0],
  [255, 85, 85],
  [170, 0, 170],
  [255, 85, 255],
  [170, 85, 0],
  [255, 255, 85],
  [170, 170, 170],
];

const EXTENDED_COLORS = [
  [9, 160, 233],
  [1, 130, 198],
  [7, 82, 166],
  [0, 55, 176],
  [2, 25, 96],
  [1, 99, 58],
  [0, 128, 71],
  [1, 61, 44],
  [1, 55, 49],
  [149, 3, 24],
  [230, 11, 17],
  [199, 5, 39],
  [134, 16, 41],
  [149, 23, 70],
  [219, 59, 85],
  [213, 11, 121],

  [255, 24, 136],
  [248, 38, 161],
  [215, 142, 156],
  [221, 144, 138],
  [246, 174, 200],
  [241, 233, 131],
  [252, 234, 0],
  [255, 202, 0],
  [212, 173, 46],
  [180, 121, 0],
  [255, 83, 1],
  [224, 59, 3],
  [172, 45, 2],
  [224, 197, 143],
  [188, 191, 146],
  [186, 174, 143],
];

/**
 * @param {boolean} hasExtendedColors
 * @returns {number[][]} список цветов [r, g, b]; индекс цвета определяет его ячейку в палитре
 */
function createPalette(hasExtendedColors) {
  return hasExtendedColors
    ? [...STANDARD_COLORS, ...EXTENDED_COLORS]
    : [...STANDARD_COLORS];
}

/**
 * Экранные координаты ячейки палитры для цвета с данным индексом.
 * @param {number} index индекс цвета или TRANSPARENT
 * @param {{x: number, y: number, cellSize: number}} paletteConfig
 */
function cellCoords(index, { x, y, cellSize }) {
  if (index === TRANSPARENT) {
    return { x: x - cellSize, y };
  }

  return {
    x: x + cellSize * (index % COLUMNS),
    y: y + cellSize * Math.floor(index / COLUMNS),
  };
}

/**
 * Взвешенное расстояние между цветами («redmean»): ближе к восприятию глаза,
 * чем простое евклидово расстояние в RGB.
 */
function colorDistance(r1, g1, b1, r2, g2, b2) {
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;

  return (
    (2 + rMean / 256) * dr * dr +
    4 * dg * dg +
    (2 + (255 - rMean) / 256) * db * db
  );
}

/** @returns {number} индекс ближайшего цвета палитры */
function findClosestColor(palette, r, g, b) {
  let closestIndex = 0;
  let closestDistance = Infinity;

  for (let i = 0; i < palette.length; i++) {
    const [pr, pg, pb] = palette[i];
    const distance = colorDistance(r, g, b, pr, pg, pb);

    if (distance < closestDistance) {
      closestIndex = i;
      closestDistance = distance;
    }
  }

  return closestIndex;
}

module.exports = {
  TRANSPARENT,
  createPalette,
  cellCoords,
  findClosestColor,
};
