/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawer "New menu", over the list: the name, with the identifier it gives shown under it (and its fault between); where the menu goes;
 * the store views, each saying what its header shows and what this menu would do there; what the menu starts from,
 * the recommended seed first — a copy names the menu it copies, and asks which one when there are several —; a note;
 * and at the footer's right edge Cancel, then Create ("Create and open" once the page has an editor to open the new
 * menu in).
 *
 * A fault is tied to its field (`aria-invalid`, `aria-describedby`). A failure the form has no field for shows at the
 * top of the drawer, where the person is, and the form stays as filled in. Enter in the name submits. Escape, the
 * scrim and Close leave without creating; the kit's drawer moves the focus in and gives it back.
 */
import type { JSX } from 'preact';
import { Button, Drawer, FieldRow, MessageStrip, Notice, RadioCards, SelectInput, TextInput, usePage, type RadioOption } from '@hryvinskyi/admin-ui';
import { isPublished, type MenusData, type PlaceCode } from '../domain/model.ts';
import { identifierOf } from '../domain/menu-code.ts';
import { COPY_SEED, menusToCopy, storeNote, type NewMenuFaults, type NewMenuForm } from '../domain/new-menu.ts';
import type { CreateDrawer } from '../application/menus-screen.ts';
import { catalogueSeedLine, nameFaultLine, storeNoteLine, storesFaultLine } from './menu-sentences.ts';
import { FieldFault, faultId } from './FieldFault.tsx';

/** The phrase keys of each place's label and description, as the drawer offers them. */
const PLACES = [
    { code: 'header', label: 'menus.create.place.header', text: 'menus.create.place.headerText' },
    { code: 'manual', label: 'menus.create.place.manual', text: 'menus.create.place.manualText' },
] as const satisfies readonly { readonly code: PlaceCode; readonly label: string; readonly text: string }[];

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
    /** A failure of the drawer's own work the form has no field for, worded; null when there is none. */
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
    const { translator } = usePage();
    const { t } = translator;
    const storeId = form.stores[0] ?? data.defaultStoreId;
    const source = data.menus.find((menu) => menu.id === form.copyOf);
    const descriptions = new Map([
        ['catalogue', catalogueSeedLine(data.catalogue.find((entry) => entry.id === storeId), translator)],
        [COPY_SEED, t(source === undefined || isPublished(source) ? 'menus.create.seed.copy' : 'menus.create.seed.draft')],
        ['empty', t('menus.create.seed.empty')],
    ]);
    const options: RadioOption[] = data.seeds.map((seed) => ({
        value: seed.code,
        label: seed.code === COPY_SEED && source !== undefined ? t('menus.create.copy', source.name) : seed.label,
        description: descriptions.get(seed.code),
        badge: seed.recommended ? t('menus.create.recommended') : undefined,
        disabled: seed.code === COPY_SEED && data.menus.length === 0,
    }));
    const empty = options.findIndex((option) => option.value === 'empty');
    options.splice(empty < 0 ? options.length : empty, 0, {
        value: 'ai',
        label: t('menus.create.ai'),
        description: t(data.ai ? 'menus.create.aiText' : 'menus.create.unavailable'),
        disabled: !data.ai,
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
            {form.seed !== COPY_SEED || form.copyOf === null || data.menus.length < 2 ? null : (
                <FieldRow controlId={ids.copyOf} label={t('menus.create.copyOf')}>
                    <SelectInput
                        id={ids.copyOf}
                        value={String(form.copyOf)}
                        options={menusToCopy(data.menus).map((menu) => ({ value: String(menu.id), label: menu.name }))}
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
    const proposal = form.seed === 'ai';
    const createLabel = proposal ? 'menus.create.ask' : data.editor === null ? 'menus.create.submit' : 'menus.create.submitOpen';
    const close = (): void => {
        if (!proposal || !sending) {
            onClose();
        }
    };
    const submit = (event: Event): void => {
        event.preventDefault();
        onSubmit();
    };
    return (
        <Drawer
            title={t('menus.create.title')}
            aside={<span class="mega-menu-menus__drawer-text">{t('menus.create.text')}</span>}
            onClose={close}
            returnFocusId={returnFocusId}
            actions={(
                <span class="mega-menu-menus__drawer-actions">
                    <Button variant="quiet" onClick={close} disabled={proposal && sending}>{t('menus.create.cancel')}</Button>
                    <Button variant="primary" iconEnd="arrow_forward" busy={sending} onClick={onSubmit}>
                        {t(drawer.saved === null ? createLabel : 'menus.create.retry')}
                    </Button>
                </span>
            )}
        >
            {failure === null ? null : <MessageStrip tone="error" onDismiss={onDismissFailure}>{failure}</MessageStrip>}
            {drawer.saved !== null ? (
                <Notice tone="warning">{t('menus.create.saved', drawer.saved.name)}</Notice>
            ) : (
                <form id={ids.form} class="mega-menu-menus__new" onSubmit={submit} noValidate>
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
                    <Notice tone="info" muted>{t(proposal ? 'menus.create.disclosure' : 'menus.create.note')}</Notice>
                </form>
            )}
        </Drawer>
    );
}
