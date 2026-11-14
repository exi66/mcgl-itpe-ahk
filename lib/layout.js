"use strict";

/**
 * С расширенной палитрой окно доски выше на два ряда палитры и остаётся
 * по центру экрана, поэтому все его элементы смещаются на extendedPaletteOffset.
 *
 * @param {object} config настройки из config.js (координаты для одного ряда палитры)
 * @returns {object} настройки с координатами под фактическое расположение окна
 */
function resolveLayout(config) {
  if (!config.hasExtendedColors) return config;

  const { x: dx, y: dy } = config.extendedPaletteOffset;
  const shift = (point) => ({ ...point, x: point.x + dx, y: point.y + dy });

  return {
    ...config,
    palette: shift(config.palette),
    canvas: shift(config.canvas),
    fillTool: shift(config.fillTool),
    brushTool: shift(config.brushTool),
  };
}

module.exports = { resolveLayout };
