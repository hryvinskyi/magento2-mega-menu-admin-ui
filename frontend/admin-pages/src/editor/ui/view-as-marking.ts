/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What marks a row of the tree when the preview left its part out for the visit looked at: the glyph that says so, and
 * the title read quieter, since the part is not in what the preview shows.
 */
import type { PartMarking } from './tree-marks.ts';

/**
 * The marking of the parts a render left out.
 *
 * @param hidden The identifiers of the parts the render left out.
 * @param label What the mark says; translated.
 */
export const hiddenMarking = (hidden: ReadonlySet<string>, label: string): PartMarking => (part) =>
    (hidden.has(part.id) ? [{ icon: 'visibility_off', label, tone: 'warning', mutesName: true }] : []);
