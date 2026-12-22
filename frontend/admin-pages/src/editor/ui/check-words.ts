/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the checks of a draft say: a row for each finding, in words that tell a shop's owner what a visitor meets and
 * where to go to change it, the marks the faults put on the rows of the tree, and the note under an address outside
 * the shop.
 *
 * A mark names the fault itself and stands on the part it is a fault of. A finding about the menu as a whole, as its
 * weight or the room of its bar is, marks no part.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { BarWidth } from '../domain/checks/bar.ts';
import type { Finding, Tone } from '../domain/checks/findings.ts';
import { outsideAddress } from '../domain/reference-kinds.ts';
import type { MarkTone, PartMarking, TreeMark } from './tree-marks.ts';

export interface CheckRoutes {
    open(part: string, store: number | null, alt: boolean): void;
    design(part: string | null): void;
    show(store: number): void;
    view(bar: BarWidth): void;
}
interface Row {
    id: string;
    title: string;
    description: string;
    action?: { label: string; run: () => void } | undefined;
}
/** What was last heard of an address outside the shop, and whether that makes the address a wrong one. */
export interface AddressNote {
    readonly text: string;
    readonly wrong: boolean;
}
export interface CheckSummary {
    readonly rows: readonly (Row & { tone: Tone })[];
    readonly errors: number;
    readonly warnings: number;
    readonly marking: PartMarking;
    addressNote(part: string, url: string): AddressNote | undefined;
}

interface Context {
    t: Translator['t'];
    tn: Translator['tn'];
    n: Translator['n'];
    locale: string;
    routes: CheckRoutes;
    name: (part: string, store: number | null) => string;
    sentence: (part: string) => string;
    /** Whether the submenus are written with the page, or fetched when one is first needed. */
    submenus: 'page' | 'needed';
    facts: {
        readonly customerGroups: readonly { readonly id: number; readonly code: string }[];
        readonly stores: readonly { readonly id: number; readonly name: string; readonly isDefault: boolean }[];
    };
}

/** The group of the shop's customers that holds the visitors who are not signed in. */
const GUESTS = 0;

type Facts = Finding['facts'];

/** The words and the tone of a mark, by what is known of a typed address; none for the other answers. */
const ADDRESS_MARKS: Readonly<Record<string, readonly [MarkTone, string]>> = {
    dead: ['error', 'editor.tree.mark.dead'],
    unreachable: ['error', 'editor.tree.mark.silent'],
    unfinished: ['error', 'editor.tree.mark.unfinished'],
};

/** The findings that are a fault of one part, each with the tone and the words of the mark it puts there. */
const MARKS: { readonly [C in Finding['code']]?: (facts: Facts) => readonly [MarkTone, string] | undefined } = {
    outside_address: ({ outcome }) => ADDRESS_MARKS[outcome ?? ''],
    switched_off: ({ kind }) => ['warning', kind === 'cat' ? 'editor.tree.mark.offCategory' : 'editor.tree.mark.offPage'],
    without_products: () => ['warning', 'editor.tree.mark.withoutProducts'],
    picture_without_alt: () => ['error', 'editor.tree.mark.alt'],
};

/** What a figure of the pictures is of, with when they are asked for, by when the panel itself reaches the page. */
const WEIGHTS: { readonly [P in NonNullable<Facts['per']>]: {
    readonly title: string;
    readonly asked: { readonly [S in Context['submenus']]: string };
} } = {
    panel: { title: 'editor.checks.weight', asked: { page: 'editor.checks.lazy', needed: 'editor.checks.lazy' } },
    tab: { title: 'editor.checks.weightTab', asked: { page: 'editor.checks.lazyTabs', needed: 'editor.checks.lazyTabs' } },
    page: { title: 'editor.checks.weightPage', asked: { page: 'editor.checks.eager', needed: 'editor.checks.eagerNeeded' } },
};
const LINKS: { readonly [S in Context['submenus']]: string } = {
    page: 'editor.checks.linksStart',
    needed: 'editor.checks.linksNeeded',
};

/**
 * What a wrong, an unfinished or an unchecked address means for a visitor. A path of the shop is looked up in the shop
 * itself, so it is never told as one the night visits.
 */
