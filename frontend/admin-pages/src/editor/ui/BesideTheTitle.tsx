/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What stands beside an item's title: nothing, an icon, or a picture from the media gallery, and whether it comes
 * before the title or above it. An icon is one of the menu's own, drawn here, or any other of the shop's sets, chosen
 * in the drawer behind "All icons"; one chosen there is written with its set and stands before the menu's own, named
 * with that set. The three choices write one record, `ic`, whole: a record is never stored without what it shows, so
 * choosing a picture before one is chosen writes nothing and keeps the choice on the screen until a file comes back.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Button, FieldRow, SegmentedControl, usePage, type SegmentOption } from '@hryvinskyi/admin-ui';
import type { PictureChoosing } from '../application/ports.ts';
import { isObject } from '../domain/field-values.ts';
import type { IconChoice } from '../domain/icons.ts';
import type { FieldDescription } from '../domain/kind-descriptions.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';
import { IconChoices } from './IconChoices.tsx';
import { usePictureChoice } from './use-picture-choice.ts';

export interface BesideTheTitleProps {
    readonly id: string;
    /** The record's own description: the kind of thing beside the title, its icon or picture, and where it goes. */
    readonly field: FieldDescription;
    /** The record as the part holds it; undefined when it holds none. */
    readonly value: StoredValue | undefined;
    readonly pictures: PictureChoosing | null;
    /** Writes the whole record, or takes it out of the design with undefined; null when the admin may not change it. */
    readonly onChange: ((record: StoredObject | undefined) => void) | null;
}

type Beside = 'nothing' | 'icon' | 'img';

/** The phrase of each of the choices beside the title. */
const BESIDE_WORDS = Object.freeze({
    nothing: 'editor.partDesign.nothing',
    icon: 'editor.partDesign.anIcon',
    img: 'editor.partDesign.aPicture',
} satisfies Record<Beside, string>);

/** The things the record may show, in the order they are offered after "Nothing". */
const SHOWN: readonly Beside[] = ['icon', 'img'];

const NOTHING: Beside = 'nothing';

/** The phrase of each place the mark may stand in. */
const WHERE_WORDS = Object.freeze({
    before: 'editor.partDesign.beforeTitle',
    above: 'editor.partDesign.aboveIt',
} satisfies Record<'before' | 'above', string>);

const PLACES: readonly ('before' | 'above')[] = ['before', 'above'];

const DEFAULT_PLACE = 'before';

/** The choice a record stands for. */
function besideOf(record: StoredObject | undefined): Beside {
    if (record?.['k'] === 'img') {
        return 'img';
    }

    return record?.['k'] === 'icon' ? 'icon' : 'nothing';
}

/** The record of what it shows, with the place when there is one. */
const recordOf = (shows: StoredObject, place: string | null): StoredObject =>
    (place === null ? shows : { ...shows, pos: place });

/** The record of an icon, which names its set unless it is one of the menu's own. */
const iconRecord = ({ name, set }: IconChoice, place: string | null): StoredObject =>
    recordOf(set === '' ? { k: 'icon', v: name } : { k: 'icon', v: name, set }, place);

const isBeside = (kind: string): kind is Beside => Object.hasOwn(BESIDE_WORDS, kind);

