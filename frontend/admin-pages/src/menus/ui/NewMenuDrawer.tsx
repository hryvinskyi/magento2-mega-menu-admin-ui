/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawer "New menu", over the list: the name, with the identifier it gives shown under it (and its fault between); where the menu goes;
 * the store views, each saying what its header shows and what this menu would do there; what the menu starts from,
 * the recommended seed first, and which menu a copy copies; a note; and at the footer's right edge Cancel, then Create
 * ("Create and open" once the page has an editor to open the new menu in).
 *
 * A fault is tied to its field (`aria-invalid`, `aria-describedby`). A failure the form has no field for shows at the
 * top of the drawer, where the person is, and the form stays as filled in. Enter in the name submits. Escape, the
 * scrim and Close leave without creating; the kit's drawer moves the focus in and gives it back.
 */
import type { JSX } from 'preact';
import { Button, Drawer, FieldRow, MessageStrip, Notice, RadioCards, SelectInput, TextInput, usePage, type RadioOption } from '@hryvinskyi/admin-ui';
import type { MenusData, PlaceCode } from '../domain/model.ts';
import { identifierOf } from '../domain/menu-code.ts';
import { COPY_SEED, storeNote, type NewMenuFaults, type NewMenuForm } from '../domain/new-menu.ts';
import type { CreateDrawer } from '../application/menus-screen.ts';
import { nameFaultLine, storeNoteLine, storesFaultLine } from './menu-sentences.ts';
import { FieldFault, faultId } from './FieldFault.tsx';

/** The phrase keys of each place's label and description, as the drawer offers them. */
const PLACES = [
    { code: 'header', label: 'menus.create.place.header', text: 'menus.create.place.headerText' },
    { code: 'manual', label: 'menus.create.place.manual', text: 'menus.create.place.manualText' },
] as const satisfies readonly { readonly code: PlaceCode; readonly label: string; readonly text: string }[];

/** The descriptions of the seeds the page knows; a seed another module adds is offered with its label alone. */
const SEED_TEXTS: ReadonlyMap<string, string> = new Map([
    ['catalogue', 'menus.create.seed.catalogue'],
    [COPY_SEED, 'menus.create.seed.copy'],
    ['empty', 'menus.create.seed.empty'],
]);

const ids = {
    form: 'mega-menu-menus-new-form',
    name: 'mega-menu-menus-new-name',
    stores: 'mega-menu-menus-new-stores',
    copyOf: 'mega-menu-menus-new-copy',
} as const;

export interface NewMenuDrawerProps {
    readonly drawer: CreateDrawer;
    readonly data: MenusData;
    readonly faults: NewMenuFaults;
    readonly sending: boolean;
    /** A failure the form has no field for, worded; null when there is none. */
    readonly failure: string | null;
    /** The element focus returns to when the drawer closes. */
    readonly returnFocusId: string;
    readonly onChange: (form: NewMenuForm) => void;
    readonly onSubmit: () => void;
    readonly onClose: () => void;
    readonly onDismissFailure: () => void;
}

function StoreViews({ data, form, faults, onChange }: Pick<NewMenuDrawerProps, 'data' | 'faults' | 'onChange'> & { readonly form: NewMenuForm }): JSX.Element {
    const { translator } = usePage();
    const toggle = (id: number): void => onChange({
        ...form,
        stores: form.stores.includes(id) ? form.stores.filter((store) => store !== id) : [...form.stores, id],
    });
    return (
        <div class="hui-field">
            <span id={`${ids.stores}-label`} class="hui-field__label">{translator.t('menus.create.stores')}</span>
            <ul class="mega-menu-menus__stores" aria-labelledby={`${ids.stores}-label`}>
                {data.headers.map((header) => {
                    const box = `${ids.stores}-${header.id}`;
                    const note = storeNote(header, form);
                    const said = storeNoteLine(note, translator);
                    const described = [said === '' ? null : `${box}-note`, faults.stores === null ? null : faultId(ids.stores)]
                        .filter((id) => id !== null)
                        .join(' ');
                    return (
                        <li key={header.id} class="mega-menu-menus__store">
                            <input
                                id={box}
                                type="checkbox"
                                class="mega-menu-menus__store-box"
                                checked={form.stores.includes(header.id)}
                                aria-invalid={faults.stores !== null}
                                aria-describedby={described === '' ? undefined : described}
                                onChange={() => toggle(header.id)}
                            />
                            <label for={box} class="mega-menu-menus__store-name">{header.name}</label>
                            {said === '' ? null : (
                                <span id={`${box}-note`} class="mega-menu-menus__store-note" data-tone={note.code}>{said}</span>
                            )}
                        </li>
                    );
                })}
            </ul>
            {faults.stores === null ? null : <FieldFault controlId={ids.stores}>{storesFaultLine(faults.stores, translator)}</FieldFault>}
        </div>
    );
}

