/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import {
    Button, Card, Columns, createPageTranslator, Icon, linkTo, MessageStrip, Notice, PageMain, PageProvider,
    PageShell, useKit, usePage, withParam, type JsonClient, type Logger,
} from '@hryvinskyi/admin-ui';
import { useMemo, useState } from 'preact/hooks';
import {
    modelState, rowsFor, storeFor, waiting, type Filter, type ModelState, type Review, type Scope,
} from './domain/review.ts';
import { documentOf, requests, type Client, type Document } from './requests.ts';
import { useBars, type LoadRuler } from './use-bars.ts';
import { useReview, type Clock, type Controls } from './use-review.ts';
import { Proposal } from './Proposal.tsx';
import { Facts } from './Facts.tsx';

const tabs: Filter[] = ['all', 'structure', 'title', 'translation'];
const labels: Record<Filter, string> = { all: 'all', structure: 'structure', title: 'wording', translation: 'translations' };

function Filters({ controls, maySave, menu, store }: {
    controls: Controls; maySave: boolean; menu: string; store: string;
}) {
    const { t, n } = usePage().translator;
    const { review, filter, edit } = controls;
    const ready = review && !waiting(review);
    const translations = rowsFor(review?.items ?? [], 'translation');
    return <div class="mms-tools">
        <div class="mms-tabs" role="tablist" aria-label={t('suggest.kind')}>
            {tabs.map((kind, index) => <button key={kind} type="button" role="tab" data-mm-kind={kind}
                aria-selected={kind === filter} tabIndex={kind === filter ? 0 : -1}
                disabled={!ready || controls.busy}
                onClick={() => controls.select(kind)}
                onKeyDown={event => {
                    const keys = new Map([['ArrowRight', index + 1], ['ArrowLeft', index - 1], ['Home', 0], ['End', tabs.length - 1]]);
                    const pos = keys.get(event.key);
                    if (pos === undefined) return;
                    event.preventDefault();
                    const next = (pos + tabs.length) % tabs.length;
                    const target = event.currentTarget.parentElement?.querySelectorAll('button')[next];
                    target?.click();
                    target?.focus();
                }}>
                {t('suggest.' + labels[kind])}<span>{ready && n(rowsFor(review.items, kind).length)}</span>
            </button>)}
        </div>
        {ready && maySave && !edit && filter === 'translation' && translations.length > 1 &&
            <Button icon="done_all" disabled={controls.locked}
                onClick={() => controls.accept(translations, menu, store)}>
                {t('suggest.batch', n(translations.length))}</Button>}
    </div>;
}

function Status({ review, controls }: { review: Review; controls: Controls }) {
    const { t } = usePage().translator;
    if (controls.error === 'timeout') return <div class="mms-running" role="status">
        <div><strong>{t('suggest.timeout')}</strong>
            <Button variant="link" onClick={controls.reload}>{t('suggest.check')}</Button></div>
    </div>;
    const label = review.initial ? 'starterRunning' : review.ai ? 'runningAi' : 'running';
    return <div class="mms-running" role="status">
        <div><strong><Icon name={review.ai ? 'auto_awesome' : 'query_stats'} size={18} />
            <span>{t('suggest.' + label)}</span></strong><span>{t('suggest.minute')}</span></div>
        <span class="mms-meter" data-moving aria-hidden="true"><span /></span>
        <small>{t('suggest.runningNote')}</small>
    </div>;
}

function Empty({ review, menu }: { review: Review; menu: string }) {
    const { t, tn } = usePage().translator;
    const other = review.items.length;
    if (!other && (review.state === 'failed' || review.state === 'stale')) return null;
    const answered = review.accepted + review.rejected > 0;
    return <div class="mms-empty">
        <span class="mms-tile"><Icon name="check_circle" filled size={26} /></span>
        <strong>{t('suggest.' + (other ? 'other' : answered ? 'done' : review.state === 'idle' ? 'empty' : 'none'))}</strong>
        <span>{other ? tn('suggest.otherNote', other) : <>
            {review.accepted > 0 && tn('suggest.doneAdded', review.accepted, menu) + ' '}{t('suggest.' + review.look)}
        </>}</span>
    </div>;
}

