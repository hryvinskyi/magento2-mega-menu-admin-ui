/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The header chooses the store view. A title may have an override even when the view shares the default language.
 * Empty overrides fall back to shared wording, then to the name of the linked category or page.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { fieldIds, FieldRow, Switch, TextInput, usePage } from '@hryvinskyi/admin-ui';
import { DEFAULT_STORE_VIEW, isObject, titleOf, withTitle } from '../domain/field-values.ts';
import { editableTitleKey } from '../domain/part-title.ts';
import { useFollowedName } from './linked-naming.ts';
import { ReadField } from './PartFormRead.tsx';
import type { ControlProps } from './PartFormTypes.ts';
import { useTitleView } from './title-view.ts';

export function TitlesControl({ id, field, value, onChange, fallback, placeholder, needed = false }: ControlProps & {
    /** Nothing else gives the part a name, so an empty title is a mistake. */
    readonly needed?: boolean;
}): JSX.Element {
    const { translator } = usePage();
    const view = useTitleView();
    const code = editableTitleKey(view, value);
    const [tooLong, setTooLong] = useState<string | null>(null);
    const shown = tooLong ?? titleOf(value, code);
    const shared = code === DEFAULT_STORE_VIEW ? '' : titleOf(value, DEFAULT_STORE_VIEW);
    const missing = needed && shared === '' && shown.trim() === '';
    const type = (text: string): void => {
        if (field.maxLength !== null && [...text].length > field.maxLength) {
            setTooLong(text);

            return;
        }
        setTooLong(null);
        onChange(withTitle(value, code, text));
    };

    return (
        <div class="mega-menu-editor__titles">
            <TextInput
                id={id}
                value={shown}
                onInput={type}
                width="full"
                placeholder={shared === '' ? placeholder : shared}
                invalid={missing}
                describedBy={missing ? fieldIds(id).error : undefined}
            />
            {missing ? (
                <div id={fieldIds(id).error} role="alert" class="hui-field__error">{translator.t('editor.form.titles.needed')}</div>
            ) : shared !== '' ? (
                <p class="hui-field__help">
                    {translator.t('editor.form.titles.inView', view.name, view.defaultName, shared)}
                </p>
            ) : shown !== '' || fallback === undefined ? null : (
                <p class="hui-field__help">
                    {fallback === ''
                        ? translator.t('editor.form.titles.empty')
                        : translator.t('editor.form.titles.emptyNamed', fallback)}
                </p>
            )}
        </div>
    );
}

const following: ReadonlyMap<string, readonly [string, string]> = new Map([
    ['cat', ['editor.form.follow.cat', 'editor.form.rename.cat']],
    ['cms', ['editor.form.follow.cms', 'editor.form.rename.cms']],
]);

export function LinkedTitle(props: ControlProps): JSX.Element {
    const { t } = usePage().translator;
    const { id, lead, field, value, fallback, onChange } = props;
    const code = isObject(lead) ? lead['k'] : null;
    const words = typeof code === 'string' ? following.get(code) : undefined;
    const follows = words !== undefined && (!isObject(value) || !Object.values(value).some(Boolean));
    const { others, shared } = useFollowedName(lead, fallback);

    return (
        <>
            {words && (
                <div class="mega-menu-form__toggle">
                    <Switch
                        size="small" label={t(words[0])} checked={follows}
                        onChange={(checked) => onChange(checked ? {} : { [DEFAULT_STORE_VIEW]: shared || t('editor.add.row.title.start') })}
                    />
                    <span>
                        <span>{t(words[0])}</span>
                        {follows && (
                            <span class="hui-field__help">
                                {t(words[1])}{others ? ' ' + others + '.' : ''}
                            </span>
                        )}
                    </span>
                </div>
            )}
            <FieldRow controlId={id} label={field.label} labelFor={!follows} helpPlacement="below">
                {follows
                    ? <ReadField id={id} icon="sync" value={fallback || t('editor.form.unset')} />
                    : <TitlesControl {...props} needed={words === undefined} />}
            </FieldRow>
        </>
    );
}
