/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Icon, SelectInput } from '@hryvinskyi/admin-ui';
import type { Data } from './document.ts';
import type { Device, Range } from './domain/report.ts';
import { useFormat } from './format.ts';

const RANGES: readonly { readonly value: Range; readonly label: string }[] = [
    { value: 7, label: 'clicks.seven' }, { value: 30, label: 'clicks.month' }, { value: 90, label: 'clicks.quarter' },
];
const SCREENS: readonly { readonly value: Device; readonly label: string; readonly icon?: string }[] = [
    { value: 'all', label: 'clicks.all' }, { value: 'wide', label: 'clicks.wide', icon: 'desktop_windows' },
    { value: 'phone', label: 'clicks.phones', icon: 'mobile' },
];

function Group<T extends string | number>({ label, options, value, disabled, choose }: {
    label: string;
    options: readonly { readonly value: T; readonly label: string; readonly icon?: string }[];
    value: T;
    disabled: boolean;
    choose: (value: T) => void;
}) {
    const { t } = useFormat();
    return <div class="mmc-group" role="group" aria-label={t(label)}>
        {options.map(option => <button key={option.value} type="button" aria-pressed={option.value === value}
            disabled={disabled} onClick={() => choose(option.value)}>
            {option.icon && <Icon name={option.icon} size={16} />}{t(option.label)}</button>)}
    </div>;
}

interface Props {
    readonly data: Data;
    readonly stores: readonly { readonly id: number; readonly name: string }[];
    readonly range: Range;
    readonly device: Device;
    /** There is nothing to filter: neither the days nor the screen answer. */
    readonly blank: boolean;
    readonly loading: boolean;
    /** What the filters chose, in a sentence; empty while there are no figures. */
    readonly scope: string;
    readonly setRange: (range: Range) => void;
    readonly setDevice: (device: Device) => void;
    readonly visit: (menu: number | null, store: number | null) => void;
}

export function Filters({ data, stores, range, device, blank, loading, scope, setRange, setDevice, visit }: Props) {
    const { t } = useFormat();
    const { menu, menus, store } = data;
    return <div class="mmc-filters">
        <Group label="clicks.days" options={RANGES} value={range} disabled={blank || loading} choose={setRange} />
        <Group label="clicks.screen" options={SCREENS} value={device} disabled={blank || loading} choose={setDevice} />
        {menus.length > 1 && <SelectInput width="auto" label={t('clicks.menu')} disabled={loading} value={String(menu ?? '')}
            options={menus.map(({ id, name }) => ({ value: String(id), label: name }))}
            onChange={value => visit(Number(value), store)} />}
        <SelectInput width="auto" label={t('clicks.store')} disabled={loading || (blank && store === null)}
            value={String(store ?? '')} onChange={value => visit(menu, Number(value) || null)}
            options={[{ value: '', label: t('clicks.stores') },
                ...stores.map(({ id, name }) => ({ value: String(id), label: name }))]} />
        {scope && <span>{scope}</span>}
    </div>;
}
