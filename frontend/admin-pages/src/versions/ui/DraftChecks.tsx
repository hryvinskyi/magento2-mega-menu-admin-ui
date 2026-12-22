/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Notice, useKit, usePage } from '@hryvinskyi/admin-ui';
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { FailedChecks, type FailedCheck } from '../../shared/ScheduleDrawer.tsx';
import type { Requests } from '../adapters/requests.ts';

/** What the checks of the stored draft say, run when the drawer that publishes it opens. */
export function DraftChecks({ client }: { client: Requests }): JSX.Element | null {
    const { t, tn } = usePage().translator;
    const { locale } = useKit();
    const [found, set] = useState<readonly FailedCheck[] | 'checking' | 'failed'>('checking');
    useEffect(() => {
        const request = new AbortController();
        const settle = (answer: typeof found) => {
            if (!request.signal.aborted) set(answer);
        };
        client.failedChecks(locale, request.signal).then(settle, () => settle('failed'));
        return () => request.abort();
    }, [client, locale]);
    if (found === 'checking') return <Notice tone="info" muted role="status">{t('versions.checking')}</Notice>;
    if (found === 'failed') return <Notice tone="warning">{t('versions.checksFailed')}</Notice>;
    return found.length ? <FailedChecks says={tn('versions.check', found.length)} checks={found} /> : null;
}
