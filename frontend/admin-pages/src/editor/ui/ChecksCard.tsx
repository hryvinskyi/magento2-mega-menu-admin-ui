/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Button, Icon, usePage } from '@hryvinskyi/admin-ui';
import type { CheckSummary } from './check-words.ts';

const icons = { error: 'error', warn: 'warning', ok: 'check_circle' };

export function ChecksCard({ summary, status }: {
    readonly summary: CheckSummary | null;
    readonly status: 'failed' | 'waiting' | 'busy' | 'ready';
}) {
    const { t } = usePage().translator;
    const count = summary ? summary.errors + summary.warnings : 0;
    return (
        <section class="hui-panel mega-menu-checks" data-mm-checks="" aria-label={t('editor.checks.title')}>
            <div class="hui-panel__head">
                <Icon name="fact_check" size={18} class="hui-panel__icon" />
                <h3 class="hui-panel__title">{t('editor.checks.title')}</h3>
                {count > 0 && <span class="mega-menu-checks__count" data-tone={summary?.errors ? 'error' : 'warn'}>{count}</span>}
            </div>
            {summary && (
                <div class="mega-menu-checks__rows">
                    {summary.rows.map(({ id, tone, title, description, action }) => (
                        <div key={id + title} data-mm-check={id} data-tone={tone}>
                            <Icon name={icons[tone]} size={20} filled />
                            <div>
                                <strong>{title}</strong>
                                <span>{description}</span>
                                {action && (
                                    <Button variant="link" onClick={action.run}>
                                        {action.label}<Icon name="arrow_forward" size={14} />
                                    </Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            <div class="mega-menu-checks__foot" role="status">
                {t(summary ? 'editor.checks.foot' : 'editor.checks.' + status)}
            </div>
        </section>
    );
}
