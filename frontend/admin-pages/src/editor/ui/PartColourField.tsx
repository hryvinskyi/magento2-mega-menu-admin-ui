/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One colour of a part's own design: a picker that shows the colour the part has or inherits, a hex box whose
 * placeholder says what empty means, a way back to that, and the reason beside it while what is typed is no colour.
 *
 * What is typed is kept as typed and applied only once it is six hex digits, so a half-typed value never becomes a
 * colour of the part; an empty box takes the colour off the part. The picker always answers a whole colour.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { describedBy, FieldRow, Icon, TextInput, usePage } from '@hryvinskyi/admin-ui';
import { hexColour } from '../domain/hex.ts';

export interface PartColourFieldProps {
    readonly id: string;
    readonly label: string;
    /** The colour the part sets; undefined when it sets none. */
    readonly value: string | undefined;
    /** The colour the part shows while it sets none; null when it is not known. */
    readonly inherited: string | null;
    /** The words for what an empty box means, as a part of "Back to …". */
    readonly placeholder: string;
    /** Changes the colour; null when the admin may not change the menu. */
    readonly onChange: ((colour: string | undefined) => void) | null;
}

/** The colour the picker shows for a part that sets none and inherits none that is known. */
const NO_COLOUR = '#000000';

export function PartColourField({ id, label, value, inherited, placeholder, onChange }: PartColourFieldProps): JSX.Element {
    const { t } = usePage().translator;
    // What is in the box as typed; null while it shows the colour the part holds.
    const [typed, setTyped] = useState<string | null>(null);
    const shown = typed ?? value ?? '';
    const invalid = typed !== null && typed !== '' && hexColour(typed) === null;
    const back = `${label}, ${t('editor.partDesign.backTo', placeholder)}`;
    const controls = useRef<HTMLDivElement>(null);
    const type = (text: string): void => {
        const colour = text === '' ? undefined : hexColour(text);
        if (text === '' || colour !== null) {
            setTyped(null);
            onChange?.(colour ?? undefined);
        } else {
            setTyped(text);
        }
    };

    return (
        <FieldRow
            controlId={id}
            label={label}
            problems={invalid ? [t('editor.partDesign.hexInvalid')] : []}
        >
            <div ref={controls} class="mega-menu-design__colour">
                <input
                    type="color"
                    class="mega-menu-design__picker"
                    aria-label={t('editor.partDesign.pickColour', label)}
                    value={value ?? inherited ?? NO_COLOUR}
                    disabled={onChange === null}
                    onInput={(event): void => {
                        const colour = hexColour(event.currentTarget.value);
                        if (colour !== null) {
                            setTyped(null);
                            onChange?.(colour);
                        }
                    }}
                />
                <TextInput
                    id={id}
                    value={shown}
                    label={label}
                    placeholder={placeholder}
                    mono
                    width="full"
                    invalid={invalid}
                    disabled={onChange === null}
                    describedBy={describedBy(id, { help: false, error: invalid })}
                    onInput={type}
                />
                {value === undefined || onChange === null ? null : (
                    <button
                        type="button"
                        class="mega-menu-design__clear"
                        aria-label={back}
                        title={back}
                        onClick={(): void => {
                            controls.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
                            setTyped(null);
                            onChange(undefined);
                        }}
                    >
                        <Icon name="close" size={18} />
                    </button>
                )}
            </div>
        </FieldRow>
    );
}
