/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sections a part's form is printed in.
 *
 * The fields keep the order their kind gives them, and a section opens each time the group of the next field is not
 * the group of the one before: a group that comes back after another is a section of its own, so no field moves out
 * of its place. A field of no group is in a section with no heading. A form that is one section alone has nothing to
 * tell it from, so it prints no heading either.
 */
import { groupOf, type FieldDescription } from '../domain/kind-descriptions.ts';

/** A run of fields that stand together under one heading; the heading is empty for a section printed without one. */
export interface FormSection {
    readonly heading: string;
    readonly fields: readonly FieldDescription[];
}

export function sectionsOf(fields: readonly FieldDescription[]): readonly FormSection[] {
    const runs: { readonly heading: string; readonly fields: FieldDescription[] }[] = [];
    for (const field of fields) {
        const heading = groupOf(field);
        const open = runs.at(-1);
        if (open !== undefined && open.heading === heading) {
            open.fields.push(field);
        } else {
            runs.push({ heading, fields: [field] });
        }
    }

    return runs.length === 1 ? runs.map((run) => ({ heading: '', fields: run.fields })) : runs;
}
