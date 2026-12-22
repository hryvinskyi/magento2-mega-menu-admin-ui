/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { it } from 'node:test';
import { editorData, editorDocument, editorPhrases } from '../../../test/editor-document-fixtures.ts';
import { editorDescriptions, treeOf } from '../../../test/editor-fixtures.ts';
import { condition, group } from '../../../test/rule-fixtures.ts';
import { NO_VOCABULARY } from '../display-rule.ts';
import { parseEditorDocument } from '../../adapters/editor-document.ts';
import { DEFAULT_DESIGN } from '../menu-design.ts';
import type { TextMeasure } from './bar.ts';

const facts = parseEditorDocument(editorDocument(editorData(), editorPhrases())).data;
const groups = [
    { group: 0, leftOut: [{ part: 'extra', reason: 'rule' }] },
    { group: 2, leftOut: [] },
] satisfies import('./bar.ts').StoreBar['groups'];
const bars = [1, 2].map(storeId => ({ storeId, groups }));
const { parts } = treeOf({ v: 1, kids: [
    { k: 'item', id: 'first', t: { '*': 'A', de: 'Lang' } },
    { k: 'item', id: 'extra', t: { '*': 'B' } },
    { k: 'item', id: 'hidden', t: { '*': 'Hidden' }, hide: { standard: { m: true } } },
] });

it('fits at the measured content edge, wraps a pixel over and never borrows room from another store', async () => {
    const { barWidths } = await import('./bar.ts');
    const measure: TextMeasure = (_, title) => ({ A: 561, B: 10, LANG: 685 }[title] ?? 1000);
    const results = barWidths({ ...facts, parts, bars, design: DEFAULT_DESIGN, measure,
        drawn: { storeId: 1, barRoom: { viewport: 768, width: 600 } } });
    assert.deepEqual(results.map(r => [r.storeId, r.group, r.width, r.room, r.wraps]), [
        [1, 0, 562, 600, false], [1, 2, 601, 600, true],
        [2, 0, 689, 728, false], [2, 2, 728, 728, false],
    ]);
    assert.equal(barWidths({ ...facts, parts, bars, design: DEFAULT_DESIGN, measure,
        drawn: { storeId: 1, barRoom: { viewport: 768, width: 601 } } })[1]?.wraps, false);
});

it('a wider draw cannot replace the first breakpoint, even if it reports less room', async () => {
    const { barWidths } = await import('./bar.ts');
    const results = barWidths({ ...facts, parts, bars, design: DEFAULT_DESIGN, measure: () => 300,
        drawn: { storeId: 1, barRoom: { viewport: 1024, width: 200 } } });
    assert.equal(results[0]?.room, 728);
});

it('measures typed titles, badge, padding, outside mark and hover or click controls at the chosen breakpoint', async () => {
    const { barWidths } = await import('./bar.ts');
    const tops = treeOf({ v: 1, kids: [
        { k: 'item', id: 'one', sub: 'mega', t: { '*': 'One' }, badge: 'NEW', ds: { px: 4 } },
        { k: 'item', id: 'two', link: { k: 'url', u: 'https://other.test/' }, t: { '*': 'Two' } },
    ] }).parts;
    const measure: TextMeasure = (family, text, size, weight) => {
        assert.equal(family.fontFamily, 'Example');
        if (text === 'NEW') {
            assert.deepEqual([size, weight], [10, 700]);
            return 15;
        }
        assert.deepEqual([size, weight], [14, 600]);
        return { One: 25, Two: 26, '↗': 9, '▾': 7 }[text] ?? 999;
    };
    const run = (trigger: 'hover' | 'click') => barWidths({ ...facts, parts: tops, bars, measure,
        design: { ...DEFAULT_DESIGN, from: { standard: 'xl' }, caps: false, trigger }, drawn: { storeId: 1 } })[0];
    assert.equal(run('hover')?.room, 1240);
    assert.equal(run('hover')?.width, 160);
    assert.equal(run('click')?.width, 149);
});

it('allows for an icon, boxed padding and the typography of a title with its own design', async () => {
    const { barWidths } = await import('./bar.ts');
    const ds = { bg: '#333333', fs: 18, fw: 700, tt: 'typed', ic: { k: 'icon', v: 'star' } };
    const custom = treeOf({ v: 1, kids: [{ id: 'tea', k: 'item', t: { '*': 'Tea' }, ds }] });
    const rows = barWidths({ ...facts, parts: custom.parts, bars, design: DEFAULT_DESIGN,
        measure: (_, title, size, weight) => title === 'Tea' && size === 18 && weight === 700 ? 40 : 0,
        drawn: { storeId: 1 } });
    assert.equal(rows[0]?.width, 90);
});

it('a catalogue group contributes each category title and its intervening gap', async () => {
    const { barWidths } = await import('./bar.ts');
    const categories = [4, 5].map(id => ({ id, parentId: 2, name: 'Tea', active: true, ownName: false, tabEligible: true, included: true, products: 1, level: 1 }));
    const rows = barWidths({ ...facts, parts: treeOf({ v: 1, kids: [{ id: 'tea', k: 'cats', root: { k: 'root' } }] }).parts,
        bars, design: DEFAULT_DESIGN, measure: (_, title) => title === 'TEA' ? 20 : 100,
        catalogues: new Map([[1, { categories, pages: [] }]]), drawn: { storeId: 1 } });
    assert.equal(rows[0]?.width, 74);
});

