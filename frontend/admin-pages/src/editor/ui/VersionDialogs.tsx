/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Drawer, MessageStrip, usePage } from '@hryvinskyi/admin-ui';
import type { WordedMoment } from '../domain/menu-versions.ts';
import { useVersionWrite } from './use-versions.ts';
import type { CancelPublish } from '../application/ports.ts';
import type { Logger } from '@hryvinskyi/admin-ui';

interface Dialog {
    readonly onClose: () => void;
    readonly busy?: boolean;
    readonly failure?: string | null;
}

export function CreateCampaign(props: Dialog & { create: (name: string) => void }): JSX.Element {
    const { t } = usePage().translator;
    const [value, set] = useState('');
    const field = useRef<HTMLInputElement>(null);
    useEffect(() => field.current?.focus(), []);
    const name = value.trim();
    const length = [...name].length;
    const error = length > 255 ? 'editor.campaign.limit' : props.failure;
    return <Drawer title={t('editor.campaign.title')} onClose={props.onClose} returnFocusId="mega-menu-editor-version"
        actions={<span class="mega-menu-editor__drawer-actions">
            <Button variant="quiet" disabled={props.busy} onClick={props.onClose}>{t('editor.publish.cancel')}</Button>
            <Button variant="primary" busy={props.busy} disabled={!name || length > 255 || props.busy}
                onClick={() => props.create(name)}>{t('editor.campaign.create')}</Button>
        </span>}>
        <div class="mega-menu-editor__publish">
            <span>{t('editor.campaign.start')}</span>
            <div class="hui-field">
                <label class="hui-field__label" for="campaign-name">{t('editor.campaign.name')}</label>
                <input ref={field} id="campaign-name" class="hui-input hui-input--full" disabled={props.busy} value={value}
                    aria-invalid={!!error} aria-describedby={error ? 'campaign-error' : undefined}
                    onInput={event => set(event.currentTarget.value)} />
                {error && <span class="hui-field__error" role="alert" id="campaign-error">{t(error)}</span>}
            </div>
        </div>
    </Drawer>;
}

export function ConfirmVersion(props: Dialog & { action: string; confirm: () => void }): JSX.Element {
    const { t } = usePage().translator;
    return <Drawer title={t(props.action + 'Title')} onClose={props.onClose}
        actions={<span class="mega-menu-editor__drawer-actions">
            <Button variant="quiet" disabled={props.busy} onClick={props.onClose}>{t('editor.publish.cancel')}</Button>
            <Button variant="primary" busy={props.busy} disabled={props.busy} onClick={props.confirm}>
                {t(props.action + 'Confirm')}
            </Button>
        </span>}>
        {t(props.action + 'Text')}
        {props.failure && <div role="alert">{t(props.failure)}</div>}
    </Drawer>;
}

export function PendingPublish(props: {
    time: WordedMoment; cancel: CancelPublish | undefined; stopped: () => void; onDismiss: () => void; logger: Logger;
}): JSX.Element {
    const { t } = usePage().translator;
    const [asking, ask] = useState(false);
    const write = useVersionWrite(props.logger);
    const cancel = props.cancel;
    return <>
        <MessageStrip tone="info" onDismiss={props.onDismiss}
            action={cancel && { label: t('editor.publish.stop'), onClick: () => ask(true) }}>
            {t('editor.publish.pending', props.time.date, props.time.time)}
        </MessageStrip>
        {asking && cancel && <ConfirmVersion action="editor.publish.stop" busy={write.busy} failure={write.failure}
            onClose={() => { if (!write.busy) ask(false); }}
            confirm={() => write.run(cancel, () => { props.stopped(); return null; })} />}
    </>;
}
