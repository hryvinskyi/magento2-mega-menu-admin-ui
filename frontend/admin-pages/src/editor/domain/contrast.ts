/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How readable one colour is on another, as WCAG measures it: the ratio of their relative luminances, each lightened
 * by 0.05, the lighter one over the darker. Text the size of a menu's titles needs 4.5 : 1. The screen mirrors the
 * storefront's own check so a person sees the verdict while choosing; it decides nothing the storefront relies on.
 */

/** The ratio text of a menu's size needs to be read. */
export const READABLE_RATIO = 4.5;

/** One channel of sRGB, from 0 to 255, as the light it gives. */
const linear = (channel: number): number => {
    const share = channel / 255;

    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};

/** The relative luminance of a colour written as a # and six hex digits. */
function luminance(colour: string): number {
    const value = Number.parseInt(colour.slice(1), 16);

    return 0.2126 * linear((value >> 16) & 0xff) + 0.7152 * linear((value >> 8) & 0xff) + 0.0722 * linear(value & 0xff);
}

/** The contrast of two colours, each a # and six hex digits; the same whichever is the text. */
export function contrastRatio(one: string, other: string): number {
    const first = luminance(one);
    const second = luminance(other);

    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** Whether text of a menu's size can be read at this contrast. */
export const readable = (ratio: number): boolean => ratio >= READABLE_RATIO;