export function BesideTheTitle({ id, field, value, pictures, onChange }: BesideTheTitleProps): JSX.Element {
    const { t } = usePage().translator;
    const record = isObject(value) ? value : undefined;
    // A picture chosen with no file yet: the record cannot be written, so the choice and its place are kept here.
    const [waiting, setWaiting] = useState<{ readonly place: string | null } | null>(null);
    const stored = besideOf(record);
    const beside: Beside = stored === 'nothing' && waiting !== null ? 'img' : stored;
    const held = record?.['pos'];
    const place = typeof held === 'string' ? held : (waiting?.place ?? null);
    const file = record?.['v'];
    const offered = field.fields.find((one) => one.name === 'k')?.choices.map((choice) => choice.value) ?? [];
    const icons = field.fields.find((one) => one.type === 'icon')?.choices ?? [];
    const iconSets = field.fields.find((one) => one.name === 'set')?.choices ?? [];
    const iconSet = record?.['set'];
    const readOnly = onChange === null;
    const picture = usePictureChoice(pictures, (path) => {
        setWaiting(null);
        onChange?.(recordOf({ k: 'img', v: path }, place));
    });
    const options: readonly SegmentOption[] = [NOTHING, ...SHOWN.filter((kind) => offered.includes(kind))]
        .map((kind) => ({ value: kind, label: t(BESIDE_WORDS[kind]) }));
    const label = t('editor.partDesign.beside');

    // Each choice as the record it writes, and the place it keeps on the screen while it can write none.
    const choices: Readonly<Record<Beside, () => { readonly record?: StoredObject; readonly waits: typeof waiting }>> = {
        nothing: () => ({ waits: null }),
        icon: () => ({ record: iconRecord({ name: icons[0]?.value ?? '', set: '' }, place), waits: null }),
        img: () => ({ waits: { place } }),
    };
    const choose = (kind: string): void => {
        if (onChange === null || !isBeside(kind)) {
            return;
        }
        const chosen = choices[kind]();
        setWaiting(chosen.waits);
        onChange(chosen.record);
    };
    const moveTo = (to: string): void => {
        if (record === undefined) {
            setWaiting({ place: to });
        } else {
            onChange?.({ ...record, pos: to });
        }
    };

    return (
        <>
            <FieldRow controlId={id} label={label} labelFor={false}>
                <SegmentedControl label={label} value={beside} options={options} disabled={readOnly} onChange={choose} />
            </FieldRow>
            {beside === 'icon' ? (
                <FieldRow controlId={`${id}-icon`} label={t('editor.partDesign.icon')} labelFor={false}>
                    <IconChoices
                        icons={icons}
                        sets={iconSets}
                        chosen={{ name: typeof file === 'string' ? file : '', set: typeof iconSet === 'string' ? iconSet : '' }}
                        onChoose={onChange === null ? null : (icon): void => onChange(iconRecord(icon, place))}
                    />
                </FieldRow>
            ) : null}
            {beside === 'img' ? (
                <FieldRow helpPlacement="below"
                    controlId={`${id}-picture`}
                    label={t('editor.partDesign.picture')}
                    help={t('editor.partDesign.pictureHelp')}
                    labelFor={false}
                    problems={picture.failed ? [t('editor.partDesign.pictureFailed')] : []}
                >
                    <div class="mega-menu-design__picture">
                        <span class="mega-menu-design__file">
                            {typeof file === 'string' ? file : t('editor.partDesign.noPicture')}
                        </span>
                        {pictures === null ? (
                            <p class="hui-field__help">{t('editor.partDesign.pictureNotHere')}</p>
                        ) : (
                            <Button icon="image" busy={picture.busy} disabled={readOnly} onClick={picture.choose}>
                                {t(typeof file === 'string' ? 'editor.partDesign.changePicture' : 'editor.partDesign.choosePicture')}
                            </Button>
                        )}
                    </div>
                </FieldRow>
            ) : null}
            {beside === 'nothing' ? null : (
                <FieldRow helpPlacement="below"
                    controlId={`${id}-where`}
                    label={t('editor.partDesign.where')}
                    help={t('editor.partDesign.whereHelp')}
                    labelFor={false}
                >
                    <SegmentedControl
                        label={t('editor.partDesign.where')}
                        value={place ?? DEFAULT_PLACE}
                        options={PLACES.map((one) => ({ value: one, label: t(WHERE_WORDS[one]) }))}
                        disabled={readOnly}
                        onChange={moveTo}
                    />
                </FieldRow>
            )}
        </>
    );
}
