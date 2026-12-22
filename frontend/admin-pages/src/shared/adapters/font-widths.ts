/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Ruler } from '../domain/fit.ts';
import { canvasMeasure, type DrawnType } from './canvas-measure.ts';

/** Measures texts in the fonts of the themes' bars, each asked for by its family, once the fonts are here or known not to come. */
export async function fontRuler(fonts: readonly DrawnType[], signal: AbortSignal): Promise<Ruler> {
    const { measure, missing } = await canvasMeasure(document, fonts, signal);
    return {
        width: (text, size, weight, font) =>
            measure(fonts.find(one => one.fontFamily === font) ?? { fontFamily: font, fontUrl: null, weight }, text, size, weight),
        missing: new Set([...missing].map(({ fontFamily }) => fontFamily)),
    };
}
