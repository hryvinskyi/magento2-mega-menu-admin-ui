/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Button, usePage } from '@hryvinskyi/admin-ui';
import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { figures, mode } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { ComparedMenu } from '../shared/ComparedMenu.tsx';
import { selection, type Scope, type Stamp } from './domain/review.ts';
import { Conflict, type Client } from './requests.ts';

interface Props {
    client: Client;
    scope: Scope;
    review: Stamp;
    id: string;
    conflict: () => void;
}

export function Comparison({ client, scope, review, id, conflict }: Props) {
    const { t } = usePage().translator;
    const [pair, display] = useState<Awaited<ReturnType<Client['preview']>> | null>();
    const [attempt, retry] = useState(0);
    useLayoutEffect(() => {
        const request = new AbortController();
        display(undefined);
        client.preview({ ...selection(scope, review), id }, request.signal).then(result => {
            if (!request.signal.aborted) display(result);
        }, error => {
            if (request.signal.aborted) return;
            if (error instanceof Conflict) conflict();
            else display(null);
        });
        return () => request.abort();
    }, [client, scope, review, id, attempt]);
    const panel = pair?.open;
    // A change to one panel is shown with that panel open and nothing else to press; any other is there to try out.
    const tell = useMemo(() => panel ? figures(panel, []) : mode('try'), [panel]);
    const again = () => retry(n => n + 1);
    if (pair === undefined) return <span role="status">{t('suggest.previewBusy')}</span>;
    if (!pair) return <div role="alert">{t('suggest.previewFailed')}
        <Button variant="link" onClick={again}>{t('suggest.retry')}</Button></div>;
    const menu = {
        tell, reload: again,
        words: { busy: t('suggest.previewBusy'), failed: t('suggest.previewFailed'), retry: t('suggest.retry') },
    };
    return <div class="mms-comparison">
        <ComparedMenu label={t('suggest.now')} src={pair.before} {...menu} />
        <ComparedMenu label={t('suggest.proposed')} src={pair.after} {...menu} />
    </div>;
}