/** Why no model is asked, and what works without one. */
function WithoutModels({ state, above, setUp, settings }: {
    state: Exclude<ModelState, 'on'>; above: boolean; setUp: string | null; settings: string | null;
}) {
    const { t } = usePage().translator;
    const says = { missing: 'missing', off: 'switchedOff', spent: 'budgetSpent' }[state];
    const way = state === 'missing' && setUp ? { href: setUp, label: 'setup' } : { href: settings, label: 'settings' };
    return <div class="mms-note"><Notice tone="info" icon="auto_awesome" muted>
        <strong>{t('suggest.' + says)}</strong> {t('suggest.' + says + 'Note')}{' '}
        {t(above ? 'suggest.worksAbove' : 'suggest.worksAlone')}{' '}
        {way.href && <a href={way.href}>{t('suggest.' + way.label)}</a>}
    </Notice></div>;
}

function Messages({ controls, scope }: { controls: Controls; scope: Scope | null }) {
    const { translator: { t, tn }, link } = usePage();
    const { error, receipt } = controls;
    const draft = receipt?.draft;
    const editor = scope && withParam(withParam(linkTo('hryvinskyi_mega_menu/editor/index'), 'id', String(scope.menu)),
        'store', String(scope.store));
    const href = editor && draft && link(draft.version ? withParam(editor, 'version', String(draft.version)) : editor);
    return <>
        {receipt && <MessageStrip tone="success" onDismiss={controls.dismiss}
            link={href ? { label: t('suggest.open'), href } : undefined}>
            {receipt.count === undefined ? t('suggest.' + receipt.message, ...receipt.args)
                : tn('suggest.' + receipt.message, receipt.count, ...receipt.args)}</MessageStrip>}
        {error && error !== 'timeout' && <MessageStrip tone="error"
            action={error === 'expired' || error === 'invalid' ? undefined : {
                label: t(controls.locked ? 'suggest.reread' : 'suggest.retry'), onClick: controls.reload,
            }}>{t('suggest.' + error)}</MessageStrip>}
    </>;
}

interface Props { doc: Document; client: Client; clock: Clock; logger: Logger; loadRuler: LoadRuler }

