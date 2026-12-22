/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The form of one part groups the fields its kind describes and combines a column’s widths and visibility.
 *
 * Related fields travel together in one edit. The form keeps what is being typed until it is complete.
 * Choosing what opens under an item is one such change, and the model makes the part the new shape
 * needs. A shape that needs a field the item does not hold yet — tabs need the category they come from — is not
 * handed over when it is chosen: the form asks for the field first, writes it once it is whole, and only then makes
 * the change, so the draft never holds an item the engine would refuse.
 */
import type { ComponentChildren, JSX } from 'preact';
import { Button, Notice, usePage } from '@hryvinskyi/admin-ui';
import {
    fieldOf,
    titleFieldOf,
    type Descriptions,
    type FieldDescription,
    type KindDescription,
} from '../domain/kind-descriptions.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import {
    heldShape,
    offeredShapes,
    standingOf,
    visibleFields,
} from '../domain/submenu-choice.ts';
import { linkChoice } from '../domain/link-choice.ts';
import { NO_REFERENCE_KIND } from '../domain/reference-kinds.ts';
import { submenuChoice } from '../domain/submenu-switch.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import { locate, type Part } from '../domain/tree.ts';
import { listedCatalogue, useCatalogueStanding } from './catalogue-standing.ts';
import { TabsSource } from './CategoryPicker.tsx';
import { hasBlockLayout, PartFormBlocks } from './PartFormBlocks.tsx';
import type { GroupPorts } from './use-category-group.ts';
import { useFollowedName, useLinked } from './linked-naming.ts';
import { MoreSettings } from './MoreSettings.tsx';
import { ColumnContents, ItemColumns } from './PartFormPanel.tsx';
import { FieldControl } from './PartFormControls.tsx';
import { sectionsOf, type FormSection } from './PartFormSections.ts';
import { SubmenuField } from './PartFormSubmenu.tsx';

export interface InspectorProps {
    readonly group?: GroupPorts | null | undefined;
    readonly screens?: InspectorScreens | null | undefined;
    readonly onEdit?: ((edit: TreeEdit) => void) | null | undefined;
    readonly onSelect?: ((id: string) => void) | undefined;
    readonly onAddBlock?: (() => void) | undefined;
}

export interface PartFormProps extends InspectorProps {
    readonly part: Part;
    readonly kind: KindDescription;
    readonly descriptions: Descriptions;
    /** The bar the part stands in; without it where the part stands is unknown and every shape of submenu is offered. */
    readonly parts: readonly Part[] | undefined;
    /** Sets one field of a part; null when the admin may not change the menu. */
    readonly onField: ((change: FieldChange) => void) | null;
    /** What stands after the part's own sections, and before the settings that are kept closed. */
    readonly children?: ComponentChildren;
}

interface SectionProps {
    readonly id: string;
    readonly section: FormSection;
    readonly children: ComponentChildren;
}

/** A run of fields under its heading; a section with no heading is only the fields, one under another. */
function Section({ id, section, children }: SectionProps): JSX.Element {
    if (section.heading === '') {
        return <div class="mega-menu-form__section">{children}</div>;
    }

    return (
        <div class="mega-menu-form__section" role="group" aria-labelledby={id}>
            <h4 class="mega-menu-form__heading" id={id}>{section.heading}</h4>
            {children}
        </div>
    );
}

/** The fields the inspector of an item in the bar keeps closed at its end: the width of what the item opens. */
const CLOSED_IN_BAR: ReadonlySet<string> = new Set(['w']);
/** An item under another one is a link first; what it opens and how it stands out are closed settings too. */
const CLOSED_UNDER: ReadonlySet<string> = new Set(['sub', 'src', 'w', 'hl', 'badge']);
const NOTHING_CLOSED: ReadonlySet<string> = new Set();

/** The engine's fields of an item in their order, with the badge after the highlight it stands beside. */
function itemFields(fields: readonly FieldDescription[]): readonly FieldDescription[] {
    const ordered = [...fields];
    const highlight = ordered.findIndex((field) => field.name === 'hl');
    const badge = ordered.findIndex((field) => field.name === 'badge');
    if (badge >= 0 && badge < highlight) {
        const moved = ordered.splice(badge, 1);
        ordered.splice(highlight, 0, ...moved);
    }

    return ordered;
}

/** The field of what an item leads to, which leads nowhere only from the bar: anywhere else that would be no item. */
const offeredLead = (field: FieldDescription, inBar: boolean): FieldDescription =>
    (inBar ? field : { ...field, referenceKinds: field.referenceKinds.filter((code) => code !== NO_REFERENCE_KIND) });

