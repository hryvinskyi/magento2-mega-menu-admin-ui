/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The region of the screen that holds the selected part: what it is, and the fields its kind describes.
 *
 * The fields come from the kind's own description, never from a list written here, so a kind another module brought
 * is edited without a line of this island changing; a kind that describes itself as nothing has no form, and the
 * part keeps every field it arrived with. Setting a field is the one thing this region does to the menu, and it is
 * nothing at all for an admin who may only look.
 */
import type { ComponentChildren, JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import type { Part } from '../domain/tree.ts';
import { PartForm } from './PartForm.tsx';

export interface FormRegionProps {
    /** The selected part; null when none is selected. */
    readonly part: Part | null;
    /** What every kind of the shop says about itself. */
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says what may open under an item where it stands; without it every shape is offered. */
    readonly parts?: readonly Part[] | undefined;
    /** Sets one field of a part; null when the admin may not change the menu. */
    readonly onField: ((change: FieldChange) => void) | null;
    /** What stands under the form inside the region: whatever else the chosen part offers. */
    readonly children?: ComponentChildren;
}

const HEADING = 'mega-menu-editor-form-title';

export function FormRegion(props: FormRegionProps): JSX.Element {
    const { translator } = usePage();
    const part = props.part;
    const kind = part === null ? null : partKind(props.descriptions, part.kind);

    return (
        <section class="mega-menu-editor__form" aria-labelledby={HEADING}>
            <h2 class="mega-menu-editor__region-title" id={HEADING}>{translator.t('editor.form.title')}</h2>
            {part === null ? <p class="mega-menu-editor__nothing">{translator.t('editor.form.none')}</p> : null}
            {part === null ? null : <p class="mega-menu-editor__kind">{kind === null ? part.kind : kind.label}</p>}
            {part === null || kind !== null ? null : (
                <p class="mega-menu-editor__nothing">{translator.t('editor.form.undescribed')}</p>
            )}
            {part === null || kind === null ? null : (
                <PartForm
                    key={part.id}
                    part={part}
                    kind={kind}
                    descriptions={props.descriptions}
                    parts={props.parts}
                    onField={props.onField}
                />
            )}
            {props.children}
        </section>
    );
}
