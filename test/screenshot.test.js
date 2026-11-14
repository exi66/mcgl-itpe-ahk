"use strict";

/**
 * Проверяет координаты из config.js по скриншотам доски из игры
 * (1920x1080, окно развёрнуто, интерфейс «Нормальный»):
 * с одним рядом палитры и с расширенной палитрой.
 *
 * Если вы поменяли координаты под свой экран, этот тест упадёт —
 * замените скриншоты своими и поправьте origin в FIXTURES.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const config = require("../config");
const { TRANSPARENT, createPalette, cellCoords } = require("../lib/palette");
const { resolveLayout } = require("../lib/layout");
const { buildMacro } = require("../lib/ahk");

/** origin — где левый верхний угол фрагмента находится в клиентских координатах окна игры. */
const FIXTURES = [
  {
    name: "один ряд палитры",
    file: "board-1920x1080-standard.png",
    origin: { x: 765, y: 282 },
    hasExtendedColors: false,
  },
  {
    name: "расширенная палитра",
    file: "board-1920x1080-extended.png",
    origin: { x: 762, y: 262 },
    hasExtendedColors: true,
  },
];

/** Цвет фона окна доски и рамка выбранной ячейки палитры. */
const BACKGROUND = ["c6c6c6", "555555"];

/** Игра рисует палитру затемнённой: каждый канал умножается на 0.8. */
const DISPLAY_FACTOR = 0.8;

const hex = (rgb) => rgb.map((c) => c.toString(16).padStart(2, "0")).join("");

function loadScreenshot({ file, origin }) {
  const png = PNG.sync.read(
    fs.readFileSync(path.join(__dirname, "fixtures", file)),
  );

  return function pixel(x, y) {
    const fx = x - origin.x;
    const fy = y - origin.y;
    assert.ok(
      fx >= 0 && fy >= 0 && fx < png.width && fy < png.height,
      `точка ${x}, ${y} вне скриншота`,
    );
    const i = (fy * png.width + fx) * 4;
    return hex([png.data[i], png.data[i + 1], png.data[i + 2]]);
  };
}

/** Границы элемента вокруг точки: идём в стороны до фона окна. */
function elementBounds(pixel, x, y) {
  const walk = (dx, dy) => {
    let px = x;
    let py = y;
    while (!BACKGROUND.includes(pixel(px + dx, py + dy))) {
      px += dx;
      py += dy;
    }
    return dx ? px : py;
  };
  return {
    left: walk(-1, 0),
    right: walk(1, 0),
    top: walk(0, -1),
    bottom: walk(0, 1),
  };
}

function assertCentered(pixel, { x, y }, label) {
  const b = elementBounds(pixel, x, y);
  const cx = (b.left + b.right) / 2;
  const cy = (b.top + b.bottom) / 2;
  assert.ok(
    Math.abs(cx - x) <= 1 && Math.abs(cy - y) <= 1,
    `${label}: клик ${x}, ${y}, а центр элемента ${cx}, ${cy}`,
  );
}

test("скриншоты рассчитаны на клиентские координаты", () => {
  assert.equal(config.coordMode, "Client");
});

for (const fixture of FIXTURES) {
  const pixel = loadScreenshot(fixture);
  const layout = resolveLayout({
    ...config,
    hasExtendedColors: fixture.hasExtendedColors,
  });
  const palette = createPalette(fixture.hasExtendedColors);

  test(`${fixture.name}: клики по палитре попадают в центр ячейки нужного цвета`, () => {
    palette.forEach((rgb, index) => {
      const at = cellCoords(index, layout.palette);
      const actual = pixel(at.x, at.y);
      const expected = hex(rgb.map((c) => Math.round(c * DISPLAY_FACTOR)));
      const close = [0, 2, 4].every(
        (k) =>
          Math.abs(
            parseInt(actual.slice(k, k + 2), 16) -
              parseInt(expected.slice(k, k + 2), 16),
          ) <= 2,
      );

      assert.ok(
        close,
        `цвет ${index} (${hex(rgb)}): под кликом ${actual}, ожидался ${expected}`,
      );
      assertCentered(pixel, at, `цвет ${index}`);
    });
  });

  test(`${fixture.name}: клик по прозрачному цвету попадает в его ячейку`, () => {
    const at = cellCoords(TRANSPARENT, layout.palette);
    assert.ok(["888888", "000000"].includes(pixel(at.x, at.y)));
    assertCentered(pixel, at, "прозрачный");
  });

  test(`${fixture.name}: клики по инструментам попадают в центр кнопок`, () => {
    assertCentered(pixel, layout.fillTool, "заливка");
    assertCentered(pixel, layout.brushTool, "кисть");
  });

  test(`${fixture.name}: каждая точка холста попадает в центр своей клетки`, () => {
    const { x, y, pixelSize, size } = layout.canvas;

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const px = x + col * pixelSize;
        const py = y + row * pixelSize;
        // Клетка белая, сетка серая: в центре клетки белые и сама точка, и её соседи.
        const around = [
          [px, py],
          [px - 1, py],
          [px + 1, py],
          [px, py - 1],
          [px, py + 1],
        ];
        for (const [ax, ay] of around) {
          assert.equal(
            pixel(ax, ay),
            "ffffff",
            `точка ${col}, ${row}: клик ${px}, ${py} задевает сетку или край холста`,
          );
        }
      }
    }
  });

  test(`${fixture.name}: все клики макроса попадают в элементы доски`, () => {
    // Фрагмент со всеми цветами палитры и прозрачным.
    const { size } = layout.canvas;
    const colors = palette.length + 1;
    const tile = Int8Array.from(
      { length: size * size },
      (_, i) => (i % colors) - 1,
    );
    const macro = buildMacro(tile, layout);

    const clicks = [...macro.matchAll(/Click "?(\d+),? (\d+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    // Точки самого частого цвета не кликаются — их закрывает заливка.
    assert.ok(clicks.length > size * size * (1 - 2 / colors));

    for (const [x, y] of clicks) {
      assert.ok(
        !BACKGROUND.includes(pixel(x, y)),
        `клик ${x}, ${y} попадает в пустое место окна`,
      );
    }
  });
}
