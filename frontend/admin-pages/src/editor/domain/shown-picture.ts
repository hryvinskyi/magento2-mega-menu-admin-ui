/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A picture of the media gallery as a part shows it: the file, and the width and height it is shown at, which the
 * shop serves a version of that size for.
 *
 * A picture chosen for a part keeps the width the part already shows a picture at, or the width of a block of a
 * column when it showed none, and is as tall as its own proportions make it at that width. Both dimensions can then
 * be adjusted independently.
 */
import { isFields, type StoredValue } from './stored-values.ts';

/** A picture as a part holds it: a stored object, so it is written into the part as it is. */
export type ShownPicture = {
    readonly file: string;
    readonly w: number;
    readonly h: number;
};

/** The size of a picture of the media gallery, in pixels. */
export interface PictureSize {
    readonly width: number;
    readonly height: number;
}

/** The width a picture is shown at in a block of a column, until a person says otherwise. */
export const SHOWN_WIDTH = 280;

/** The longest side the shop makes a picture at. */
export const LONGEST_SIDE = 2000;

const isSide = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 1;

/** The picture a value of a field holds; null while its file or either side is missing. */
export function shownPictureOf(value: StoredValue | undefined): ShownPicture | null {
    if (!isFields(value)) {
        return null;
    }
    const { file, w, h } = value;

    return typeof file === 'string' && file !== '' && isSide(w) && isSide(h) ? { file, w, h } : null;
}

/** The file chosen, shown at the width the part held a picture at, as tall as the picture's proportions make it. */
export function shownAt(file: string, held: ShownPicture | null, picture: PictureSize): ShownPicture {
    const w = held?.w ?? SHOWN_WIDTH;

    return { file, w, h: Math.min(LONGEST_SIDE, Math.max(1, Math.round((w * picture.height) / picture.width))) };
}