it('flags the accent and only one failure per part against the panel, column and hover backgrounds', async () => {
    const { colourChecks } = await import('./colours.ts');
    const tree = treeOf({ v: 1, kids: [
        { k: 'item', id: 'sale', hl: true, ds: { panel: { bg: '#111111' } }, kids: [
            { k: 'col', id: 'left', kids: [{ k: 'links', id: 'dark', ds: { h: { c: '#111111' }, l: { ch: '#222222' } } }] },
            { k: 'col', id: 'right', ds: { bg: '#ffffff' }, kids: [
                { k: 'links', id: 'readable', ds: { l: { c: '#111111' } } },
                { k: 'item', id: 'hover', ds: { c: '#111111', ch: '#111111', bgh: '#222222' } },
            ] },
        ] },
    ] });
    const findings = colourChecks(tree.parts, { ...DEFAULT_DESIGN, hl: '#ffffff' }, facts.families);
    assert.deepEqual(findings.map(f => [f.code, f.tone, f.partId]), [
        ['accent', 'error', 'sale'], ['own', 'error', 'dark'], ['own', 'error', 'hover'],
    ]);
});

it('checks retained title and accent ink on hover and chooses the more legible automatic ink', async () => {
    const { colourChecks } = await import('./colours.ts');
    const tree = treeOf({ v: 1, kids: [
        { k: 'item', id: 'black', ds: { c: '#000000', bg: '#ffffff', bgh: '#000000' } },
        { k: 'item', id: 'sale', hl: true, ds: { bgh: '#000000' } },
        { k: 'item', id: 'white', ds: { bg: '#ffffff', bgh: '#000000' } },
        { k: 'item', id: 'auto', ds: { bgh: '#808080' } },
    ] });
    const findings = colourChecks(tree.parts, { ...DEFAULT_DESIGN, hl: '#000000' }, facts.families);
    assert.deepEqual(findings.map(f => [f.code, f.partId, f.facts.ratio.toFixed(1)]), [
        ['accent', 'sale', '1.0'], ['own', 'black', '1.0'], ['own', 'auto', '3.9'],
    ]);
});

it('reports the lowest passing ratio and counts each custom colour once', async () => {
    const { colourChecks } = await import('./colours.ts');
    const tree = treeOf({ v: 1, kids: [{ k: 'item', id: 'a', ds: { c: '#000000', ch: '#333333' } }] });
    const findings = colourChecks(tree.parts, DEFAULT_DESIGN, facts.families);
    assert.deepEqual(findings.map(f => [f.tone, f.facts.count, f.facts.ratio?.toFixed(1)]), [['ok', 2, '12.6']]);
});

it('cannot rule out a page match while the field vocabulary is unavailable', async () => {
    const { ruledParts, ruleChecks } = await import('./rules.ts');
    const tree = treeOf({ v: 1, kids: [
        { id: 'offer', k: 'item', cond: group('all', condition('page_type', '==', 'category')) },
    ] });
    const rules = ruledParts(tree.parts, editorDescriptions(), NO_VOCABULARY);
    const home = { stretches: [{ from: '2026-01-01', to: null }], rows: [{ groupId: 1, name: 'General', shown: [false] }] };
    const findings = ruleChecks(rules.map(rule => ({ ...rule, home, others: [] })), '2026-12-10');
    assert.deepEqual(findings.map(f => f.code), ['rules']);
});

it('does not infer an impossible rule from an empty visitor sample', async () => {
    const { ruleChecks } = await import('./rules.ts');
    const home = { stretches: [{ from: '2026-01-01', to: null }], rows: [] };
    const findings = ruleChecks([{ partId: 'draft', home, others: [] }], '2026-12-10');
    assert.deepEqual(findings.map(f => f.code), ['rules']);
});

it('counts home variants and only declares impossibility for complete visits across groups and days', async () => {
    const { ruleChecks } = await import('./rules.ts');
    const answer = (second: boolean, later = false) => ({
        stretches: [{ from: '2026-01-01', to: '2026-12-10' }, { from: '2026-12-11', to: null }],
        rows: [0, 1, 2].map(groupId => ({ groupId, name: String(groupId), shown: [groupId > 0 && second, later] })),
    });
    const readings = [
        { partId: 'impossible', home: answer(false), others: [] },
        { partId: 'unlistedCategory', paged: true, home: answer(false), others: [answer(false)] },
        { partId: 'paged', home: answer(false), others: [answer(true)] },
        { partId: 'later', home: answer(false, true), others: [] },
        { partId: 'trade', home: answer(true), others: [] },
    ];
    const findings = ruleChecks(readings, '2026-12-10');
    assert.deepEqual(findings.map(f => [f.code, f.partId]), [['never', 'impossible'], ['rules', null]]);
    assert.equal(findings[1]?.facts.variants, 2);
    assert.equal(findings[1]?.facts.count, 5);
});
