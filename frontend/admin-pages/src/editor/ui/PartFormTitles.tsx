/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The control of a title, which a part keeps once for each store view and once for every store view that has none of
 * its own. It edits one store view's title at a time and names which; a title left empty is a store view left out,
 * and the form says what that falls back to.
 *
 * The part does not say which store views the shop has, so a store view the part holds no title for yet is started
 * by its code. Starting one writes nothing: the part changes when a title is typed in it.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Button, SelectInput, TextInput, usePage, type SelectOption } from '@hryvinskyi/admin-ui';
import { DEFAULT_STORE_VIEW, isStoreViewCode, titleCodes, titleOf, withTitle } from '../domain/field-values.ts';
import type { ControlProps } from './PartFormTypes.ts';

export function TitlesControl({ id, field, value, readOnly, onChange }: ControlProps): JSX.Element {
    const { translator } = usePage();
    const [code, setCode] = useState(DEFAULT_STORE_VIEW);
    const [other, setOther] = useState('');
    const [tooLong, setTooLong] = useState<string | null>(null);
    const held = titleOf(value, code);
    const shown = tooLong ?? held;
    const codes = [DEFAULT_STORE_VIEW, ...titleCodes(value).filter((one) => one !== DEFAULT_STORE_VIEW)];
    if (!codes.includes(code)) {
        codes.push(code);
    }
    const options: SelectOption[] = codes.map((one) => ({
        value: one,
        label: one === DEFAULT_STORE_VIEW ? translator.t('editor.form.titles.allStoreViews') : one,
    }));
    const type = (text: string): void => {
        if (field.maxLength !== null && [...text].length > field.maxLength) {
            setTooLong(text);

            return;
        }
        setTooLong(null);
        onChange(withTitle(value, code, text));
    };
    const start = (): void => {
        setCode(other);
        setOther('');
        setTooLong(null);
    };

    return (
        <div class="mega-menu-editor__titles">
            <SelectInput
                id={`${id}-view`}
                label={translator.t('editor.form.titles.storeView')}
                value={code}
                options={options}
                disabled={readOnly}
                width="full"
                onChange={(chosen) => {
                    setCode(chosen);
                    setTooLong(null);
                }}
            />
            <TextInput id={id} value={shown} onInput={type} disabled={readOnly} width="full" />
            {shown === '' ? <p class="hui-field__help">{translator.t('editor.form.titles.empty')}</p> : null}
            {readOnly ? null : (
                <div class="mega-menu-editor__titles-add">
                    <TextInput
                        id={`${id}-other`}
                        label={translator.t('editor.form.titles.other')}
                        value={other}
                        onInput={setOther}
                        width="short"
                    />
                    <Button disabled={!isStoreViewCode(other) || codes.includes(other)} onClick={start}>
                        {translator.t('editor.form.titles.add')}
                    </Button>
                </div>
            )}
        </div>
    );
}