function Screen({ doc, client, clock, logger, loadRuler }: Props) {
    const { translator: { t, n }, link } = usePage();
    const { menus, respond, models, zone } = doc.data;
    const maySave = respond && doc.allows('menus');
    const [{ menuId, storeId }, pick] = useState({ menuId: doc.data.menu, storeId: doc.data.store });
    const menu = menus.find(choice => choice.id === menuId);
    const views = doc.stores.filter(view => menu?.storeIds.includes(view.id));
    const store = views.find(view => view.id === storeId);
    const scope = useMemo(() => menu && store ? { menu: menu.id, store: store.id } : null, [menu, store]);
    const controls = useReview(scope, client, clock);
    const roomOf = useBars(scope, controls.review, client, loadRuler, logger);
    function choose(menuId: number | null, preferred: number | null) {
        const ids = menus.find(choice => choice.id === menuId)?.storeIds ?? [];
        controls.compare(null);
        pick({ menuId, storeId: storeFor(ids, preferred) });
    }

    const { review, edit, known } = controls;
    const shell = useMemo(() => ({
        ...doc.shell,
        nav: doc.shell.nav.map(({ count, ...tab }) => {
            const shown = tab.code === 'suggestions' ? known : count;
            return shown ? { ...tab, count: shown } : tab;
        }),
    }), [doc, known]);
    const settings = doc.allows('config') ? doc.shell.nav.find(tab => tab.code === 'settings')?.url ?? null : null;
    const aboutModels = models.calls ?? settings;
    const create = doc.allows('menus') && link(withParam(linkTo('hryvinskyi_mega_menu/menus/index'), 'create', '1'));
    const running = review && waiting(review);
    const list = rowsFor(review?.items ?? [], controls.filter);
    const state = review && modelState(review);
    const subtitle = () => {
        if (!review) return controls.error ? undefined : t('suggest.loading');
        if (running) return t('suggest.looking');
        return review.items.length ? t('suggest.waiting', n(review.items.length), menu?.name ?? '') : t('suggest.nothing');
    };
    const actions = <>
        {aboutModels && <a class="hui-button hui-button--quiet hui-button--anchor" href={aboutModels}>
            <Icon name="auto_awesome" size={18} />{t('suggest.models')}</a>}
        {respond && scope && <Button icon="refresh"
            disabled={!review || review.look === 'never' || !!running || controls.locked}
            onClick={controls.refresh}>{t('suggest.look')}</Button>}
    </>;
    const otherMenus = menus.length > (menu ? 1 : 0);
    const otherViews = views.length > (store ? 1 : 0);
    const choices = (otherMenus || otherViews) && <div class="mms-choices">
        {otherMenus && <div class="hui-select hui-select--auto">
            <select class="hui-select__control" aria-label={t('suggest.menu')} value={String(menuId ?? '')}
                disabled={controls.busy || !!edit} onChange={e => choose(Number(e.currentTarget.value), storeId)}>
                {!menu && <option value="">{t('suggest.choose')}</option>}
                {menus.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select><Icon name="expand_more" class="hui-select__chevron" size={20} />
        </div>}
        {otherViews && <div class="hui-select hui-select--auto">
            <select class="hui-select__control" aria-label={t('suggest.store')} value={String(storeId ?? '')}
                disabled={controls.busy || !!edit} onChange={e => choose(menuId, Number(e.currentTarget.value))}>
                {!store && <option value="">{t('suggest.choose')}</option>}
                {views.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select><Icon name="expand_more" class="hui-select__chevron" size={20} />
        </div>}
    </div>;
    return <PageShell icon="menu_open" shell={shell} title={t('suggest.title')} actions={actions}>
        <PageMain><div class="mm-suggestions">
            <Messages controls={controls} scope={scope} />
            <Columns aside={<Facts review={review} zone={zone} calls={models.calls} />}>
                <Card icon="lightbulb" title={t('suggest.heading')} subtitle={scope ? subtitle() : undefined} flush
                    aside={choices || undefined}>
                    {!scope || !menu || !store ? <div class="mms-empty">
                        <span>{t(!menu ? 'suggest.noMenu' : views.length ? 'suggest.noStore' : 'suggest.noViews')}</span>
                        {!menu && create && <a href={create}>{t('suggest.create')}</a>}
                    </div> : <>
                        <Filters controls={controls} maySave={maySave} menu={menu.name} store={store.name} />
                        {!review && !controls.error && <div aria-busy="true" aria-label={t('suggest.loading')}>
                            {[[34, 70], [28, 62], [38, 74], [30, 58]].map(([title, reason]) =>
                                <div key={title} class="mms-row mms-skeleton"><div /><div>
                                    <span style={{ width: title + '%' }} /><span style={{ width: reason + '%' }} /><span />
                                </div></div>)}
                        </div>}
                        {edit && review && !running && !list.some(item => item.id === edit.id) && <div class="mms-note">
                            <strong>{t('suggest.retained')}</strong> <span>{edit.text}</span>{' '}
                            <Button variant="link" onClick={() => controls.change(null)}>{t('suggest.discard')}</Button>
                        </div>}
                        {review && (running ? <Status review={review} controls={controls} /> : <>
                            {review.look === 'never' && <div class="mms-note"><Notice tone="info">{t('suggest.disabled')}{' '}
                                {settings && <a href={settings}>{t('suggest.settings')}</a>}</Notice></div>}
                            {(review.state === 'failed' || review.state === 'stale') && <div class="mms-note">
                                <Notice tone="warning">
                                    {t(review.state === 'failed' ? 'suggest.failed' : 'suggest.staleJob')}</Notice></div>}
                            {list.map(item => {
                                const room = roomOf(item);
                                const roomIn = doc.stores.find(view => view.id === room?.view)?.name;
                                return <Proposal key={item.id} item={item} scope={scope} client={client} review={review}
                                    menu={menu.name} store={store.name} controls={controls} respond={respond} maySave={maySave}
                                    room={roomIn === undefined ? null : room} roomIn={roomIn ?? ''} />;
                            })}
                            {!list.length && <Empty review={review} menu={menu.name} />}
                            {state && state !== 'on' && <WithoutModels state={state} above={list.length > 0}
                                setUp={models.setUp} settings={settings} />}
                        </>)}
                    </>}
                </Card>
            </Columns>
        </div></PageMain>
    </PageShell>;
}

function Island(props: Props) {
    const { locale } = useKit();
    const { doc, logger } = props;
    const page = useMemo(() => ({ translator: createPageTranslator(locale, doc.phrases, logger), link: doc.link }),
        [locale, doc, logger]);
    return <PageProvider page={page}><Screen {...props} /></PageProvider>;
}

export function suggestionsPage(page: unknown, post: JsonClient['post'], clock: Clock, logger: Logger, loadRuler: LoadRuler) {
    const doc = documentOf(page);
    return <Island doc={doc} client={requests(post, doc.url)} clock={clock} logger={logger} loadRuler={loadRuler} />;
}
