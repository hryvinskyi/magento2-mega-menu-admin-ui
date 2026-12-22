/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';
import type { Changes, FieldChange, Kind } from './adapters/changes.ts';
import { designChangeInWords } from './design-in-words.ts';
import { countingNodes, NO_VOCABULARY, readRule, type RuleVocabulary } from './domain/display-rule.ts';
import { titleFieldOf, type KindDescription } from './domain/kind-descriptions.ts';
import type { LinkedThings } from './domain/linked-things.ts';
import { ruleSentence, type SentenceWords } from './domain/rule-sentence.ts';
import { isFields, type StoredValue } from './domain/stored-values.ts';
import type { Part, Tree } from './domain/tree.ts';

export { readChanges } from './adapters/changes.ts';

interface Side {
    readonly tree: Tree;
    readonly linked: LinkedThings;
}
export interface ChangeContext {
    readonly before?: Side | undefined;
    readonly after: Side;
    readonly placementChanged?: boolean;
    readonly storeCode: string;
    readonly parts: readonly KindDescription[];
    readonly words: Translator;
    readonly vocabulary?: RuleVocabulary;
    readonly sentence?: SentenceWords;
}
/** The customer groups a rule may name, so that a change says who sees a part rather than which rule it has. */
export interface Audience {
    /** The fact a rule asks about the customer group. */
    readonly field: string;
    /** The group of visitors who are not signed in. */
    readonly guest: string;
    readonly names: ReadonlyMap<string, string>;
}
export interface BriefContext extends ChangeContext {
    readonly audience: Audience;
}
export interface ChangeRow {
    readonly kind: Kind;
    readonly title: string;
    readonly detail: string;
}

const priorities = ['t', 'img', 'ic', 'badge', 'cond', 'src', 'sub', 'link'];
const priority = ({ field }: FieldChange) => priorities.includes(field) ? priorities.indexOf(field) : priorities.length;
const labels = new Map(Object.entries({
    t: 'title', badge: 'badge', hl: 'highlight', link: 'link', sub: 'submenu', cond: 'rule', src: 'productsShown',
    n: 'number', img: 'image', alt: 'alt', kicker: 'kicker', cta: 'button', w: 'width', root: 'category',
    depth: 'levels', sort: 'order', ov: 'overrides', links: 'linkList', attr: 'attribute', cat: 'category', show: 'look',
    viewAll: 'all', count: 'counts', dev: 'devices', hideEmpty: 'empty', max: 'limit', ident: 'block', css: 'css', ic: 'icon', ds: 'ownDesign',
}));
const sources = new Map(Object.entries({ new: 'newest', sale: 'sale', best: 'best' }));
const menus = new Map(Object.entries({ none: 'none', drop: 'dropdown', mega: 'panel', tabs: 'tabs' }));
/** Kinds called by what they are; the groups are too, unless they have a title. */
const unnamed = ['banner', 'col'];
const groups = ['cats', 'cms', 'links', 'products', 'filter'];
const plain = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : '';

/** What a part's own design shows beside its title. */
const markOf = (design: StoredValue) => {
    const mark = isFields(design) ? design['ic'] : undefined;
    return isFields(mark) ? mark : null;
};
const iconSets = (kind: KindDescription | undefined) => kind?.designFields?.find(one => one.name === 'ic')
    ?.fields.find(one => one.name === 'set')?.choices ?? [];

/**
 * The change of a part's own design as what it shows beside its title, in words, and the rest of the design, which is
 * only named. Where the mark stands belongs to the rest, unless the mark is new or gone.
 */
function designChanges(change: FieldChange, kind: KindDescription | undefined, { t }: Translator): FieldChange[] {
    const { before, after } = change;
    const [was, is] = [markOf(before), markOf(after)];
    const said = (mark: typeof is) => {
        if (mark?.['k'] === 'img') return plain(mark['v']).split('/').at(-1) ?? '';
        const icon = plain(mark?.['v']).replaceAll(/[_-]+/g, ' ');
        const set = iconSets(kind).find(one => one.value === mark?.['set'])?.label;
        return set ? t('change.iconOfSet', icon, set) : icon;
    };
    const shows = (mark: typeof is) => JSON.stringify([mark?.['k'], mark?.['v'], mark?.['set']]);
    const rest = (design: StoredValue) => JSON.stringify([
        was && is ? markOf(design)?.['pos'] : null,
        Object.entries(isFields(design) ? design : {}).filter(([key]) => key !== 'ic'),
    ]);
    const field = [was, is].some(mark => mark?.['k'] === 'icon') ? 'ic' : 'img';
    const mark = shows(was) === shows(is) ? [] : [{ field, before: said(was), after: said(is) }];
    return mark.length && rest(before) === rest(after) ? mark : [...mark, change];
}