function addressDetail(t: Translator['t'], { outcome, url }: Facts): string {
    if (outcome === 'unfinished') {
        return t('editor.checks.unfinishedNote');
    }
    const path = url === undefined || outsideAddress(url) ? undefined : url;
    if (outcome === 'dead') {
        return path === undefined ? t('editor.checks.address') : t('editor.checks.path', path);
    }

    return t(outcome === 'off' && path === undefined ? 'editor.checks.disabled' : 'editor.checks.unverified');
}

const tagOf = (locale: string): string => locale.replace('_', '-');

function barRow({ t, tn, n, routes, locale }: Context, worst: BarWidth, widths: readonly BarWidth[],
    store: (id: number) => string, group: (id: number) => string, missing: boolean): Row {
    const widest = new Map<number, BarWidth>();
    for (const row of widths) {
        if (row.width > (widest.get(row.storeId)?.width ?? -1)) {
            widest.set(row.storeId, row);
        }
    }
    const views = [...widest.values()];
    const over = views.filter(row => row.wraps);
    const list = (rows: BarWidth[]) => new Intl.ListFormat(tagOf(locale)).format(rows.map(r => store(r.storeId)));
    const guests = widths.find(row => row.storeId === worst.storeId && row.group === GUESTS);
    const extra = guests && guests.width < worst.width ? worst.items - guests.items : 0;
    const needs = [
        ...over.filter(row => row.storeId !== worst.storeId)
            .map(row => t('editor.checks.need', store(row.storeId), n(row.width))),
        extra > 0
            ? tn('editor.checks.needGroup', extra, store(worst.storeId), n(worst.width), group(worst.group))
            : t('editor.checks.need', store(worst.storeId), n(worst.width)),
    ];
    const { width } = worst.first;
    const wrapped = () => [
        t('editor.checks.room', width, worst.room),
        t('editor.checks.shorten', new Intl.ListFormat(tagOf(locale), { type: 'unit' }).format(needs)),
    ];
    const fitting = () => [views.length > 1
        ? t('editor.checks.fitLongest', width, worst.room, store(worst.storeId), n(worst.width))
        : t('editor.checks.fitOnly', width, worst.room, n(worst.width))];
    return {
        id: 'bar',
        title: worst.wraps ? t('editor.checks.wrap', list(over)) : t('editor.checks.fit'),
        description: [
            ...(worst.wraps ? wrapped() : fitting()),
            missing ? t('bar.estimated') : '',
        ].filter(Boolean).join(' '),
        action: worst.wraps ? { label: t('editor.checks.view', group(worst.group), store(worst.storeId)),
            run: () => routes.view(worst) } : undefined,
    };
}