function StartFrom({ data, form, onChange }: Pick<NewMenuDrawerProps, 'data' | 'onChange'> & { readonly form: NewMenuForm }): JSX.Element {
    const { t } = usePage().translator;
    const options: readonly RadioOption[] = data.seeds.map((seed) => {
        const text = SEED_TEXTS.get(seed.code);
        return {
            value: seed.code,
            label: seed.label,
            description: text === undefined ? undefined : t(text),
            badge: seed.recommended ? t('menus.create.recommended') : undefined,
            disabled: seed.code === COPY_SEED && data.menus.length === 0,
        };
    });
    return (
        <>
            <div class="hui-field">
                <span class="hui-field__label">{t('menus.create.start')}</span>
                <RadioCards
                    name="mega-menu-menus-new-seed"
                    label={t('menus.create.start')}
                    value={form.seed}
                    options={options}
                    onChange={(seed) => onChange({ ...form, seed })}
                />
            </div>
            {form.seed !== COPY_SEED || form.copyOf === null ? null : (
                <FieldRow controlId={ids.copyOf} label={t('menus.create.copyOf')}>
                    <SelectInput
                        id={ids.copyOf}
                        value={String(form.copyOf)}
                        options={data.menus.map((menu) => ({ value: String(menu.id), label: menu.name }))}
                        onChange={(id) => onChange({ ...form, copyOf: Number(id) })}
                        width="full"
                    />
                </FieldRow>
            )}
        </>
    );
}

export function NewMenuDrawer(props: NewMenuDrawerProps): JSX.Element {
    const { drawer, data, faults, sending, failure, returnFocusId, onChange, onSubmit, onClose, onDismissFailure } = props;
    const { translator } = usePage();
    const { t } = translator;
    const form = drawer.form;
    const submit = (event: Event): void => {
        event.preventDefault();
        onSubmit();
    };
    return (
        <Drawer
            title={t('menus.create.title')}
            aside={<span class="mega-menu-menus__drawer-text">{t('menus.create.text')}</span>}
            onClose={onClose}
            returnFocusId={returnFocusId}
            actions={(
                <span class="mega-menu-menus__drawer-actions">
                    <Button variant="quiet" onClick={onClose}>{t('menus.create.cancel')}</Button>
                    <Button variant="primary" iconEnd="arrow_forward" busy={sending} onClick={onSubmit}>
                        {t(data.editor === null ? 'menus.create.submit' : 'menus.create.submitOpen')}
                    </Button>
                </span>
            )}
        >
            <form id={ids.form} class="mega-menu-menus__new" onSubmit={submit} noValidate>
                {failure === null ? null : (
                    <MessageStrip tone="error" onDismiss={onDismissFailure}>{failure}</MessageStrip>
                )}
                <div class="hui-field">
                    <label class="hui-field__label" for={ids.name}>{t('menus.create.name')}</label>
                    <TextInput
                        id={ids.name}
                        value={form.name}
                        onInput={(name) => onChange({ ...form, name })}
                        invalid={faults.name !== null}
                        describedBy={[faults.name === null ? null : faultId(ids.name), `${ids.name}-help`].filter((id) => id !== null).join(' ')}
                        width="full"
                    />
                    {faults.name === null ? null : <FieldFault controlId={ids.name}>{nameFaultLine(faults.name, translator)}</FieldFault>}
                    <div id={`${ids.name}-help`} class="hui-field__help">{t('menus.create.nameHelp', identifierOf(form.name))}</div>
                </div>
                <div class="hui-field">
                    <span class="hui-field__label">{t('menus.create.where')}</span>
                    <RadioCards
                        name="mega-menu-menus-new-place"
                        label={t('menus.create.where')}
                        value={form.place}
                        options={PLACES.map((place) => ({ value: place.code, label: t(place.label), description: t(place.text) }))}
                        onChange={(place) => {
                            const chosen = PLACES.find((option) => option.code === place);
                            if (chosen !== undefined) {
                                onChange({ ...form, place: chosen.code });
                            }
                        }}
                    />
                </div>
                <StoreViews data={data} form={form} faults={faults} onChange={onChange} />
                <StartFrom data={data} form={form} onChange={onChange} />
                <Notice tone="info" muted>{t('menus.create.note')}</Notice>
            </form>
        </Drawer>
    );
}
