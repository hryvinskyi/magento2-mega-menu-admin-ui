/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The page while another menu is on its way, in the shape it will have: the timeline's card, the list with a name and
 * a line under it in every row, and the panel beside them. It draws no text; the region is a busy status with a name.
 */
import type { JSX } from 'preact';
import { Columns, usePage } from '@hryvinskyi/admin-ui';

/** The widths of a row's name and of the line under it, in percent of the card's width. */
const ROWS = [[30, 60], [26, 52], [34, 64], [28, 48]] as const;

const width = (percent: number) => ({ width: String(percent) + '%' });

export function Loading(): JSX.Element {
    const { t } = usePage().translator;
    return <div role="status" aria-busy="true" aria-label={t('versions.loading')}>
        <Columns aside={<div class="hui-panel mm-loading__aside" />}>
            <div class="hui-card">
                <div class="mm-loading__head"><span style={width(26)} /></div>
                <div class="mm-loading__plot" />
            </div>
            <div class="hui-card">
                {ROWS.map(([name, line]) => <div key={name} class="mm-loading__row">
                    <span style={width(name)} /><span style={width(line)} />
                </div>)}
            </div>
        </Columns>
    </div>;
}
