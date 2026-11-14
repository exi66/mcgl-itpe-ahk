"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  TRANSPARENT,
  createPalette,
  cellCoords,
  findClosestColor,
} = require("../lib/palette");

const paletteConfig = { x: 815, y: 665, cellSize: 20 };

test("размер палитры зависит от расширенных цветов", () => {
  assert.equal(createPalette(false).length, 16);
  assert.equal(createPalette(true).length, 48);
});

test("координаты ячеек совпадают с расположением в игре", () => {
  assert.deepEqual(cellCoords(TRANSPARENT, paletteConfig), { x: 795, y: 665 });
  assert.deepEqual(cellCoords(0, paletteConfig), { x: 815, y: 665 }); // белый
  assert.deepEqual(cellCoords(15, paletteConfig), { x: 1115, y: 665 });
  assert.deepEqual(cellCoords(16, paletteConfig), { x: 815, y: 685 });
  assert.deepEqual(cellCoords(47, paletteConfig), { x: 1115, y: 705 });
});

test("цвет из палитры находит сам себя", () => {
  const palette = createPalette(true);
  palette.forEach(([r, g, b], index) => {
    assert.equal(findClosestColor(palette, r, g, b), index);
  });
});

test("цвет вне палитры сводится к ближайшему", () => {
  const palette = createPalette(false);
  assert.equal(findClosestColor(palette, 250, 250, 250), 0); // белый
  assert.equal(findClosestColor(palette, 10, 5, 0), 1); // чёрный
});