export function checkSummary(context: Context, findings: readonly Finding[]): CheckSummary {
    const { t, tn, n, facts, routes } = context;
    const addressNote = (part: string, url: string): AddressNote | undefined => {
        const result = findings.find(f => f.code === 'outside_address' && f.partId === part && f.facts.url === url)?.facts;
        if (!result?.checkedAt) {
            return undefined;
        }
        const { date, time } = result.checkedAt;
        if (result.outcome === 'unreachable' || result.outcome === 'refused') {
            return { text: t('editor.form.' + result.outcome, date, time), wrong: result.outcome === 'unreachable' };
        }
        return result.status == null
            ? undefined
            : { text: t('editor.form.answered', result.status, date, time), wrong: result.outcome === 'dead' };
    };
    const store = (id: number) => facts.stores.find(s => s.id === id)?.name ?? String(id);
    const group = (id: number) => facts.customerGroups.find(g => g.id === id)?.code ?? String(id);
    const primary = facts.stores.find(s => s.isDefault)?.name ?? '';
    const marks = new Map<string, TreeMark[]>();
    const design = { label: t('editor.checks.design'), run: () => routes.design(null) };
    const links = (): Row => ({ id: 'links', title: t('editor.checks.links'), description: t('editor.checks.linksNote') });
    const describe = ({ code, partId, storeId, facts: f, tone }: Finding): Row => {
        const part = partId ?? '';
        const name = context.name(part, storeId ?? null);
        const ok = tone === 'ok';
        const open = { label: t('editor.checks.open'), run: () => routes.open(part, storeId ?? null, false) };
        const row = (id: string, title: string, description: string, action?: Row['action']) =>
            ({ id, title, description, action });
        const ratio = f.ratio?.toFixed(1) ?? '';
        const words: Record<Finding['code'], () => Row> = {
            outside_address: () => {
                if (ok) {
                    return links();
                }
                return row('link-' + part, t('editor.checks.' + f.outcome, name || f.url || '', f.status ?? '',
                    f.checkedAt?.date ?? '', f.checkedAt?.time ?? ''), addressDetail(t, f), open);
            },
            switched_off: () => ok ? links() : row('link-' + part,
                t(f.kind === 'cat' ? 'editor.checks.offCat' : 'editor.checks.offPage', name), t('editor.checks.offNote'), open),
            without_products: () => ok ? links() : row('link-' + part, t('editor.checks.withoutProducts', name),
                t('editor.checks.withoutProductsNote'), open),
            bar: () => f.worst && f.widths
                ? barRow(context, f.worst, f.widths, store, group, !!f.missingFont) : words.other(),
            picture_without_alt: () => row('alt-' + part, t('editor.checks.alt', name), t('editor.checks.altNote'),
                { label: t('editor.checks.write'), run: () => routes.open(part, storeId ?? null, true) }),
            untranslated_titles: () => {
                const id = storeId ?? 0;
                return row('tr-' + id, tn('editor.checks.untranslated', f.titles ?? 0, store(id)),
                    t('editor.checks.trNote', primary), { label: t('editor.checks.show'), run: () => routes.show(id) });
            },
            picture_weight: () => {
                const { submenus } = context;
                const { title, asked } = WEIGHTS[f.per ?? 'panel'];
                return row('weight', tn(title, f.pictures ?? 0, name, n(f.kb ?? 0)), [
                    t(asked[submenus]),
                    ...(f.links ? [tn(LINKS[submenus], f.links)] : []),
                ].join(' '), ok ? undefined : design);
            },
            never: () => row('never-' + part, t('editor.checks.never', name), t('editor.checks.neverNote', context.sentence(part)), open),
            rules: () => row('rules', tn('editor.checks.variants', f.variants ?? 0, tn('editor.checks.parts', f.count ?? 0)),
                t(f.paged ? 'editor.checks.paged' : 'editor.checks.shared')),
            accent: () => {
                const title = t('editor.checks.accent', ratio);
                return row('contrast', ok ? title : t('editor.checks.low', title),
                    t(ok ? 'editor.checks.accentPass' : 'editor.checks.accentFail'), ok ? undefined : design);
            },
            own: () => ok ? row('own', tn('editor.checks.passes', f.count ?? 0),
                t('editor.checks.ownPass', ratio)) : row('own-' + part, t('editor.checks.own', name, ratio),
                t('editor.checks.ownFail'), { label: t('editor.checks.ownDesign'), run: () => routes.design(part) }),
            keyboard_openers: () => ok ? row('keys', t('editor.checks.keys'), tn('editor.checks.keysNote', f.items ?? 0))
                : row('keys-' + part, t('editor.checks.keysFail', name), t('editor.checks.keysHelp'), open),
            other: () => row('other-' + part, t('editor.checks.other'), t('editor.checks.otherNote'), part && !ok ? open : undefined),
        };
        const result = words[code]();
        return storeId && part ? { ...result, title: t('editor.checks.inView', result.title, store(storeId)) } : result;
    };
    for (const { code, partId, tone, facts: found } of findings) {
        const marked = tone === 'ok' ? undefined : MARKS[code]?.(found);
        if (marked === undefined || partId === null) {
            continue;
        }
        const [level, phrase] = marked;
        const label = t(phrase);
        const held = marks.get(partId) ?? [];
        if (!held.some(one => one.label === label)) {
            marks.set(partId, [...held, { icon: level, label, tone: level, filled: true }]);
        }
    }
    const rows = findings.map(finding => ({ ...describe(finding), tone: finding.tone }));
    return { rows, addressNote, errors: rows.filter(row => row.tone === 'error').length,
        warnings: rows.filter(row => row.tone === 'warn').length, marking: part => marks.get(part.id) ?? [] };
}
