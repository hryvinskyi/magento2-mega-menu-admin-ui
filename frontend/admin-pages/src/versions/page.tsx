/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    addressOf, Badge, Columns, createPageTranslator, Icon, linkTo, MessageStrip, PageMain, PageProvider,
    PageShell, useKit, usePage, withParam, type JsonClient, type Logger, type ScreenLink,
} from '@hryvinskyi/admin-ui';
import type { JSX } from 'preact';
import { useId, useMemo, useState } from 'preact/hooks';
import { PublicationDrawer, ScheduleDrawer } from '../shared/ScheduleDrawer.tsx';
import { campaignsWait } from '../shared/scheduling.ts';
import { versionsDocument, type VersionsDocument } from './adapters/document.ts';
import { requests, type Requests } from './adapters/requests.ts';
import { DraftChecks } from './ui/DraftChecks.tsx';
import { Loading } from './ui/Loading.tsx';
import { Compare, DayPanel, Explainer } from './ui/Previews.tsx';
import { Timeline } from './ui/Timeline.tsx';
import { VersionList } from './ui/VersionList.tsx';
import { comparisons, summary } from './ui/wording.ts';
import { focusId, useActions } from './ui/use-actions.ts';
import type { Version } from './domain/timeline.ts';

interface Props {
    document: VersionsDocument;
    client: Requests;
    navigate: (href: string) => void;
}

function Screen({ document, client, navigate }: Props) {
    const { translator, link } = usePage();
    const { locale } = useKit();
    const { t } = translator;
    const id = useId();
    const [loading, wait] = useState(false);
    const { selectedStore } = document.data;
    const inStore = (route: ScreenLink) => selectedStore === null
        ? route : withParam(route, 'store', String(selectedStore));
    const visit = (menu: number) => {
        const href = link(inStore(withParam(linkTo('hryvinskyi_mega_menu/versions/index'), 'menu', String(menu))));
        if (href) {
            wait(true);
            navigate(href);
        }
    };
    const actions = useActions(document.data, client, document.stores, () => visit(document.data.menu.id));
    const { data, selection, close, toast, busy, failure, send } = actions;
    const changes = useMemo(() => comparisons(data, translator, locale), [data, translator, locale]);
    const editor = (version?: Version) => {
        const route = inStore(withParam(linkTo('hryvinskyi_mega_menu/editor/index'), 'id', String(data.menu.id)));
        return link(version ? withParam(route, 'version', String(version.id)) : route);
    };
    const href = editor();
    const { badge, line } = summary(data, t);
    const bar = <div class="mm-versions-bar">
        {data.menus.length < 2 ? <span class="mm-versions-bar__menu">
            <Icon name="menu_open" size={18} />{data.menu.name}
        </span> : <><label for={id}><Icon name="menu_open" size={18} />{t('versions.menu')}</label>
        <div class="hui-select hui-select--strong hui-select--auto">
            <select class="hui-select__control" id={id} disabled={loading || busy} value={String(data.menu.id)}
                onChange={event => visit(Number(event.currentTarget.value))}>
                {data.menus.map(menu => <option key={menu.id} value={menu.id}>{menu.name}</option>)}
            </select>
            <Icon name="expand_more" size={20} class="hui-select__chevron" />
        </div></>}
        <Badge variant={data.liveVersion === null ? 'warn' : 'on'}>{badge}</Badge>
        <span class="mm-versions-bar__line">{line}</span>
    </div>;
    const drawer = () => {
        if (!selection || loading) return null;
        const { version, action } = selection;
        const common = {
            menu: data.menu.name, reach: { placement: data.placement, stores: document.stores }, now: data.now, zone: data.zone, versions: data.versions,
            changes: changes(version), onClose: close, returnFocusId: focusId(version, action), busy, failure,
        };
        const schedule = () => <ScheduleDrawer {...common} campaign={version} waits={campaignsWait(data.liveVersion, data.pending)}
            onSchedule={(dates, note) => void send('scheduleCampaign', version, note === undefined ? dates : { ...dates, note })} />;
        const drawers: Record<typeof action, (() => JSX.Element) | null> = {
            compare: () => <Compare version={version} data={data} client={client} href={editor(version)}
                changes={common.changes} close={close} returnFocusId={common.returnFocusId} />,
            publish: () => <PublicationDrawer {...common} checks={<DraftChecks client={client} />}
                headers={data.headers}
                first={data.liveVersion === null
                    ? { tree: data.sides.get(version.id)?.tree, topCategories: data.topCategories } : null}
                disabled={data.liveVersion !== null && !common.changes.length} pending={data.pending}
                onPublish={(at, note) => void send('publish', version, at ? { at, note } : { note })} />,
            schedule, dates: schedule,
            endNow: null, unschedule: null, restoreDraft: null, publishCancel: null, deleteCampaign: null,
        };
        return drawers[action]?.() ?? null;
    };
    const overlay = drawer();
    return <PageShell shell={document.shell} icon="menu_open" title={t('versions.title')} bar={bar}
        actions={href && <a class="hui-button hui-button--primary hui-button--anchor" href={href}>
            <Icon name="edit" size={18} />{t('versions.openEditor')}
        </a>}>
        <PageMain>
            {toast && <MessageStrip tone="success" onDismiss={actions.dismiss}>{toast}</MessageStrip>}
            {actions.staleDraft && !loading && <MessageStrip tone="warning"
                action={{ label: t('editor.publish.reload'), onClick: () => visit(data.menu.id) }}>
                {t('versions.stale')}
            </MessageStrip>}
            {failure && !overlay && <MessageStrip tone="error" onDismiss={actions.dismiss}>{failure}</MessageStrip>}
            <div class="mm-history">
                {loading ? <Loading /> : <Columns aside={<><DayPanel data={data} client={client} /><Explainer /></>}>
                    <Timeline data={data} />
                    <VersionList actions={actions} editor={editor} changes={changes} />
                </Columns>}
            </div>
        </PageMain>
        {overlay}
    </PageShell>;
}

function VersionsIsland(props: Props & { logger: Logger }) {
    const { locale } = useKit();
    const { document, logger } = props;
    const page = useMemo(() => ({
        translator: createPageTranslator(locale, document.phrases, logger), link: document.link,
    }), [locale, document, logger]);
    return <PageProvider page={page}><Screen {...props} /></PageProvider>;
}

export function versionsPage(page: unknown, post: JsonClient['post'], navigate: Props['navigate'],
    logger: Logger = { error: () => undefined }) {
    const document = versionsDocument(page);
    const params = new Map<string, string>();
    if (document.data.selectedStore !== null) params.set('store', String(document.data.selectedStore));
    const client = requests(post, name => addressOf(document.url(name), params), document.formKey);
    return <VersionsIsland document={document} client={client} navigate={navigate} logger={logger} />;
}
