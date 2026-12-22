/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The form of a part's own design, drawn from the fields its kind describes for it. Only what the part sets is
 * stored: every control writes its own key of the part's `ds`, an empty one takes its key out, and the last key out
 * takes `ds` off the part. A control that moves two fields at once — the accent title colour is also the part's
 * highlight — hands the model both in one change.
 *
 * The fields are drawn in the sections the kind names, and a field shows only where the part stands and beside what
 * it holds: a panel's design only for a top item that opens a panel, a column's corners as a soft box. An admin who
 * may only look sees every field and can change none.
 */
import type { JSX } from 'preact';
import { Button, Notice, usePage } from '@hryvinskyi/admin-ui';
import type { PictureChoosing } from '../application/ports.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import { fieldShows, siblingOf } from '../domain/design-fields.ts';
import {
    designFieldsOf,
    fieldOf,
    type Descriptions,
    type FieldDescription,
    type KindDescription,
} from '../domain/kind-descriptions.ts';
import type { MenuDesign } from '../domain/menu-design.ts';
import { designOf, hasOwnDesign, valueAt, withValue, HIGHLIGHT_FIELD } from '../domain/own-design.ts';
import { standingOf } from '../domain/submenu-choice.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { ThemeFamily } from '../domain/theme-family.ts';
import type { Part } from '../domain/tree.ts';
import { DesignFields } from './PartDesignFields.tsx';
import type { DesignFormContext } from './part-design-context.ts';
import { ownDesignList } from './own-design-marking.ts';
import { sectionsOf } from './PartFormSections.ts';

export interface PartDesignFormProps {
    readonly part: Part;
    /** What the part's kind says about itself; null for a kind the shop does not describe, which has no design. */
    readonly kind: KindDescription | null;
    readonly descriptions: Descriptions;
    /** The bar the part stands in, which says where it stands. */
    readonly parts: readonly Part[];
    /** The menu's own Design, which the part inherits its accent and its letters from. */
    readonly menu: MenuDesign;
    /** The selected store view's family first, for inherited colours. */
    readonly families: readonly ThemeFamily[];
    /** The media gallery; null for an admin whose role has none. */
    readonly pictures: PictureChoosing | null;
    /** Makes one change to the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

/** The name of the key of a design the controls name by. */
const hasField = (fields: readonly FieldDescription[], name: string): boolean => fields.some((field) => field.name === name);

/** What the controls of a part's design are given about the part. */
function contextOf(props: PartDesignFormProps, kind: KindDescription, design: StoredObject): DesignFormContext {
    const { part, menu, families, onEdit } = props;
    const place = standingOf(props.descriptions, props.parts, part.id)?.place ?? null;
    const valueOf = siblingOf(kind, part.values, design);
    const fields = designFieldsOf(kind).filter((field) => fieldShows(field, { place, valueOf }));
    const highlighted = part.values[HIGHLIGHT_FIELD] === true;
    const colours = families[0]?.colours;
    const commit = onEdit === null
        ? null
        : (next: StoredObject, highlight: boolean | null): void => onEdit({
            kind: 'design',
            change: highlight === null
                ? { partId: part.id, design: next }
                : { partId: part.id, design: next, highlighted: highlight },
        });

    return {
        id: `mega-menu-part-${part.id}`,
        design,
        place,
        fields,
        highlighted,
        canHighlight: fieldOf(kind, HIGHLIGHT_FIELD) !== null,
        entry: hasField(fields, 'c'),
        column: hasField(fields, 'gap'),
        surface: colours === undefined ? null : { colours, accent: menu.hl, top: place === 'top', highlighted },
        pixels: {
            entry: hasField(fields, 'c'),
            place,
            capitals: menu.caps,
            boxed: valueAt(design, 'bg') !== undefined || valueAt(design, 'bgh') !== undefined,
        },
        pictures: props.pictures,
        set: commit === null ? null : (path, value): void => commit(withValue(design, path, value), null),
        commit,
    };
}

export function PartDesignForm(props: PartDesignFormProps): JSX.Element {
    const { t } = usePage().translator;
    const { part, kind, onEdit } = props;
    if (kind === null) {
        return <p class="mega-menu-editor__nothing">{t('editor.form.undescribed')}</p>;
    }
    const design = designOf(part.values);
    const form = contextOf(props, kind, design);
    const fields = form.fields;
    const own = hasOwnDesign(design);
    // A kind whose design is its corners alone takes its colours from what it shows.
    const cornersOnly = fields.length > 0 && fields.every((field) => field.name === 'r');

    return (
        <div class="mega-menu-design">
            {sectionsOf(fields).map((section) => (
                <div key={section.fields[0]?.name} class="mega-menu-form__section">
                    {section.heading === '' ? null : <h4 class="mega-menu-form__heading">{section.heading}</h4>}
                    <DesignFields form={form} fields={section.fields} prefix="" />
                    {form.entry && hasField(section.fields, 'r') ? (
                        <Notice icon="info" tone="info" muted>
                            {t(form.pixels.boxed ? 'editor.partDesign.boxNote' : 'editor.partDesign.cornersNote')}
                        </Notice>
                    ) : null}
                    {cornersOnly ? <Notice icon="info" tone="info" muted>{t('editor.partDesign.bannerNote')}</Notice> : null}
                </div>
            ))}
            <div class="mega-menu-form__section">
                <Notice icon="info" tone="info" muted>
                    {own
                        ? t('editor.partDesign.ownEnd', ownDesignList(t, design))
                        : t('editor.partDesign.nothingOwn')}
                </Notice>
                {own && onEdit !== null ? (
                    <Button
                        icon="format_color_reset"
                        onClick={(): void => onEdit({ kind: 'design', change: { partId: part.id, design: {} } })}
                    >
                        {t('editor.partDesign.remove')}
                    </Button>
                ) : null}
            </div>
        </div>
    );
}
