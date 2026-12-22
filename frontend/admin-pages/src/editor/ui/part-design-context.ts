/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What every control of a part's own design form is given about the part it edits: its design as it stands, where it
 * stands, what it inherits, and the one way to change it. A control writes its own key through `set` and never reads
 * or writes another control's.
 */
import type { PictureChoosing } from '../application/ports.ts';
import type { PixelSurface } from '../domain/design-fields.ts';
import type { Surface } from '../domain/inherited-colours.ts';
import type { FieldDescription, Place } from '../domain/kind-descriptions.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';

export interface DesignFormContext {
    /** The prefix the ids of the controls are made from. */
    readonly id: string;
    /** The part's own design as it stands. */
    readonly design: StoredObject;
    /** The place the part stands in; null when it is not known. */
    readonly place: Place | null;
    /** Only the design fields available where the part stands. */
    readonly fields: readonly FieldDescription[];
    /** Whether the part is highlighted. */
    readonly highlighted: boolean;
    /** Whether the part's kind has the highlight, which is what the accent title colour is. */
    readonly canHighlight: boolean;
    /** Whether the part is an item, whose title has a colour of its own and whose size the menu sets. */
    readonly entry: boolean;
    /** Whether the part is a column, whose line sits at its left edge. */
    readonly column: boolean;
    /** What the part inherits its colours from; null when no theme family is known. */
    readonly surface: Surface | null;
    /** What the part inherits its sizes from, in pixels. */
    readonly pixels: PixelSurface;
    readonly pictures: PictureChoosing | null;
    /** Sets the value at a path of the design, or takes it out with undefined; null when the admin may not change it. */
    readonly set: ((path: string, value: StoredValue | undefined) => void) | null;
    /** Sets the whole design, and the highlight beside it when a boolean is given; null when the admin may not. */
    readonly commit: ((design: StoredObject, highlighted: boolean | null) => void) | null;
}
