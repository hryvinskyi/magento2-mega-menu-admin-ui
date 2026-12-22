/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The row above the preview that says whose visit it is drawn for: the customer group, the page and the day, and the
 * way back to the start once any of them is another.
 *
 * Every choice is the screen's: this row draws the choice it is handed and says what a person changed. The groups and
 * the pages are the shop's own, as the page's document lists them, so nothing here knows a group or a page by name.
 * The day is a native date field, which hands over a whole day or nothing, so a day half typed asks nothing of the
 * server.
 */
import type { JSX } from 'preact';
import { Button, Icon, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import type { CustomerGroup, PreviewPage } from '../adapters/editor-document.ts';
import { dayLooked } from '../domain/view-as.ts';
import type { ViewAsControls } from './use-view-as.ts';

export interface ViewAsRowProps {
    readonly groups: readonly CustomerGroup[];
    readonly pages: readonly PreviewPage[];
    readonly viewAs: Pick<ViewAsControls, 'view' | 'today' | 'differs' | 'actions'>;
}

export function ViewAsRow(props: ViewAsRowProps): JSX.Element {
    const { groups, pages, viewAs } = props;
    const { t } = usePage().translator;
    const { view, today, differs, actions } = viewAs;

    return (
        <div class="mega-menu-view-as" role="group" aria-label={t('editor.viewAs.label')}>
            <span class="mega-menu-view-as__label">
                <Icon name="visibility" size={18} />
                {t('editor.viewAs.label')}
            </span>
            <SelectInput
                width="auto"
                label={t('editor.viewAs.group')}
                value={String(view.groupId)}
                options={groups.map((group) => ({ value: String(group.id), label: group.code }))}
                onChange={(value) => actions.chooseGroup(Number(value))}
            />
            <SelectInput
                width="auto"
                label={t('editor.viewAs.page')}
                value={view.page}
                options={pages.map((page) => ({ value: page.value, label: page.label }))}
                onChange={actions.choosePage}
            />
            <input
                type="date"
                class="hui-input hui-input--auto mega-menu-view-as__day"
                aria-label={t('editor.viewAs.day')}
                value={dayLooked(view, today)}
                onInput={(event) => actions.chooseDay(event.currentTarget.value)}
            />
            {differs ? <Button variant="link" onClick={actions.reset}>{t('editor.viewAs.reset')}</Button> : null}
        </div>
    );
}
