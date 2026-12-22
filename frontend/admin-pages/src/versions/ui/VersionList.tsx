/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Badge, Button, Card, Icon, usePage } from '@hryvinskyi/admin-ui';
import type { JSX } from 'preact';
import type { ChangeRow } from '../../shared/changes-in-words.ts';
import { campaignsWait } from '../../shared/scheduling.ts';
import { rowsOf, type Action, type Version } from '../domain/timeline.ts';
import { focusId, type Actions, type Confirm, type Filter } from './use-actions.ts';
import { rowText, substitute } from './wording.ts';

interface ListProps {
    actions: Actions;
    editor: (version?: Version) => string | null;
    changes: (version: Version) => ChangeRow[];
}

function Confirmation({ actions, changes, version, action }: Pick<ListProps, 'actions' | 'changes'> & {
    version: Version; action: Confirm;
}) {
    const { t, tn } = usePage().translator;
    const count = actions.draft ? changes(actions.draft).length : 0;
    const replacement = substitute(actions.data, version, t);
    const waits = campaignsWait(actions.data.liveVersion, actions.data.pending);
    const messages: Record<Confirm, () => [string, string]> = {
        endNow: () => [t('versions.endText', replacement), t('versions.endConfirm')],
        unschedule: () => [waits ? t('versions.unscheduleWaiting')
            : t('versions.unscheduleText', version.startsAt?.day ?? '', replacement), t('versions.unschedule')],
        restoreDraft: () => [count ? tn('versions.restoreText', count, version.number ?? '')
            : t('versions.restoreNone', version.number ?? ''), t('versions.restoreConfirm')],
        deleteCampaign: () => [t('versions.deleteText', version.name), t('versions.deleteConfirm')],
        publishCancel: () => [t('editor.publish.stopTitle') + ' ' + t('editor.publish.stopText'), t('editor.publish.stopConfirm')],
    };
    const [text, label] = messages[action]();
    return <div class="hui-notice mm-versions__confirm" data-tone="warning" role="alert">
        <Icon name="warning" size={20} filled class="hui-notice__icon" />
        <span class="hui-notice__text">{text}</span>
        <span class="hui-actions">
            <Button variant="tertiary" disabled={actions.busy} busy={actions.busy}
                onClick={() => void actions.send(action, version)}>{label}</Button>
            <Button variant="link" disabled={actions.busy} onClick={actions.close}>{t('editor.publish.cancel')}</Button>
        </span>
    </div>;
}

function controls({ actions, editor }: ListProps, v: Version, t: (key: string) => string) {
    const link = (href: string | null, label: string) => href === null ? null :
        <a class="hui-button hui-button--tertiary hui-button--anchor" href={href}>{label}</a>;
    const button = (action: Exclude<Action, 'edit' | 'open' | 'runAgain'>, label: string,
        variant: 'quiet' | 'link' | 'tertiary' = 'quiet') =>
        <Button id={focusId(v, action)} variant={variant} disabled={actions.busy || (action === 'publish' && actions.staleDraft)}
            onClick={() => actions.show(action, v)}>{t(label)}</Button>;
    return {
        edit: () => link(editor(actions.draft), t(actions.draft ? 'versions.edit' : 'versions.editOnly')),
        open: () => link(editor(v), t('versions.open')),
        compare: () => button('compare', 'versions.compare'),
        publish: () => button('publish', 'editor.publish.open', 'link'),
        schedule: () => button('schedule', 'editor.publish.schedule', 'link'),
        dates: () => button('dates', 'versions.dates', 'link'),
        unschedule: () => button('unschedule', 'versions.unschedule', 'link'),
        endNow: () => button('endNow', 'versions.endNow', 'tertiary'),
        deleteCampaign: () => button('deleteCampaign', 'versions.delete', 'link'),
        restoreDraft: () => button('restoreDraft', 'versions.restoreDraft'),
        publishCancel: () => button('publishCancel', 'editor.publish.stop', 'link'),
        runAgain: () => <Button variant="quiet" disabled={actions.busy}
            onClick={() => void actions.send('runAgain', v)}>{t('versions.runAgain')}</Button>,
    } satisfies Record<Action, () => JSX.Element | null>;
}

const filters: Filter[] = ['all', 'now', 'draft', 'past'];
export function VersionList(props: ListProps) {
    const { actions, changes } = props;
    const { data, selection, filter } = actions;
    const { translator } = usePage();
    const { t, tn } = translator;
    const rows = rowsOf(data.versions, data.now.at, data.liveVersion, data.may);
    const group = (which: Filter) => rows.filter(row => which === 'all' || row.group === which);
    const shown = group(filter);
    const campaigns = data.versions.some(v => v.kind === 'campaign');
    const subtitle = [tn('versions.count', rows.length), campaigns && t('versions.overlay'),
        data.kept ? t('versions.kept', data.kept) : t('versions.allKept')].filter(Boolean).join(' ');
    return <div class="mm-versions">
        <Card icon="layers" title={t('versions.title')} subtitle={subtitle} flush>
            <div class="hui-actions mm-versions__filters" role="group" aria-label={t('versions.show')}>
                {filters.map(key => <button key={key} type="button" aria-pressed={key === filter} disabled={actions.busy}
                    onClick={() => actions.choose(key)}>{t('versions.' + key + 'Filter')} <span>{group(key).length}</span>
                </button>)}
            </div>
            {shown.map(row => {
                const v = row.version;
                const view = rowText(row, data, changes(v), translator);
                const action = selection?.version.id === v.id ? selection.action : null;
                const confirm = action === 'endNow' || action === 'unschedule' || action === 'restoreDraft'
                    || action === 'publishCancel' || action === 'deleteCampaign' ? action : null;
                const render = controls(props, v, t);
                const icon = { regular: 'menu_open', draft: 'edit_note', campaign: 'campaign' }[v.kind];
                const badge = row.group === 'draft' ? 'warn' : row.state === 'scheduled' || row.state === 'pending' ? 'source' : 'neutral';
                return <article key={v.id} aria-label={view.title} class="mm-versions__row"
                    data-group={row.group} data-confirm={confirm ?? undefined}>
                    <span class="mm-versions__tile" data-live={view.showing ? 'yes' : 'no'}><Icon name={icon} size={20} /></span>
                    <div class="mm-versions__words">
                        <div><strong>{view.title}</strong><Badge variant={view.showing ? 'on' : badge} dot={view.showing}>{view.status}</Badge>
                            {v.kind === 'campaign' && <Badge>{t('versions.campaign')}</Badge>}
                        </div>
                        <span>{view.when}</span>
                        {view.details.map(line => <small key={line}>{line}</small>)}
                    </div>
                    <div class="hui-actions mm-versions__buttons">{row.actions.map(key => render[key]())}</div>
                    {confirm && <Confirmation actions={actions} changes={changes} version={v} action={confirm} />}
                </article>;
            })}
            {!shown.length && <div class="mm-versions__empty">{t('versions.empty')}</div>}
        </Card>
    </div>;
}
