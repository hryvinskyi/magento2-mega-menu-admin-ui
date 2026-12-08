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
 * parts above this one, the part's own name, its kind, and the way back to the menu. The trail reads the parts by
 * the very names the tree's rows carry, so a part is called one thing on this screen.
 *
 * The fields come from the kind's own description, never from a list written here, so a kind another module brought
 * is edited without a line of this island changing; a kind that describes itself as nothing has no form, and the
 * part keeps every field it arrived with. Setting a field is the one thing this pane does to the menu, and it is
 * nothing at all for an admin who may only look.
 */
import type { ComponentChildren, JSX } from 'preact';
import { PaneHead, usePage } from '@hryvinskyi/admin-ui';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import { locate, type Part } from '../domain/tree.ts';
import { PartForm } from './PartForm.tsx';
import { partName } from './tree-layout.ts';

export interface FormRegionProps {
    /** The chosen part, whose settings the column shows in place of the menu. */
    readonly part: Part;
    /** What every kind of the shop says about itself. */
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says where it stands and what may open under an item there. */
    readonly parts?: readonly Part[] | undefined;
    /** Shows the menu again in place of these settings. */
    readonly onBack: () => void;
    /** Sets one field of a part; null when the admin may not change the menu. */
    readonly onField: ((change: FieldChange) => void) | null;
    /** What stands under the form inside the pane: whatever else the chosen part offers. */
    readonly children?: ComponentChildren;
}

/** How the trail reads between one part and the part it stands in. */
const ALONG = ' › ';

/** The parts above this one, named as the tree names them, outermost first; empty for a part of the bar. */
function trailTo(descriptions: Descriptions, parts: readonly Part[], partId: string): readonly string[] {
    const names: string[] = [];
    let above = locate(parts, partId)?.parentId ?? null;
    while (above !== null) {
        const holder = locate(parts, above);
        if (holder === null) {
            break;
        }
        names.unshift(partName(descriptions, holder.part));
        above = holder.parentId;
    }

    return names;
}

export function FormRegion(props: FormRegionProps): JSX.Element {
    const { translator } = usePage();
    const { part, descriptions, parts } = props;
    const kind = partKind(descriptions, part.kind);
    const trail = parts === undefined ? [] : trailTo(descriptions, parts, part.id);

    return (
        <section class="hui-card">
            <div data-pane-head>
                <PaneHead
                    onBack={props.onBack}
                    backLabel={translator.t('editor.pane.back')}
                    {...(trail.length === 0 ? {} : { path: trail.join(ALONG) })}
                    title={partName(descriptions, part)}
                    badge={kind === null ? part.kind : kind.label}
                />
            </div>
            <div class="hui-card__body">
                {kind === null ? (
                    <p class="mega-menu-editor__nothing">{translator.t('editor.form.undescribed')}</p>
                ) : (
                    <PartForm
                        key={part.id}
                        part={part}
                        kind={kind}
                        descriptions={descriptions}
                        parts={parts}
                        onField={props.onField}
                    />
                )}
                {props.children}
            </div>
        </section>
    );
}
