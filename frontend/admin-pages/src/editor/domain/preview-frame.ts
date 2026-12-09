/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How the storefront render in the preview is fitted to the column that holds it.
 *
 * The theme chooses its layout from the width it is drawn at, and the editor is about the menu a visitor on a desktop
 * sees. The storefront is therefore drawn at a fixed desktop width whatever the column's width is, and the whole
 * frame is scaled down to the column: the person sees the desktop menu, smaller, and never the phone's drawer a
 * narrow frame would draw.
 */

/** The size the storefront is drawn at, in pixels. */
export interface RenderSize {
    readonly width: number;
    readonly height: number;
}

/** What the column makes of the render: how much it is scaled by and the height the scaled render's box takes. */
export interface FrameFit {
    /** Between 0 and 1: the render is never made bigger than it is drawn. */
    readonly scale: number;
    readonly boxHeight: number;
}

/** The size the storefront is drawn at: the width the editor's design draws it at. */
export const DESKTOP_RENDER: RenderSize = Object.freeze({ width: 1280, height: 720 });

/**
 * How a render is scaled to a column, and how tall the box holding it is.
 *
 * The box is never shorter than the scaled render, so its last row of pixels is not cut off; a column that has no
 * width (not measured yet, or not on the screen) scales the render to nothing.
 *
 * @param columnWidth The column's inner width, in pixels.
 * @param render The size the storefront is drawn at.
 */
export function fitFrame(columnWidth: number, render: RenderSize): FrameFit {
    const scale = Number.isFinite(columnWidth) ? Math.min(1, Math.max(0, columnWidth / render.width)) : 0;

    return { scale, boxHeight: Math.ceil(render.height * scale) };
}
