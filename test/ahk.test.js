"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { TRANSPARENT } = require("../lib/palette");
const { sliceTile, buildMacro } = require("../lib/ahk");
// Фиксированные настройки, чтобы тесты не зависели от config.js.
const config = {
  coordMode: "Window",
  keys: { start: "K", close: "O" },
  sleepTime: 5,
  gameWindow: "",
  palette: { x: 815, y: 665, cellSize: 20 },
  canvas: { x: 877, y: 384, pixelSize: 4, size: 2 },
  fillTool: { x: 805, y: 570 },
  brushTool: { x: 805, y: 445 },
};

test("sliceTile вырезает нужный фрагмент", () => {
  // Изображение 4x2: 0 1 2 3 / 4 5 6 7
  const indices = Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual([...sliceTile(indices, 4, 2, 0, 2)], [2, 3, 6, 7]);
});

test("самый частый цвет заливается, остальные ставятся точками", () => {
  const macro = buildMacro(Int8Array.from([1, 1, 1, 5]), config);

  // Заливка чёрным (индекс 1).
  assert.match(macro, /Click "835 665 Down"\n\s*Click "805 570 Up"/);
  assert.match(macro, /Click 805, 570\n\s*Click 877, 384\n\s*Click 805, 445/);

  // Точка зелёного (индекс 5) в правом нижнем углу.
  assert.match(macro, /Click 915, 665\n\s*Sleep 5\n\s*Click 881, 388\n/);

  // Чёрные точки по отдельности не кликаются.
  assert.doesNotMatch(macro, /Click 881, 384/);
});

test("прозрачный цвет выбирается слева от палитры", () => {
  const macro = buildMacro(
    Int8Array.from([TRANSPARENT, TRANSPARENT, TRANSPARENT, 0]),
    config,
  );
  assert.match(macro, /Click "795 665 Down"/);
});

test("заголовок и горячие клавиши", () => {
  const macro = buildMacro(Int8Array.from([0, 0, 0, 0]), config);
  assert.match(macro, /^#Requires AutoHotkey v2\.0\n/);
  assert.match(macro, /\nCoordMode "Mouse", "Window"\n/);
  assert.match(macro, /\nSendMode "Event"\n/);
  assert.match(macro, /\nO::ExitApp\n/);
  assert.doesNotMatch(macro, /::Pause/);
  // Одна клавиша: первое нажатие — старт, повторные — пауза/продолжение.
  assert.match(
    macro,
    /#MaxThreadsPerHotkey 2\nK:: \{\n {4}static started := false\n {4}if started \{\n {8}Pause -1\n {8}return\n {4}\}\n {4}started := true\n/,
  );
  assert.match(macro, /\n {4}started := false\n\}\n#MaxThreadsPerHotkey 1\n$/);
  assert.doesNotMatch(macro, /#HotIf/);
});

test("горячая клавиша запуска привязывается к окну игры", () => {
  const macro = buildMacro(Int8Array.from([0, 0, 0, 0]), {
    ...config,
    gameWindow: 'ahk_exe "game".exe',
  });
  assert.match(macro, /#HotIf WinActive\("ahk_exe `"game`".exe"\)\nK:: \{/);
  assert.match(macro, /\}\n#HotIf\n#MaxThreadsPerHotkey 1\n$/);
});
