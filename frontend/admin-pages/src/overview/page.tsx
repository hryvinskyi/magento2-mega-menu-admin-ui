/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    Columns, createPageTranslator, Icon, linkTo, MessageStrip, PageMain, PageProvider, PageShell, useKit, usePage,
    withParam, type Logger,
} from '@hryvinskyi/admin-ui';
import { useMemo, useState } from 'preact/hooks';
import { overview, type Overview } from './document.ts';
import { Desk } from './Desk.tsx';
import { Now } from './Now.tsx';
import { Setup, Status, StoreViews } from './Side.tsx';
import { Usage } from './Usage.tsx';
import { Welcome } from './Welcome.tsx';
import type { Target } from './wording/desk.ts';
import { listed } from './wording/words.ts';

interface Props {
    doc: Overview;
    navigate: (href: string) => void;
}

const WAITING = [[40, 70], [34, 62], [44, 56]] as const;

/** The page's own outline while another menu's overview is on its way. */
function Loading() {
    const { t } = usePage().translator;
    return <div aria-busy="true" role="status" aria-label={t('overview.loading')}>
        <Columns aside={<div class="hui-panel mmo-waiting__side" />}>
            <div class="hui-card mmo-waiting"><span class="mmo-waiting__head"><i /></span><span class="mmo-waiting__menu" /></div>
            <div class="hui-card mmo-waiting">{WAITING.map(([title, note]) => <span key={title} class="mmo-waiting__row">
                <i style={{ width: title + '%' }} /><i style={{ width: note + '%' }} />
            </span>)}</div>
        </Columns>
    </div>;
}

function Screen({ doc, navigate }: Props) {
    const { translator: { t }, link } = usePage();
    const { data: facts } = doc;
    const { menu, views } = facts;
    const [leaving, leave] = useState(false);
    const [picked, pick] = useState(facts.store);
    const view = views.find(one => one.id === picked);
    const home = doc.stores.find(store => store.id === view?.id)?.home;
    const settings = doc.allows('config') ? doc.shell.nav.find(tab => tab.code === 'settings')?.url ?? null : null;
    const screen = (page: string, of: number, store: number | null) => {
        const route = withParam(linkTo('hryvinskyi_mega_menu/' + page + '/index'), page === 'editor' ? 'id' : 'menu', String(of));
        return store === null ? route : withParam(route, 'store', String(store));
    };
    const about = (page: string) => (menu ? link(screen(page, menu.id, facts.store)) : null);
    const address = (target: Target) => {
        if (!menu) return null;
        const store = target.page === 'suggestions' ? target.store : facts.store;
        const route = screen(target.page, menu.id, store);
        return link(target.page === 'editor' && target.version !== null
            ? withParam(route, 'version', String(target.version)) : route);
    };
    const visit = (href: string) => {
        leave(true);
        navigate(href);
    };
    const edited = view?.menu ?? menu;
    const edit = edited && view ? link(screen('editor', edited.id, view.id)) : null;
    const clicks = about('clicks');
    const body = () => {
        if (leaving) return <Loading />;
        if (!view) return <MessageStrip tone="warning">{t('overview.noStore')}</MessageStrip>;
        const shop = facts.shops.find(one => one.id === view.id);
        if (facts.first && shop) return <Welcome shop={shop} kept={facts.kept} allowed={doc.allows('menus')} />;
        return <Columns aside={<>
            <Status facts={facts} versions={about('versions')} />
            <StoreViews views={views} focus={menu?.id ?? null} visit={visit}
                address={(of, store) => link(screen('overview', of, store))} />
            <Setup rows={facts.setup} settings={settings} />
        </>}>
            <Now facts={facts} view={view} pick={pick} />
            {menu && <Desk facts={facts} address={address} />}
            {clicks && <Usage clicks={facts.clicks} href={clicks} />}
        </Columns>;
    };
    const shell = leaving
        ? { ...doc.shell, nav: doc.shell.nav.map(({ code, label, url, current }) => ({ code, label, url, current })) } : doc.shell;
    return <PageShell icon="menu_open" shell={shell} title={t('overview.title')} actions={!leaving && edited && <>
        {home && <a class="hui-button hui-button--quiet hui-button--anchor" href={home} target="_blank" rel="noreferrer">
            <Icon name="storefront" size={18} />{t('overview.shop')}</a>}
        {edit && <a class="hui-button hui-button--primary hui-button--anchor" href={edit}>
            <Icon name="edit" size={18} />{t('overview.edit')}</a>}
    </>}>
        <PageMain><div class="mm-overview">{body()}</div></PageMain>
    </PageShell>;
}

function Island(props: Props & { logger: Logger }) {
    const { locale } = useKit();
    const { doc, logger } = props;
    const page = useMemo(() => {
        const translator = createPageTranslator(locale, doc.phrases, logger);
        return { translator: { ...translator, list: (values: readonly string[]) => listed(values, translator) }, link: doc.link };
    }, [locale, doc, logger]);
    return <PageProvider page={page}><Screen {...props} /></PageProvider>;
}

export function overviewPage(page: unknown, navigate: Props['navigate'], logger: Logger = { error: () => undefined }) {
    return <Island doc={overview(page)} navigate={navigate} logger={logger} />;
}
