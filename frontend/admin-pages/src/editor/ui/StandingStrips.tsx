/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What stands about making the menu live, above everything the screen says of the person's own work: the dates a
 * campaign was given, a publish of the regular menu that waits for its time, and a request to publish its draft.
 */
import type { JSX } from 'preact';
import { MessageStrip, usePage, type Logger } from '@hryvinskyi/admin-ui';
import { campaignsWait } from '../../shared/scheduling.ts';
import type { CancelPublish } from '../application/ports.ts';
import type { MenuVersion } from '../domain/menu-versions.ts';
import type { Asking } from './use-asking.ts';
import type { Dismissals } from './use-dismissals.ts';
import type { Versions } from './use-versions.ts';
import { PendingPublish } from './VersionDialogs.tsx';

export interface StandingStripsProps {
    readonly opened: MenuVersion;
    readonly session: Versions;
    readonly asking: Asking;
    readonly dismissals: Dismissals;
    /** Cancels the publish that waits; nothing for an admin who may not, or while another is on its way. */
    readonly cancel: CancelPublish | undefined;
    readonly logger: Logger;
}

function Scheduled({ opened, session }: Pick<StandingStripsProps, 'opened' | 'session'>): JSX.Element | null {
    const { t } = usePage().translator;
    const { name, startsAt, endsAt } = opened;
    const says = campaignsWait(session.live, session.pending) ? 'editor.campaign.scheduledWaits' : 'editor.campaign.scheduled';

    return session.scheduled && startsAt && endsAt ? (
        <MessageStrip tone="success" onDismiss={() => session.setScheduled(false)}>
            {t(says, name, startsAt.day, startsAt.time, endsAt.day, endsAt.time)}
        </MessageStrip>
    ) : null;
}

export function StandingStrips(props: StandingStripsProps): JSX.Element {
    const { opened, session, asking, dismissals, cancel, logger } = props;
    const { t } = usePage().translator;
    if (opened.kind === 'campaign') {
        return <Scheduled opened={opened} session={session} />;
    }
    const pending = dismissals.kept(session.pending);
    const { says, takeBack } = asking;

    return (
        <>
            {pending && (
                <PendingPublish
                    time={pending}
                    logger={logger}
                    cancel={cancel}
                    stopped={session.stopPending}
                    onDismiss={() => dismissals.dismiss(pending)}
                />
            )}
            {session.stopped && (
                <MessageStrip tone="success" onDismiss={() => session.setStopped(false)}>{t('editor.publish.stopped')}</MessageStrip>
            )}
            {says && (
                <MessageStrip
                    tone={says.tone}
                    action={takeBack === null ? undefined
                        : { label: t('editor.publish.takeBack'), onClick: takeBack, busy: asking.busy }}
                    onDismiss={asking.dismiss}
                >
                    {t(says.key, ...says.args)}
                </MessageStrip>
            )}
        </>
    );
}