function index(tree: Tree) {
    const parts = new Map<string, { part: Part; top: Part }>();
    const visit = (part: Part, top: Part) => {
        parts.set(part.id, { part, top });
        for (const child of part.children) visit(child, top);
    };
    for (const top of tree.parts) visit(top, top);
    return parts;
}

function descriptions(context: ChangeContext) {
    const { words: { t }, storeCode, parts } = context;
    const translated = (value: unknown) => isFields(value) ? plain(value[storeCode]) || plain(value['*']) : plain(value);
    const say = (value: StoredValue | undefined) => {
        const rule = readRule(value);
        return rule && ruleSentence(rule, context.vocabulary ?? NO_VOCABULARY, context.sentence ?? {
            get and() { return t('editor.rule.and'); }, get or() { return t('editor.rule.or'); }, day: day => day,
        });
    };
    const reference = (value: StoredValue | undefined, linked: LinkedThings) => {
        if (!isFields(value)) return '';
        if (value['k'] === 'none') return t('change.noLink');
        return linked(value)?.name || plain(value['u']) || plain(value['id']);
    };
    const titleOf = (part: Part) => {
        const kind = parts.find(one => one.code === part.kind);
        return { kind, title: kind && titleFieldOf(kind) };
    };
    const typed = (part: Part) => translated(part.values[titleOf(part).title?.name ?? 't']);
    const name = (part: Part, linked: LinkedThings): string => {
        const { kind, title } = titleOf(part);
        if (unnamed.includes(part.kind)) return t('change.' + part.kind);
        const own = typed(part);
        if (own) return own;
        if (part.kind === 'cats') return t('change.cats', reference(part.values['root'], linked) || t('change.catalogue'));
        if (groups.includes(part.kind)) return t('change.' + part.kind);
        return reference(part.values[title?.fallbackField || 'link'], linked) || kind?.label || part.id;
    };
    const quoted = (title: string) => t('change.brief.quoted', title);
    const called = (part: Part, linked: LinkedThings) => (unnamed.includes(part.kind)
        || (groups.includes(part.kind) && !typed(part)) ? name(part, linked) : quoted(name(part, linked)));
    const titled = (value: StoredValue, linked: LinkedThings, link?: StoredValue) => {
        const title = translated(value) || reference(link, linked);
        return title ? quoted(title) : '';
    };
    const valueOf = (value: StoredValue, field: string, linked: LinkedThings, link?: StoredValue): string => {
        const formats = new Map<string, () => string>([
            ['t', () => '“' + (translated(value) || reference(link, linked)) + '”'],
            ['link', () => reference(value, linked)],
            ['img', () => isFields(value) ? plain(value['name'] ?? value['file']).split('/').at(-1) ?? '' : plain(value)],
            ['alt', () => ''],
            ['src', () => sources.has(plain(value)) ? t('change.' + sources.get(plain(value))) : reference(value, linked)],
            ['sub', () => menus.has(plain(value)) ? t('change.' + menus.get(plain(value))) : plain(value)],
            ['cond', () => say(value) || t('change.always')],
        ]);
        if (['hl', 'viewAll', 'count', 'hideEmpty'].includes(field)) return t(value ? 'change.on' : 'change.off');
        return formats.get(field)?.() ?? plain(value);
    };
    const details = (fields: readonly FieldChange[], part?: Part, previous?: Part) => {
        const link = fields.find(one => one.field === 'link');
        const kind = parts.find(one => one.code === part?.kind);
        const said = fields.flatMap(one => one.field === 'ds' ? designChanges(one, kind, context.words) : [one]);
        const shown = said.sort((a, b) => priority(a) - priority(b)).slice(0, 3).map(({ field, before, after }) => {
            const code = labels.get(field);
            const label = code ? t('change.' + code) : kind?.fields.find(one => one.name === field)?.label ?? field;
            const a = valueOf(before, field, context.before?.linked ?? context.after.linked,
                link ? link.before : (previous ?? part)?.values['link']);
            const b = valueOf(after, field, context.after.linked, link ? link.after : part?.values['link']);
            if (!a && !b) return label;
            return label + ': ' + (a && b && a !== b ? a + ' → ' + b : b || t('change.gone'));
        });
        if (said.length > 3) shown.push(t('change.more', said.length - 3));
        return shown.length ? shown.join('; ') + '.' : '';
    };
    return { say, name, details, called, titled };
}

