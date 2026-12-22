import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createTranslator } from '@hryvinskyi/admin-ui';
import { treeOf } from '../test/editor-fixtures.ts';
import { designedDescriptions } from '../test/own-design-fixtures.ts';

const phrases = new Map(Object.entries({
    added: 'Added %1 to the bar', inside: 'Added %1 in %2', removed: 'Removed %1 from the bar',
    removedIn: 'Removed %1 from %2', front: 'Moved %1 to the front of the bar',
    moved: 'Moved %1 to place %2 in the bar', changed: 'Changed %1', changedIn: 'Changed %1 in %2',
    shown: 'Shown only when %1.', banner: 'the banner', col: 'a column',
    title: 'title', badge: 'badge', image: 'image', highlight: 'highlight', more: 'and %1 more',
    on: 'on', off: 'off', gone: 'removed', rule: 'display rule', always: 'always shown',
    design: 'Design', link: 'link', alt: 'alternative text', icon: 'icon', iconOfSet: '%1 (%2)', ownDesign: 'its own design',
}).map(([key, value]): [string, string] => ['change.' + key, value]).concat([
    ['editor.design.align', 'Alignment'], ['editor.design.alignLeft', 'Left'], ['editor.design.alignCenter', 'Centred'],
]));
const words = createTranslator({ locale: 'en_GB', phrases, onMissing: key => assert.fail(key) });
const condition = { conditions: [{ type: 'Group', operator: 'is', value: 'Trade' }] };
const before = treeOf({ v: 1, kids: [
    { id: 'old', k: 'item', link: { k: 'cat', id: 8 } },
    { id: 'a', k: 'item', t: { '*': 'Bags' }, kids: [{ id: 'c', k: 'col' }] },
] });
const after = treeOf({ v: 1, kids: [
    { id: 'a', k: 'item', t: { '*': 'Bags', de: 'Taschen' }, kids: [{ id: 'b', k: 'banner', cond: condition }] },
    { id: 'new', k: 'item', link: { k: 'cat', id: 8 } },
] });
const label = (name: string) => () => ({ name, address: null, products: null });
const context = { before: { tree: before, linked: label('Gifts') }, after: { tree: after, linked: label('Sale') },
    storeCode: 'de', parts: [], words };
const field = (field: string, before: unknown, after: unknown) => ({ field, before, after });
const change = (kind: string, partId: string, holderId = '', position = 0, fields: unknown[] = []) =>
    ({ kind, partId, holderId, position, fields });
const three = [
    field('hl', 'false', 'true'), field('badge', '"Hot"', null),
    field('t', '{"*":"Bags"}', '{"de":"Taschen"}'),
];

for (const [rule, tree, title, detail] of [
    ['adds a linked top', [change('added', 'new')], 'Added Sale to the bar', ''],
    ['names a nested addition and its condition', [change('added', 'b', 'a')], 'Added the banner in Taschen', 'Shown only when Group is Trade.'],
    ['uses the old linked name on removal', [change('removed', 'old')], 'Removed Gifts from the bar', ''],
    ['names the old holder of a removed column', [change('removed', 'c', 'a')], 'Removed a column from Bags', ''],
    ['names the front position', [change('moved', 'a')], 'Moved Taschen to the front of the bar', ''],
    ['numbers later places from one', [change('moved', 'new', '', 1)], 'Moved Sale to place 2 in the bar', ''],
    ['orders and decodes three fields', [change('changed', 'a', '', 0, three)], 'Changed Taschen',
        'title: “Bags” → “Taschen”; badge: removed; highlight: off → on.'],
    ['words a removed rule inside a panel', [change('changed', 'b', 'a', 0, [field('cond', JSON.stringify(condition), null)])],
        'Changed the banner in Taschen', 'display rule: Group is Trade → always shown.'],
] as const) {
    it(rule, async () => {
        const { changesInWords, readChanges } = await import('./changes-in-words.ts');
        const rows = changesInWords(readChanges({ tree, design: [] }, '$'), context);
        assert.deepEqual(rows.map(row => [row.title, row.detail]), [[title, detail]]);
    });
}

it('keeps a move separate from the three-field summary that follows it', async () => {
    const { readChanges, changesInWords } = await import('./changes-in-words.ts');
    const tree = [change('moved', 'a'), change('changed', 'a', '', 0, [
        ...three, field('img', null, '{"file":"folder/autumn.jpg"}'), field('alt', null, '"text"'),
    ])];
    assert.deepEqual(changesInWords(readChanges({ tree, design: [] }, '$'), context), [
        { kind: 'moved', title: 'Moved Taschen to the front of the bar', detail: '' },
        { kind: 'changed', title: 'Changed Taschen',
            detail: 'title: “Bags” → “Taschen”; image: autumn.jpg; badge: removed; and 2 more.' },
    ]);
});

