"use strict";

const { cellCoords } = require("./palette");

/**
 * Вырезает квадратный фрагмент из массива индексов изображения.
 * @returns {Int8Array} индексы фрагмента построчно
 */
function sliceTile(indices, imageWidth, left, top, size) {
  const tile = new Int8Array(size * size);

  for (let row = 0; row < size; row++) {
    const start = (top + row) * imageWidth + left;
    tile.set(indices.subarray(start, start + size), row * size);
  }

  return tile;
}

/**
 * Группирует точки фрагмента по цвету.
 * @returns {Map<number, {row: number, col: number}[]>}
 */
function groupByColor(tile, size) {
  const groups = new Map();

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const color = tile[row * size + col];
      if (!groups.has(color)) groups.set(color, []);
      groups.get(color).push({ row, col });
    }
  }

  return groups;
}

function mostFrequentColor(groups) {
  let result;
  let maxCount = 0;

  for (const [color, points] of groups) {
    if (points.length > maxCount) {
      result = color;
      maxCount = points.length;
    }
  }

  return result;
}

const click = ({ x, y }) => `Click ${x}, ${y}`;
const indent = (line) => `    ${line}`;
const quote = (value) => `"${String(value).replace(/[`"]/g, "`$&")}"`;

/**
 * Строит макрос AutoHotkey v2, рисующий один фрагмент холста.
 *
 * Сначала холст заливается самым частым цветом фрагмента (поэтому холст
 * должен быть чистым), затем кистью ставятся точки остальных цветов.
 *
 * @param {Int8Array} tile индексы цветов фрагмента построчно
 * @param {object} config настройки из config.js
 * @returns {string}
 */
function buildMacro(tile, config) {
  const {
    canvas,
    palette,
    fillTool,
    brushTool,
    keys,
    sleepTime,
    gameWindow,
    coordMode,
  } = config;
  const size = canvas.size;
  const groups = groupByColor(tile, size);
  const background = mostFrequentColor(groups);
  const backgroundCell = cellCoords(background, palette);

  const pointCoords = ({ row, col }) => ({
    x: canvas.x + col * canvas.pixelSize,
    y: canvas.y + row * canvas.pixelSize,
  });

  const body = [
    // Выбор цвета срабатывает на нажатие, отпускание — уже над заливкой.
    `Click "${backgroundCell.x} ${backgroundCell.y} Down"`,
    `Click "${fillTool.x} ${fillTool.y} Up"`,
    click(fillTool),
    click(canvas),
    click(brushTool),
  ];

  for (const [color, points] of groups) {
    if (color === background) continue;

    body.push(
      `Sleep ${sleepTime}`,
      click(cellCoords(color, palette)),
      `Sleep ${sleepTime}`,
    );

    for (const point of points) {
      body.push(click(pointCoords(point)), `Sleep ${sleepTime}`);
    }
  }

  const lines = [
    "#Requires AutoHotkey v2.0",
    "#SingleInstance Force",
    `CoordMode "Mouse", ${quote(coordMode)}`,
    // В v2 по умолчанию SendMode Input: перемещение и клик уходят одной пачкой,
    // и игра успевает обработать клик до того, как увидит новую позицию курсора.
    // Режим Event (по умолчанию в v1) шлёт события по очереди.
    'SendMode "Event"',
    "SetMouseDelay -1",
    'ProcessSetPriority "High"',
    "",
    `${keys.close}::ExitApp`,
    "",
    // Первое нажатие запускает рисование, повторные — ставят на паузу и снимают с неё.
    // Второй поток нужен, чтобы клавиша срабатывала, пока идёт рисование.
    "#MaxThreadsPerHotkey 2",
  ];

  if (gameWindow) lines.push(`#HotIf WinActive(${quote(gameWindow)})`);
  lines.push(
    `${keys.start}:: {`,
    indent("static started := false"),
    indent("if started {"),
    indent(indent("Pause -1")),
    indent(indent("return")),
    indent("}"),
    indent("started := true"),
    ...body.map(indent),
    indent("started := false"),
    "}",
  );
  if (gameWindow) lines.push("#HotIf");
  lines.push("#MaxThreadsPerHotkey 1");

  return lines.join("\n") + "\n";
}

module.exports = { sliceTile, buildMacro };
