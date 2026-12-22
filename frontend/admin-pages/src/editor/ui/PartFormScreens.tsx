/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { fieldIds, Icon, SelectInput, Switch, usePage } from '@hryvinskyi/admin-ui';
import {
    columnWidths, GRID_SIZE, onScreen, panelGrid, PHONE, toggleScreen, usesBaseWidth, withScreen,
} from '../domain/column-widths.ts';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import type { Part } from '../domain/tree.ts';
import type { ControlProps } from './PartFormTypes.ts';

function NoScreens({ id }: { readonly id: string }): JSX.Element {
    const { t } = usePage().translator;

    return <span role="group" aria-labelledby={fieldIds(id).label}>{t('editor.form.noTheme')}</span>;
}

export function ScreenChips({ id, screens, value, onChange }: ControlProps): JSX.Element {
    const { t } = usePage().translator;
    if (!screens) {
        return <NoScreens id={id} />;
    }

    return (
        <div class="mega-menu-form__chips" role="group" aria-labelledby={fieldIds(id).label}>
            {[{ name: PHONE, width: 0 }, ...screens.bars].map(({ name, width }) => {
                const shown = onScreen(value, screens.code, name) !== true;

                return (
                    <button
                        type="button" key={name} aria-pressed={shown}
                        onClick={() => onChange(toggleScreen(value, screens.code, name))}
                    >
                        <Icon name={shown ? 'check' : 'close'} size={16} />
                        {name === PHONE ? t('editor.design.phones') : name}
                        {width === 0 ? null : <span>{width}</span>}
                    </button>
                );
            })}
        </div>
    );
}

export function ScreenWidths({ id, screens, column, value, readOnly, onChange }: ControlProps): JSX.Element {
    const { t } = usePage().translator;
    if (!screens) {
        return <NoScreens id={id} />;
    }
    const hidden = column?.values['hide'];
    const visible = (name: string): boolean => onScreen(hidden, screens.code, name) !== true;
    const visibility = (name: string): JSX.Element | null => column === undefined ? null : (
        <td>
            {readOnly ? t(visible(name) ? 'editor.form.yes' : 'editor.form.no') : (
                <Switch
                    size="small" checked={visible(name)}
                    label={name === PHONE ? t('editor.form.phone') : t('editor.form.shownAt', name)}
                    onChange={() => column.set('hide', toggleScreen(hidden, screens.code, name))}
                />
            )}
        </td>
    );
    const options = Array.from({ length: GRID_SIZE }, (_, index) => ({
        value: String(index + 1), label: t('editor.tree.column.width', index + 1),
    }));
    const rows = columnWidths(column?.values ?? { bw: value ?? {} }, screens);
    const choose = (name: string, selected: string): void => {
        if (column && usesBaseWidth(value, screens, name)) {
            column.set('w', Number(selected));
            return;
        }
        onChange(withScreen(value, screens.code, name, selected === '' ? undefined : Number(selected)));
    };

    return (
        <table class="mega-menu-form__screens" aria-labelledby={fieldIds(id).label}>
            <thead>
                <tr>
                    <th>{t('editor.form.screen')}</th>
                    <th>{t('editor.form.width')}</th>
                    {column === undefined ? null : <th>{t('editor.rule.shown')}</th>}
                </tr>
            </thead>
            <tbody>
                <tr aria-current={screens.current === PHONE}>
                    <th scope="row">{t('editor.design.phones')} <span>{t('editor.form.drawer')}</span></th>
                    <td>{t('editor.form.full')}</td>
                    {visibility(PHONE)}
                </tr>
                {rows.map(({ name, pixels, width, inherits, previous }, index) => {
                    const before = rows[index - 1];

                    return (
                        <tr key={name} aria-current={screens.current === name}>
                            <th scope="row">{name} <span>{t('editor.form.from', pixels)}</span></th>
                            <td>
                                {readOnly ? t('editor.tree.column.width', width) : (
                                    <SelectInput
                                        width="full" label={t('editor.form.widthAt', name)}
                                        disabled={!visible(name)} value={inherits ? '' : String(width)}
                                        options={before === undefined ? options : [
                                            { value: '', label: t('editor.form.inherit', before.name, previous) }, ...options,
                                        ]}
                                        onChange={(selected) => choose(name, selected)}
                                    />
                                )}
                            </td>
                            {visibility(name)}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

interface PanelGridProps {
    readonly columns: readonly Part[];
    readonly screens: InspectorScreens;
    readonly selected?: string;
}

export function PanelGrid({ columns, screens, selected }: PanelGridProps): JSX.Element {
    const { t, tn } = usePage().translator;
    const { bar, shown, used, hidden } = panelGrid(columns, screens);
    const usage = used === GRID_SIZE ? t('editor.form.used', used)
        : used > GRID_SIZE ? t('editor.form.overflow', used) : t('editor.form.left', used, GRID_SIZE - used);

    return (
        <div class="hui-field">
            <span class="hui-field__label">{t(selected ? 'editor.form.panel' : 'editor.form.columns', bar)}</span>
            <div class="mega-menu-form__grid" aria-hidden="true">
                {shown.map(({ id, width }) => (
                    <span key={id} data-selected={id === selected} style={{ gridColumn: 'span ' + width }}>{width}</span>
                ))}
            </div>
            <span class="hui-field__help">
                {usage}{selected && hidden ? ' ' + tn('editor.form.hidden', hidden) : ''}
            </span>
        </div>
    );
}
