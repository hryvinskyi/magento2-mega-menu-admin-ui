/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane of the chosen part: a head saying what it is and where it stands, and under it the fields its kind
 * describes.
 *
 * The pane takes the menu's place in the column, so its head is what tells a person where they are: the trail of the
 * parts above this one, the part's own name, its kind, and the way back to the menu's items.
 *
 * The fields come from the kind's own description, never from a list written here, so a kind another module brought
 * is edited without a line of this island changing; a kind that describes itself as nothing has no form, and the
 * part keeps every field it arrived with. Setting a field is the one thing this pane does to the menu, and it is
 * nothing at all for an admin who may only look.
 */
import type { ComponentChildren, JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import type { Part } from '../domain/tree.ts';
import { PartForm, type InspectorProps } from './PartForm.tsx';
import { AddressNoteContext } from './PartFormScalars.tsx';
import type { AddressNote } from './check-words.ts';
import { PartPaneHead } from './PartPaneHead.tsx';
import { CheckedParts, type PartMarking } from './tree-marks.ts';

export interface FormRegionProps extends InspectorProps {
    readonly addressNote?: (url: string) => AddressNote | undefined;
    /** What the checks say of a part, for the links that have a row only among these settings. */
    readonly checked?: PartMarking | undefined;
    /** The chosen part, whose settings the column shows in place of the menu. */
    readonly part: Part;
    /** What every kind of the shop says about itself. */
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says where it stands and what may open under an item there. */
    readonly parts?: readonly Part[] | undefined;
    /** Shows the menu's items again in place of these settings. */
    readonly onBack: () => void;
    /** Sets one field of a part; null when the admin may not change the menu. */
    readonly onField: ((change: FieldChange) => void) | null;
    /** A notice about the chosen part, before its fields. */
    readonly notice?: ComponentChildren;
    /** What stands after the part's own sections: whatever else the chosen part offers. */
    readonly children?: ComponentChildren;
}

export function FormRegion(props: FormRegionProps): JSX.Element {
    const { translator } = usePage();
    const { part, descriptions, parts } = props;
    const kind = partKind(descriptions, part.kind);

    return (
        <section class="hui-card mega-menu-inspector">
            <PartPaneHead
                part={part}
                descriptions={descriptions}
                parts={parts}
                screens={props.screens}
                backLabel={translator.t('editor.tabs.backToItems')}
                onBack={props.onBack}
            />
            <div class="hui-card__body">
                {props.notice}
                {kind === null ? (
                    <>
                        <p class="mega-menu-editor__nothing">{translator.t('editor.form.undescribed')}</p>
                        {props.children}
                    </>
                ) : (
                    <AddressNoteContext.Provider value={props.addressNote}>
                        <CheckedParts.Provider value={props.checked}>
                            <PartForm
                                key={part.id}
                                part={part}
                                kind={kind}
                                descriptions={descriptions}
                                parts={parts}
                                onField={props.onField}
                                screens={props.screens}
                                onEdit={props.onEdit}
                                group={props.group}
                                onSelect={props.onSelect}
                                onAddBlock={props.onAddBlock}
                            >
                                {props.children}
                            </PartForm>
                        </CheckedParts.Provider>
                    </AddressNoteContext.Provider>
                )}
            </div>
        </section>
    );
}
