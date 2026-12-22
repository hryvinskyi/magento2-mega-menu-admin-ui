/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The field of a part's own design as the form draws it: the control a type of field calls for, with the three fields
 * that are more than their type — an item's title colour, what stands beside the title, and the corners — drawn by
 * the control of their own path. A type or a path is drawn by one entry of a map, so a new one is one entry more.
 *
 * A record the design holds (a heading, links, a panel) is drawn as a group of the fields inside it, each of which
 * shows by the same rules as a field of the design itself.
 */
import type { ComponentType, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { FieldRow, fieldIds, SegmentedControl, usePage, type SegmentOption } from '@hryvinskyi/admin-ui';
import { fieldShows } from '../domain/design-fields.ts';
import { isObject } from '../domain/field-values.ts';
import { inheritedColour } from '../domain/inherited-colours.ts';
import type { FieldDescription, FieldType } from '../domain/kind-descriptions.ts';
import { titleChoiceOf, valueAt, withTitleChoice, type TitleChoice } from '../domain/own-design.ts';
import { BesideTheTitle } from './BesideTheTitle.tsx';
import { ChoiceField, CornersField, idOf, type DesignControlProps } from './PartDesignChoices.tsx';
import { PartColourField } from './PartColourField.tsx';
import { LabelledSwitch } from './LabelledSwitch.tsx';

/** What an empty colour box means, by the path of the colour: "the menu's" where nothing else is said. */
const MEANINGS: Readonly<Record<string, string>> = Object.freeze({
    ch: 'editor.partDesign.asTitle',
    bg: 'editor.partDesign.none',
    bgh: 'editor.partDesign.asItIs',
    'l.ch': 'editor.partDesign.asLink',
});

const DEFAULT_MEANING = 'editor.partDesign.menusLower';

interface DesignRowProps extends DesignControlProps {
    readonly hover?: DesignControlProps;
}

/** The visible field labels name the pair for readers navigating by group. */
function ColourRow({ form, field, path, hover }: DesignRowProps): JSX.Element | null {
    const own = path !== 'c' || titleChoiceOf(form.design, form.highlighted) === 'own';
    const colours = own ? [{ form, field, path }] : [];
    if (hover) {
        colours.push(hover);
    }
    if (!colours.length) {
        return null;
    }
    const labels = colours.map((one) => fieldIds(idOf(form, one.path)).label);

    return (
        <fieldset class="mega-menu-design__colours" aria-labelledby={labels.join(' ')}>
            {colours.map((one) => <ColourField key={one.path} {...one} />)}
        </fieldset>
    );
}

/** A colour of the design. */
function ColourField({ form, field, path }: DesignControlProps): JSX.Element {
    const { t } = usePage().translator;
    const held = valueAt(form.design, path);

    return (
        <PartColourField
            id={idOf(form, path)}
            label={field.label}
            value={typeof held === 'string' ? held : undefined}
            inherited={form.surface === null ? null : inheritedColour(path, form.design, form.surface)}
            placeholder={t(MEANINGS[path] ?? DEFAULT_MEANING)}
            onChange={form.set === null ? null : (colour): void => form.set?.(path, colour)}
        />
    );
}

/** A flag of the design: a rule at the edge of a column or above a block. */
function FlagField({ form, field, path }: DesignControlProps): JSX.Element {
    const { t } = usePage().translator;
    const id = idOf(form, path);

    return (
        <LabelledSwitch
            id={id}
            label={field.label}
            help={form.column && path === 'line' ? t('editor.partDesign.lineBeforeHelp') : undefined}
            checked={valueAt(form.design, path) === true}
            disabled={form.set === null}
            onChange={(checked): void => form.set?.(path, checked ? true : undefined)}
        />
    );
}

/** The phrase of each way an item's title may be coloured. */
const TITLE_WORDS = Object.freeze({
    menu: 'editor.partDesign.menus',
    accent: 'editor.partDesign.accent',
    own: 'editor.partDesign.own',
} satisfies Record<TitleChoice, string>);

const TITLE_CHOICES: readonly TitleChoice[] = ['menu', 'accent', 'own'];

/** The colour a title starts from when no theme family says what the ink is. */
const NO_INK = '#000000';

/** The colour of an item's title. When its own box goes away, focus follows the inherited choice. */
function TitleField(props: DesignRowProps): JSX.Element {
    const { t } = usePage().translator;
    const { form } = props;
    const choice = titleChoiceOf(form.design, form.highlighted);
    const controls = useRef<HTMLDivElement>(null);
    const previous = useRef(choice);
    useLayoutEffect(() => {
        if (previous.current === 'own' && choice !== 'own') {
            controls.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
        }
        previous.current = choice;
    }, [choice]);
    const label = t('editor.partDesign.title');
    const options: readonly SegmentOption[] = TITLE_CHOICES
        .filter((one) => one !== 'accent' || form.canHighlight)
        .map((one) => ({ value: one, label: t(TITLE_WORDS[one]) }));
    const ink = form.surface?.colours.ink ?? NO_INK;
    const choose = (chosen: string): void => {
        const next = TITLE_CHOICES.find((one) => one === chosen);
        if (next === undefined || form.commit === null) {
            return;
        }
        const change = withTitleChoice(form.design, next, ink);
        form.commit(change.design, change.highlighted);
    };

    return (
        <>
            <div ref={controls}>
                <FieldRow controlId={idOf(form, 'title')} label={label} labelFor={false}>
                    <SegmentedControl label={label} value={choice} options={options} disabled={form.commit === null} onChange={choose} />
                </FieldRow>
            </div>
            <ColourRow {...props} />
        </>
    );
}

/** What stands beside an item's title. */
function BesideField({ form, field, path }: DesignControlProps): JSX.Element {
    const record = valueAt(form.design, path);

    return (
        <BesideTheTitle
            id={idOf(form, path)}
            field={field}
            value={record}
            pictures={form.pictures}
            onChange={form.set === null ? null : (value): void => form.set?.(path, value)}
        />
    );
}

/** A type of field this form draws nothing for: a design holds none of them. */
const Absent = (): null => null;

/** A record of the design: the fields inside it, in a group the record names. */
function RecordField({ form, field, path }: DesignControlProps): JSX.Element {
    const held = valueAt(form.design, path);
    const inside = isObject(held) ? held : {};
    const valueOf = (name: string) => inside[name];
    const fields = field.fields.filter((child) => fieldShows(child, { place: form.place, valueOf }));

    return (
        <div role="group" aria-label={field.label} class="mega-menu-design__record">
            <DesignFields form={form} fields={fields} prefix={path} />
        </div>
    );
}

/** The control for each type of field of a design. */
const BY_TYPE: { readonly [T in FieldType]: ComponentType<DesignRowProps> } = {
    colour: ColourRow,
    choice: ChoiceField,
    flag: FlagField,
    record: RecordField,
    // Drawn by the control of the path they stand at, which knows the record they belong to.
    icon: Absent,
    picture: Absent,
    // A design holds none of these.
    shownPicture: Absent,
    text: Absent,
    number: Absent,
    titles: Absent,
    reference: Absent,
    rule: Absent,
    screens: Absent,
    widths: Absent,
    records: Absent,
};

/** Fields whose path says more than their type does. */
const BY_PATH: Readonly<Record<string, ComponentType<DesignRowProps>>> = Object.freeze({
    c: TitleField,
    r: CornersField,
    ic: BesideField,
});

/** One field of the design, drawn by the control of its path or, failing that, of its type. */
function DesignField(props: DesignRowProps): JSX.Element {
    const Control = BY_PATH[props.path] ?? BY_TYPE[props.field.type];

    return <Control {...props} />;
}

export interface DesignFieldsProps {
    readonly form: DesignControlProps['form'];
    readonly fields: readonly FieldDescription[];
    /** The path of the record the fields stand in; empty for the design itself. */
    readonly prefix: string;
}

/** Each colour and its hover value share one row, in the order the kind gives them. */
export function DesignFields({ form, fields, prefix }: DesignFieldsProps): JSX.Element {
    const rows: DesignRowProps[] = [];
    for (const field of fields) {
        const path = prefix === '' ? field.name : `${prefix}.${field.name}`;
        const previous = rows.at(-1);
        if (previous?.field.type === 'colour' && field.type === 'colour' && path === `${previous.path}h`) {
            rows[rows.length - 1] = { ...previous, hover: { form, field, path } };
        } else {
            rows.push({ form, field, path });
        }
    }

    return <>{rows.map((row) => <DesignField key={row.path} {...row} />)}</>;
}
