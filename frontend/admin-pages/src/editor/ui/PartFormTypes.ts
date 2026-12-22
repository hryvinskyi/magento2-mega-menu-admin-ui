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
import type { InspectorScreens } from '../domain/preview-frame.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';

/** What a field's control is given, besides the means to draw a field inside it. */
export interface NestedProps {
    /** The identifier of the control; the ids of what stands inside it are made from it. */
    readonly id: string;
    readonly control?: 'cards' | 'segments' | 'badge' | 'address' | 'highlight' | 'linkedTitle' | 'destination'
        | 'pictureFile' | 'pictureSize';
    readonly help?: string | undefined;
    readonly screens?: InspectorScreens | null | undefined;
    readonly column?: {
        readonly values: StoredObject;
        readonly set: (field: string, value: StoredValue) => void;
    } | undefined;
    readonly lead?: StoredValue | undefined;
    readonly descriptionsByValue?: Readonly<Record<string, string>>;
    readonly field: FieldDescription;
    /** What the part holds in this field; undefined when it holds nothing. */
    readonly value: StoredValue | undefined;
    readonly descriptions: Descriptions;
    /** The admin may look but not change: the control shows the value and offers no way to change it. */
    readonly readOnly: boolean;
    readonly onChange: (value: StoredValue) => void;
    /** What an empty control says in grey. */
    readonly placeholder?: string | undefined;
    /**
     * Takes over the choice of what sort of thing a reference leads to, for a part whose other fields change with it;
     * false when it did not, and the reference makes the choice by itself.
     */
    readonly onLead?: ((code: string) => boolean) | undefined;
    /**
     * What the part shows while this field is empty: the name of what the part leads to, or empty when that name is
     * not known. Absent for a field nothing stands in for.
     */
    readonly fallback?: string | undefined;
}

export interface ControlProps extends NestedProps {
    readonly Nested: ComponentType<NestedProps>;
}
