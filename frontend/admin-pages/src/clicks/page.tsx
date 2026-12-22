/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    Columns, createPageTranslator, Icon, linkTo, MessageStrip, PageMain, PageProvider, PageShell, useKit, withParam,
    type Logger,
} from '@hryvinskyi/admin-ui';
import { useMemo, useState } from 'preact/hooks';
import { Aside } from './Aside.tsx';
import { clicks, type Data, type Document } from './document.ts';
import { csv } from './domain/csv.ts';
import { report, type Report } from './domain/report.ts';
import { Figures } from './Figures.tsx';
import { Filters } from './Filters.tsx';
import { useFormat } from './format.ts';
import { LinkTable } from './LinkTable.tsx';
import { MenuMap } from './MenuMap.tsx';
import { Ranking } from './Ranking.tsx';
import { Blank, Loading } from './States.tsx';
import { Trend } from './Trend.tsx';
import { useChosenItem } from './use-chosen-item.ts';
import { placeOf } from './wording/links.ts';
import { scopeLine } from './wording/scope.ts';

const PAGE = 'hryvinskyi_mega_menu/clicks/index';

interface Props {
    doc: Document;
    navigate: (href: string) => void;
    save: (name: string, text: string) => void;
}

interface DashboardProps {
    readonly data: Data;
    readonly result: Report;
    readonly views: Document['stores'];
    readonly settings: string | null;
    readonly reload: () => void;
}

function Dashboard({ data, result, views, settings, reload }: DashboardProps) {
    const { items, open, picked, pick } = useChosenItem(result.ranking, data.map);
    return <>
        <Figures report={result} />
        <div class="mmc-middle">
            <Trend report={result} />
            <Ranking report={result} selected={picked} pick={pick} drawn={!!data.map?.address} />
        </div>
        <MenuMap report={result} map={data.map} items={items} open={open} pick={pick} reload={reload} />
        <Columns aside={<Aside report={result} data={data} views={views} settings={settings} />}>
            <LinkTable report={result} current={data.current} />
        </Columns>
    </>;
}

function Screen({ doc, data, navigate, save }: Props & { data: Data }) {
    const words = useFormat();
    const { t, tn, n } = words;
    const [range, setRange] = useState(data.days);
    const [device, setDevice] = useState(data.device);
    const [loading, wait] = useState(false);
    const [toast, notify] = useState<{ ok: boolean; message: string } | null>(null);
    const { counted, links } = data;
    const result = useMemo(() => !data.off && counted ? report(counted, links, range, device) : null,
        [data, counted, links, range, device]);
    const settings = doc.allows('config') ? doc.shell.nav.find(tab => tab.code === 'settings')?.url ?? null : null;
    const visit = (menu: number | null, store: number | null) => {
        const chosen = { menu, store, days: range, device };
        const route = Object.entries(chosen).reduce((to, [name, value]) =>
            value === null ? to : withParam(to, name, String(value)), linkTo(PAGE));
        const href = doc.link(route);
        if (!href) return;
        wait(true);
        navigate(href);
    };
    const scope = () => {
        const menu = data.menus.find(({ id }) => id === data.menu);
        const paused = doc.stores.filter(({ id }) => data.paused.includes(id)).map(({ name }) => name);
        return result && menu && !loading ? scopeLine({ menu: menu.name, report: result, paused }, words) : '';
    };
    const download = (shown: Report) => {
        const file = 'menu-clicks-' + shown.from + '-to-' + shown.to + '.csv';
        const heads = {
            link: t('clicks.sort.title'), where: t('clicks.where'), clicks: t('clicks.sort.clicks'), gone: t('clicks.file.gone'),
        };
        try {
            save(file, csv(shown, heads, link => placeOf(link, words)));
            const count = shown.links.length, days = shown.days.length;
            notify({ ok: true, message: days === 1 ? tn('clicks.successDay', count, file)
                : tn('clicks.success', count, n(days), file) });
        } catch {
            notify({ ok: false, message: t('clicks.downloadFailed') });
        }
    };
    return <PageShell icon="menu_open" shell={doc.shell} title={t('clicks.title')}
        bar={<Filters data={data} stores={doc.stores} range={range} device={device} blank={!result} loading={loading}
            scope={scope()} visit={visit} setRange={value => { notify(null); setRange(value); }}
            setDevice={value => { notify(null); setDevice(value); }} />}
        actions={<button type="button" class="hui-button hui-button--quiet" disabled={!result || loading}
            onClick={() => result && download(result)}><Icon name="download" size={18} />{t('clicks.export')}</button>}>
        <PageMain><div class="mmc-content">
            {toast && !loading && <MessageStrip tone={toast.ok ? 'success' : 'error'} onDismiss={() => notify(null)}>
                {toast.message}</MessageStrip>}
            {loading ? <Loading /> : result ? <Dashboard data={data} result={result} views={doc.stores}
                settings={settings} reload={() => visit(data.menu, data.store)} />
                : <Blank data={data} settings={settings} />}
        </div></PageMain>
    </PageShell>;
}

function Island(props: Props & { logger: Logger }) {
    const { locale } = useKit();
    const { doc, logger } = props;
    const page = useMemo(() => ({
        translator: createPageTranslator(locale, doc.phrases, logger), link: doc.link,
    }), [locale, doc, logger]);
    const { t } = page.translator;
    const retry = doc.link(linkTo(PAGE));
    return <PageProvider page={page}>{doc.data ? <Screen {...props} data={doc.data} /> :
        <PageShell icon="menu_open" shell={doc.shell} title={t('clicks.title')}>
            <PageMain><MessageStrip tone="error" link={retry ? { label: t('clicks.retry'), href: retry } : undefined}>
                {t('clicks.failed')}</MessageStrip></PageMain>
        </PageShell>}</PageProvider>;
}

export function clicksPage(raw: unknown, navigate: Props['navigate'], save: Props['save'], logger: Logger = { error: () => undefined }) {
    return <Island doc={clicks(raw)} navigate={navigate} save={save} logger={logger} />;
}
