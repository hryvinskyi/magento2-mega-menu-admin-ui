/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a control of the part's form is given: the field it edits as the kind describes it, the value the part holds,
 * and the one way to change it.
 *
 * `onChange` is called only with a value that is whole — a control holds what is being typed until then — so whatever
 * reaches it may be written to the part. A control that draws fields inside its own (a record, the fields of a kind of
 * reference) draws each through `Nested`, which is the form's own field control: the map from a type of field to its
 * control stays in one place, and no control imports another.
 */
import type { ComponentType } from 'preact';
import type { Descriptions, FieldDescription } from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';

/** What a field's control is given, besides the means to draw a field inside it. */
export interface NestedProps {
    /** The identifier of the control; the ids of what stands inside it are made from it. */
    readonly id: string;
    readonly field: FieldDescription;
    /** What the part holds in this field; undefined when it holds nothing. */
    readonly value: StoredValue | undefined;
    readonly descriptions: Descriptions;
    /** The admin may look but not change: the control shows the value and offers no way to change it. */
    readonly readOnly: boolean;
    readonly onChange: (value: StoredValue) => void;
    /** Marks the field as required for now, though its own description does not: the shape being chosen needs it. */
    readonly needed?: boolean | undefined;
}

export interface ControlProps extends NestedProps {
    readonly Nested: ComponentType<NestedProps>;
}