for (const [rule, was, is, detail] of [
    ['an icon by its name and the set it was chosen from', { ic: { k: 'icon', v: 'local_offer' } },
        { ic: { k: 'icon', v: 'house-2', set: 'lines' } }, 'icon: local offer → house 2 (Line icons).'],
    ['a picture by the name of its file', null, { ic: { k: 'img', v: 'wysiwyg/menu/sale.jpg' } }, 'image: sale.jpg.'],
    ['a move of the same icon, and everything else, as its own design', { ic: { k: 'icon', v: 'star' } },
        { bg: '#112233', ic: { k: 'icon', v: 'star', pos: 'above' } }, 'its own design.'],
    ['only the icon taken out of a design that stays', { ic: { k: 'icon', v: 'star' }, px: 8 }, { px: 8 }, 'icon: removed.'],
    ['an icon taken out beside another change', { ic: { k: 'icon', v: 'star' }, px: 8 }, { px: 12 },
        'icon: removed; its own design.'],
] as const) {
    it('says in a part’s own design ' + rule, async () => {
        const { changesInWords, readChanges } = await import('./changes-in-words.ts');
        const { partKind } = await import('./domain/kind-descriptions.ts');
        const item = partKind(designedDescriptions(), 'item');
        const tree = [change('changed', 'a', '', 0, [field('ds', was && JSON.stringify(was), JSON.stringify(is))])];
        const rows = changesInWords(readChanges({ tree, design: [] }, '$'), { ...context, parts: item ? [item] : [] });
        assert.deepEqual(rows.map(row => row.detail), [detail]);
    });
}

it('reads Design values as stored JSON and refuses broken JSON at its field', async () => {
    const { readChanges, changesInWords } = await import('./changes-in-words.ts');
    const read = (to: string) => readChanges({ tree: [], design: [field('align', '"left"', to)] }, '$');
    assert.equal(changesInWords(read('"center"'), context)[0]?.detail, 'Alignment: Left → Centred.');
    assert.throws(() => read('{'), /design.*\[0\].*after/);
});

const brief = new Map([...phrases, ...Object.entries({
    quoted: '“%1”', for: '%1 for %2 customers', forGuests: '%1 for visitors who are not signed in',
    hidden: '%1 hidden from %2 customers', hiddenGuests: '%1 hidden from visitors who are not signed in',
    them: '%1 hidden from them', everyone: '%1 for everyone', rule: '%1 with another display rule', under: '%1 under %2',
    bar: '%1 in the bar', front: '%1 moved to the front', moved: '%1 moved to place %2', removed: '%1 taken out',
    renamed: '%1 renamed %2', changed: '%1 changed', design: 'the Design', placement: 'where it shows',
}).map(([key, value]) => ['change.brief.' + key, value] as const)]);
const group = (operator: string, value: string) =>
    ({ aggregator: 'all', conditions: [{ type: 'customer_group', operator, value }] });
const audience = { field: 'customer_group', guest: '0', names: new Map([['0', 'NOT LOGGED IN'], ['3', 'trade'], ['4', 'gold']]) };
const briefTree = treeOf({ v: 1, kids: [
    { id: 'portal', k: 'item', t: { '*': 'Trade portal' }, cond: group('()', '3') },
    { id: 'cards', k: 'item', t: { '*': 'Gift cards' }, cond: group('!()', '3') },
    { id: 'about', k: 'item', t: { '*': 'About' }, kids: [{ id: 'repairs', k: 'item', t: { '*': 'Repairs' } }] },
    { id: 'club', k: 'item', t: { '*': 'Club' }, cond: group('==', '0') },
    { id: 'spring', k: 'item', t: { '*': 'Spring' }, cond: { conditions: [{ type: 'date', operator: '>=', value: '2027-03-01' }] } },
] });

it('says a draft in short pieces: who sees an item, where it went and what it is called now', async () => {
    const { changesInBrief, readChanges } = await import('./changes-in-words.ts');
    const say = (tree: unknown[], design: unknown[] = [], placementChanged = false) =>
        changesInBrief(readChanges({ tree, design }, '$'), {
            after: { tree: briefTree, linked: () => null }, before: { tree: before, linked: label('Gifts') },
            storeCode: 'de', parts: [], placementChanged, audience,
            words: createTranslator({ locale: 'en_GB', phrases: brief, onMissing: key => assert.fail(key) }),
        });
    const cond = (id: string, after: unknown, from: unknown = null) =>
        change('changed', id, '', 0, [field('cond', from && JSON.stringify(from), after && JSON.stringify(after))]);
    assert.deepEqual(say([change('added', 'portal'), cond('cards', group('!()', '3')), change('moved', 'repairs', 'about')]),
        ['“Trade portal” for trade customers', '“Gift cards” hidden from them', '“Repairs” under About']);
    assert.deepEqual(say([cond('cards', group('!()', '3, 4')), change('added', 'club'), cond('club', group('!=', '0')),
        cond('portal', null, group('()', '3')), change('added', 'spring'), cond('portal', group('()', '0,3'))]), [
        '“Gift cards” hidden from trade and gold customers', '“Club” for visitors who are not signed in',
        '“Club” hidden from them', '“Trade portal” for everyone', '“Spring” with another display rule',
        '“Trade portal” with another display rule',
    ]);
    assert.deepEqual(say([change('removed', 'old'), change('moved', 'about'), change('moved', 'about', '', 2),
        change('changed', 'about', '', 0, [field('t', '{"*":"Info"}', '{"*":"About"}')]),
        change('changed', 'about', '', 0, [field('hl', 'false', 'true')])], [field('align', '"left"', '"center"')], true), [
        '“Gifts” taken out', '“About” moved to the front', '“About” moved to place 3', '“Info” renamed “About”',
        '“About” changed', 'the Design', 'where it shows',
    ]);
});