export function PartForm(props: PartFormProps): JSX.Element {
    const { part, kind, descriptions, parts, onField, onEdit, screens } = props;
    const { translator } = usePage();
    const { t } = translator;
    const shape = heldShape(kind, part.values);
    const submenuName = kind.submenuField;
    const submenuField = submenuName === null ? null : fieldOf(kind, submenuName);
    const standing = parts === undefined ? null : standingOf(descriptions, parts, part.id);
    const readOnly = onField === null;
    const linked = useLinked();
    const listing = useCatalogueStanding();
    const catalogue = listedCatalogue(listing);
    // What the part's title shows while it is empty: the name of the thing it stands in for, empty when not known.
    const titled = titleFieldOf(kind);
    const standsInFor = titled?.fallbackField;
    const lead = standsInFor === undefined ? undefined : part.values[standsInFor];
    const fallback = standsInFor === undefined ? undefined : linked(lead)?.name ?? '';
    const { shared } = useFollowedName(lead, fallback);
    const set = (field: string, value: StoredValue): void => onField?.({ partId: part.id, field, value });

    const choose = (code: string): void => {
        if (code !== shape) {
            onEdit?.({ kind: 'submenu', partId: part.id, choice: submenuChoice(descriptions, catalogue, parts ?? [], part, code) });
        }
    };
    const leadTo = (code: string): boolean => {
        const values = linkChoice(descriptions, catalogue, parts ?? [], part, { code, shown: shared, untitled: t('editor.add.row.title.start') });
        if (values === null || !onEdit) {
            return false;
        }
        onEdit({ kind: 'fields', partId: part.id, values });

        return true;
    };
    const item = submenuName !== null;
    const inBar = locate(parts ?? [], part.id)?.parentId === null;
    const column = kind.placeOfChildren === 'column';
    const combined = column && screens && fieldOf(kind, 'bw')?.type === 'widths';
    const fields = visibleFields(descriptions, kind, part.values, shape);
    const inForm = combined ? fields.filter((field) => !['w', 'hide'].includes(field.name)) : fields;
    const arranged = item ? itemFields(inForm).filter((field) => field.name !== 'w' || (shape !== null && shape !== 'none')) : inForm;
    const kept = item ? (inBar || parts === undefined ? CLOSED_IN_BAR : CLOSED_UNDER) : NOTHING_CLOSED;
    const ordered = arranged.filter((field) => !kept.has(field.name));
    const closed = arranged.filter((field) => kept.has(field.name));
    const draw = (field: FieldDescription): JSX.Element => {
        if (item && shape === 'tabs' && field.name === 'src' && catalogue) {
            return <TabsSource key={field.name} {...props} catalogue={catalogue} />;
        }

        return (field.name === submenuName && submenuField !== null ? (
            <div class="mega-menu-form__submenu" key={field.name}>
                <SubmenuField
                    descriptions={descriptions}
                    id={`mega-menu-part-${part.id}-${field.name}`}
                    field={field}
                    offered={offeredShapes(descriptions, submenuField, standing, shape)}
                    shown={shape}
                    readOnly={readOnly}
                    onChoose={choose}
                />
                {shape === 'mega' && <ItemColumns {...props} />}
                {shape === 'drop' && part.children.length === 0 && <>
                    <Notice tone="info" muted>{t('editor.block.dropdown')}</Notice>
                    {!readOnly && props.onAddBlock && <Button icon="add" variant="secondary" onClick={props.onAddBlock}>
                        {t('editor.block.under')}
                    </Button>}
                </>}
            </div>
        ) : (
            <FieldControl
                key={field.name}
                id={`mega-menu-part-${part.id}-${field.name}`}
                screens={screens}
                column={combined && field.type === 'widths' ? { values: part.values, set } : undefined}
                field={field}
                value={part.values[field.name]}
                descriptions={descriptions}
                readOnly={readOnly}
                {...(field !== titled ? {} : standsInFor === undefined
                    ? { placeholder: t('editor.form.none') } : { control: 'linkedTitle', fallback, lead })}
                {...(field.name === standsInFor
                    ? { onLead: leadTo, field: item && parts !== undefined ? offeredLead(field, inBar) : field } : {})}
                {...(item && field.name === 'hl' ? {
                    control: 'highlight', field: { ...field, label: t('editor.form.highlight') },
                    help: t('editor.form.accent'),
                } : {})}
                {...(item && field.name === 'badge' ? { control: 'badge', help: t('editor.form.badge') } : {})}
                {...(field.type === 'rule' && field.group ? { field: { ...field, label: t('editor.rule.shown') } } : {})}
                onChange={(value) => set(field.name, value)}
            />
        ));
    };

    if (catalogue && hasBlockLayout(kind.code)) {
        return <PartFormBlocks {...props} catalogue={catalogue} draw={draw} fields={ordered} />;
    }
    if (kind.code === 'filter') {
        const message = listing.kind === 'loading' ? 'editor.add.catalogue.loading' : 'editor.form.catalogue.failed';
        return (
            <div class="mega-menu-editor__fields">
                <div class="mega-menu-form__section">
                    <h4 class="mega-menu-form__heading">{kind.label}</h4>
                    <p class="mega-menu-editor__nothing" role="status">{t(message)}</p>
                </div>
                {props.children}
            </div>
        );
    }

    return (
        <div class="mega-menu-editor__fields">
            {sectionsOf(ordered).map((section, at) => (
                <Section key={at} id={`mega-menu-part-${part.id}-section-${at}`} section={column ? { ...section, heading: kind.label } : section}>
                    {section.fields.map(draw)}
                    {column && at === 0 && <ColumnContents {...props} />}
                </Section>
            ))}
            {props.children}
            <MoreSettings id={part.id}>{closed.map(draw)}</MoreSettings>
        </div>
    );
}
