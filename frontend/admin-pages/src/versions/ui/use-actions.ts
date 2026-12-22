/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import { usePage } from '@hryvinskyi/admin-ui';
import { publishedMessage, servedNames, type Reach } from '../../shared/domain/publication.ts';
import { campaignsAhead, campaignsWait } from '../../shared/scheduling.ts';
import type { Facts } from '../adapters/document.ts';
import type { Requests, Write } from '../adapters/requests.ts';
import type { Action, Group, Version } from '../domain/timeline.ts';
import { substitute } from './wording.ts';

export type Confirm = 'unschedule' | 'endNow' | 'publishCancel' | 'restoreDraft' | 'deleteCampaign';
type Selection = { action: Confirm | 'compare' | 'publish' | 'dates' | 'schedule'; version: Version };
export type Filter = 'all' | Group;
export const focusId = (v: Version, action: Action) => 'mm-version-' + v.id + '-' + action;

export function useActions(initial: Facts, client: Requests, stores: Reach['stores'], refresh: () => void) {
    const { t, list } = usePage().translator;
    const [data, replace] = useState(initial);
    const [filter, select] = useState<Filter>('all');
    const [selection, open] = useState<Selection | null>(null);
    const [toast, announce] = useState('');
    const [failure, fail] = useState('');
    const [staleDraft, setStaleDraft] = useState(false);
    const [busy, sending] = useState(false);
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    const draft = data.versions.find(v => v.kind === 'draft');
    const close = () => {
        if (request.current) return;
        open(null);
        fail('');
    };
    const wentLive = ({ placement, versions, now }: Facts) => {
        const { key, args } = publishedMessage(servedNames(stores, placement.storeIds),
            campaignsAhead(versions, now.at).map(({ name }) => name), list);
        return t(key, ...args);
    };
    const draw = (updated: Facts, said: string) => {
        replace(updated);
        announce(said);
        setStaleDraft(false);
        open(null);
    };
    async function send(action: Write, version: Version, extra: object = {}) {
        if (request.current || (action === 'publish' && staleDraft)) return;
        const bodies: Record<Write, () => object> = {
            publish: () => ({ ...extra, revision: version.revision }), publishCancel: () => ({}),
            runAgain: () => ({ version: version.id }), endNow: () => ({ version: version.id }),
            unschedule: () => ({ version: version.id }), deleteCampaign: () => ({ version: version.id }),
            restoreDraft: () => ({ version: version.id, revision: data.draft.revision }),
            scheduleCampaign: () => ({ version: version.id, revision: version.revision, ...extra }),
        };
        const controller = new AbortController();
        request.current = controller;
        sending(true);
        fail('');
        announce('');
        try {
            const answer = await client.write(action, bodies[action](), controller.signal);
            if (controller.signal.aborted) return;
            if (answer.staleDraft) {
                open(null);
                setStaleDraft(true);
                return;
            }
            if (answer.error) return fail(t(answer.error, data.now.date, data.now.time));
            if (answer.settled) {
                const { pending } = answer.settled;
                const updated = await client.read(controller.signal).catch(() => null);
                if (controller.signal.aborted) return;
                if (!updated) return refresh();
                return draw(updated, action === 'publishCancel' ? t('editor.publish.stopped')
                    : pending ? t('editor.publish.pending', pending.date, pending.time) : wentLive(updated));
            }
            const updated = answer.data;
            if (!updated || updated.menu.id !== data.menu.id) return fail(t('versions.failed'));
            const saved = updated.versions.find(v => v.id === version.id);
            const success: Record<Exclude<Write, 'publish' | 'publishCancel'>, () => string> = {
                restoreDraft: () => t('versions.restored', version.number ?? ''),
                unschedule: () => t('versions.unscheduled', version.name),
                deleteCampaign: () => t('versions.deleted', version.name),
                endNow: () => t('versions.ended', version.name, substitute(data, version, t)),
                runAgain: () => t('versions.copied', version.name),
                scheduleCampaign: () => t(
                    campaignsWait(updated.liveVersion, updated.pending) ? 'editor.campaign.scheduledWaits'
                        : 'editor.campaign.scheduled', version.name, saved?.startsAt?.day ?? '',
                    saved?.startsAt?.time ?? '', saved?.endsAt?.day ?? '', saved?.endsAt?.time ?? ''),
            };
            if (action === 'publish' || action === 'publishCancel') return;
            if (action === 'restoreDraft') select('all');
            draw(updated, success[action]());
        } catch {
            if (!controller.signal.aborted) fail(t('versions.failed'));
        } finally {
            request.current = null;
            if (!controller.signal.aborted) sending(false);
        }
    }

    return {
        data, draft, filter, selection, busy, failure, toast, send, staleDraft,
        dismiss: () => { announce(''); fail(''); }, close,
        choose: (value: Filter) => { close(); select(value); },
        show: (action: Selection['action'], version: Version) => {
            fail('');
            open({ action, version });
        },
    };
}
export type Actions = ReturnType<typeof useActions>;