export function changesInWords(changes: Changes, context: ChangeContext): ChangeRow[] {
    const { t } = context.words;
    const before = index(context.before?.tree ?? context.after.tree);
    const after = index(context.after.tree);
    const { name, say, details } = descriptions(context);
    const rows = changes.tree.map(({ kind, partId, holderId, position, fields }): ChangeRow => {
        const side = kind === 'removed' ? before : after;
        const linked = kind === 'removed' && context.before ? context.before.linked : context.after.linked;
        const part = side.get(partId)?.part;
        const top = side.get(partId)?.top ?? side.get(holderId)?.top;
        const label = part ? name(part, linked) : partId;
        const parent = holderId && top ? name(top, linked) : '';
        const titles: Record<Kind, () => string> = {
            added: () => parent ? t('change.inside', label, parent) : t('change.added', label),
            removed: () => parent ? t('change.removedIn', label, parent) : t('change.removed', label),
            moved: () => parent ? t('change.movedIn', label, position + 1, parent)
                : position ? t('change.moved', label, position + 1) : t('change.front', label),
            changed: () => parent ? t('change.changedIn', label, parent) : t('change.changed', label),
        };
        const rule = kind === 'added' && say(part?.values['cond']);
        return { kind, title: titles[kind](), detail: rule ? t('change.shown', rule) : details(fields, part, before.get(partId)?.part) };
    });
    for (const field of changes.design) rows.push({ kind: 'changed', title: t('change.design'), detail: designChangeInWords(field, t) });
    if (context.placementChanged) rows.push({ kind: 'changed', title: t('editor.publish.placement'), detail: '' });
    return rows;
}

const kept = ['==', '()'];
const refused = ['!=', '!()'];

/** The customer groups a rule shows a part to or hides it from, when that is all the rule says. */
function audienceOf(value: StoredValue | undefined, { field }: Audience) {
    const rule = readRule(value);
    const [only, ...others] = rule ? countingNodes(rule) : [];
    if (only?.kind !== 'condition' || others.length || only.field !== field) return null;
    if (!kept.includes(only.operator) && !refused.includes(only.operator)) return null;
    const ids = only.value.split(',').map(id => id.trim()).filter(Boolean).sort();
    return { ids, hides: refused.includes(only.operator), key: ids.join() };
}

/** What changed in a few words each, for one sentence that lists them: “Repairs” under About. */
export function changesInBrief(changes: Changes, context: BriefContext): string[] {
    const { words: { t, list }, audience } = context;
    const before = index(context.before?.tree ?? context.after.tree);
    const after = index(context.after.tree);
    const was = context.before?.linked ?? context.after.linked;
    const { name, called, titled } = descriptions(context);
    let mentioned = '';
    const seenBy = (label: string, rule: StoredValue | undefined): string => {
        if (!readRule(rule)) return t('change.brief.everyone', label);
        const who = audienceOf(rule, audience);
        const guests = who?.key === audience.guest;
        if (!who || (!guests && who.ids.includes(audience.guest))) return t('change.brief.rule', label);
        const again = who.hides && who.key === mentioned;
        mentioned = who.key;
        if (again) return t('change.brief.them', label);
        if (guests) return t(who.hides ? 'change.brief.hiddenGuests' : 'change.brief.forGuests', label);
        return t(who.hides ? 'change.brief.hidden' : 'change.brief.for', label,
            list(who.ids.map(id => audience.names.get(id) ?? id)));
    };
    const pieces = changes.tree.map(({ kind, partId, holderId, position, fields }) => {
        const side = kind === 'removed' ? before : after;
        const linked = kind === 'removed' ? was : context.after.linked;
        const part = side.get(partId)?.part;
        const top = side.get(partId)?.top ?? side.get(holderId)?.top;
        const label = part ? called(part, linked) : t('change.brief.quoted', partId);
        const under = () => (holderId && top ? t('change.brief.under', label, name(top, linked)) : null);
        const field = (code: string) => fields.find(one => one.field === code);
        const says: Record<Kind, () => string> = {
            added: () => (readRule(part?.values['cond']) ? seenBy(label, part?.values['cond'])
                : under() ?? t('change.brief.bar', label)),
            removed: () => t('change.brief.removed', label),
            moved: () => under() ?? (position ? t('change.brief.moved', label, position + 1) : t('change.brief.front', label)),
            changed: () => {
                const rule = field('cond');
                if (rule) return seenBy(label, rule.after);
                const title = field('t');
                const link = field('link');
                const from = title && titled(title.before, was, link ? link.before : before.get(partId)?.part.values['link']);
                const to = title && titled(title.after, context.after.linked, part?.values['link']);
                return from && to && from !== to ? t('change.brief.renamed', from, to) : t('change.brief.changed', label);
            },
        };
        return says[kind]();
    });
    if (changes.design.length) pieces.push(t('change.brief.design'));
    if (context.placementChanged) pieces.push(t('change.brief.placement'));
    return pieces;
}
