import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { StoredValue } from './stored-values.ts';
import { parseTree } from './tree-document.ts';

const catalogue = { id: 'all', k: 'cats', root: { k: 'root' }, rest: true, depth: 2, sort: 'pos', hideEmpty: true };
const item = { id: 'a', k: 'item', t: { '*': 'Bags' } };
const treeOf = (kids: StoredValue[]) => {
    const read = parseTree({ v: 1, kids });
    assert.ok(read.ok);
    return read.tree;
};

for (const [rule, kids, counted, said] of [
    ['the catalogue as the theme shows it is counted by its top-level categories', [catalogue], 6,
        { key: 'schedule.initial', count: 6 }],
    ['a catalogue the shop cannot count is not given a number', [catalogue], null, null],
    ['entries put in by hand are counted as the bar holds them', [item, { ...item, id: 'b' }], 6,
        { key: 'schedule.initialOwn', count: 2 }],
    ['a group that fills itself makes the number of entries unknown', [item, catalogue], 6, null],
    ['a catalogue shown otherwise than the theme does is not said to be the theme’s', [{ ...catalogue, depth: 1 }], 6, null],
    ['nor is one with a category renamed or hidden', [{ ...catalogue, ov: { 5: { hide: true } } }], 6, null],
    ['an empty bar has nothing to count', [], 6, null],
] as const) {
    it('says what a first publish makes live: ' + rule, async () => {
        const { firstPublish } = await import('./publication.ts');
        assert.deepEqual(firstPublish(treeOf([...kids]), counted), said);
    });
}

for (const [stores, campaigns, key, args] of [
    [['English'], [], 'editor.publish.published', ['English']],
    [['English', 'Deutsch'], ['Black Friday'], 'editor.publish.publishedWithOne', ['English+Deutsch', 'Black Friday']],
    [['English'], ['Black Friday', 'Christmas'], 'editor.publish.publishedWithBoth', ['English']],
    [['English'], ['One', 'Two', 'Three'], 'editor.publish.publishedWithAll', ['English', 3]],
    [[], ['One'], 'editor.publish.publishedNowhere', []],
] as const) {
    it('names what a publish reached: ' + stores.length + ' store views and ' + campaigns.length + ' campaigns', async () => {
        const { publishedMessage } = await import('./publication.ts');
        assert.deepEqual(publishedMessage(stores, campaigns, names => names.join('+')), { key, args });
    });
}

for (const [rule, tree, headers, shown] of [
    ['a menu shown where a widget names it changes none', 'manual', [], 'none'],
    ['a menu that already holds its headers has nothing to say of them', 'header', [], 'kept'],
    ['a menu that takes one names it', 'header', [{ storeId: 1, heldBy: null }], 'taken'],
] as const) {
    it('tells of the headers a publish changes: ' + rule, async () => {
        const { headersChange } = await import('./publication.ts');
        assert.equal(headersChange(tree, headers), shown);
    });
}
