/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { drawn, partsHidden } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { describedField, describedItem, describedKind, describedLinks, editorData } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, testPage } from '../../test/editor-harness.tsx';
import { connectFrame } from '../../test/frame-channel.ts';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import type { CheckReader, ServerReport } from '../application/checks.ts';

afterEach(cleanup);
const { t } = testPage().translator;
const settle = () => act(async () => { await setImmediate(); });
const report: ServerReport = {
    findings: [
        { code: 'keyboard_openers', tone: 'ok', partId: null, storeId: null, facts: { items: 1 } },
        { code: 'untranslated_titles', tone: 'warn', partId: null, storeId: 2, facts: { titles: 1 } },
        { code: 'picture_without_alt', tone: 'error', partId: 'banner', storeId: null, facts: {} },
        { code: 'switched_off', tone: 'warn', partId: 'gear', storeId: null, facts: { kind: 'cms', place: 'link' } },
        { code: 'picture_weight', tone: 'warn', partId: 'bags', storeId: null, facts: { kb: 300, pictures: 2, per: 'panel' } },
    ],
    bars: [
        { storeId: 1, groups: [0, 1].map(group => ({ group, leftOut: [{ part: 'gear', reason: 'nothing_to_show' }] })) },
        { storeId: 2, groups: [{ group: 2, leftOut: [{ part: 'gear', reason: 'rule' }] }] },
    ],
};
async function editor(read: CheckReader['read'] = async () => report, address?: string) {
    const keeps: (string | null)[] = [];
    const visits: number[] = [];
    const view = drawEditor(editorData({
        previews: [1, 2].map(storeId => ({ storeId, address: 'https://shop.test/' + storeId })),
        partKinds: [describedItem(), describedLinks(), describedKind({ code: 'link', label: 'Link' }),
            describedKind({ code: 'banner', label: 'Banner', fields: [
                describedField({ name: 'alt', type: 'titles', label: 'Alternative text' }),
            ] })],
    }), {
        catalogue: { of: async () => ({ categories: [], pages: [], blocks: [], attributes: [], categoryLink: '' }) },
        keeping: { keep: async (_, replacing) => ({ token: String(keeps.push(replacing)) }) },
        checking: { read, fonts: async () => ({ missing: new Set(), measure: (_, text) => text === 'TASCHEN' ? 800 : 50 }) },
        addressing: { addressOf: async ask => { visits.push(ask.groupId); return 'https://shop.test/signed'; } },
    });
    await view.read(treeOf({ v: 1, kids: [
        { id: 'bags', k: 'item', t: { '*': 'Bags', de: 'Taschen' }, link: { k: 'none' },
            ds: { c: '#eeeeee' }, sub: 'mega', kids: [
                { id: 'banner', k: 'banner' },
                { id: 'links', k: 'links', kids: ['sells', 'empty'].map(id => ({ id, k: 'link' })) },
            ] },
        { id: 'gear', k: 'item', t: { '*': 'Gear' }, link: address ? { k: 'url', u: address } : { k: 'none' } },
    ] }));
    const frame = await connectFrame(view.container);
    const tick = (ms: number) => act(async () => view.time.advance(ms));
    await tick(1000);
    await frame.report(drawn('1', 'shown'));
    await settle();
    return { ...view, ...frame, tick, keeps, visits };
}

const check = (code: string) => {
    const row = document.querySelector('[data-mm-check="' + code + '"]');
    assert.ok(row, 'a finding for ' + code);
    return row;
};
const follow = (code: string) => {
    const button = check(code).querySelector('button');
    assert.ok(button, 'a way to fix ' + code);
    fireEvent.click(button);
};

it('shows only the selected address answer until the address is edited', async () => {
    const url = 'https://shop.test/gear';
    const failure = (partId: string, address: string, status: number): ServerReport['findings'][number] => ({
        code: 'outside_address', tone: 'error', partId, storeId: null,
        facts: { url: address, outcome: 'dead', checkedAt: { at: '2026-11-18 02:10:00', date: '18 Nov', day: 'Wed 18 Nov', time: '03:10' }, status },
    });
    await editor(async () => ({ ...report, findings: [
        failure('bags', url, 410), failure('gear', url + '/', 403), failure('gear', url, 404),
    ] }), url);
    fireEvent.click(screen.getByRole('treeitem', { name: /Gear/ }));
    const address = screen.getByRole('textbox', { name: t('editor.form.address') });
    const inspector = () => document.querySelector('.mega-menu-inspector')?.textContent ?? '';
    assert.match(screen.getByRole('alert').textContent, /editor\.form\.answered 404 18 Nov 03:10/);
    assert.equal(address.getAttribute('aria-invalid'), 'true');
    fireEvent.input(address, { target: { value: url + '?new' } });
    assert.match(inspector(), /editor\.form\.nightly/);
    assert.doesNotMatch(inspector(), /03:10/);
    assert.notEqual(address.getAttribute('aria-invalid'), 'true');
});

it('summarises failures until expanded and keeps the repair action in reach', async () => {
    await editor();
    fireEvent.click(screen.getByRole('button', { name: t('editor.publish.open') }));
    const dialog = screen.getByRole('dialog');
    const disclosure = dialog.querySelector('summary');
    assert.ok(disclosure, 'the failure count opens the details');
    assert.match(disclosure.textContent, /schedule\.checks\./);
    assert.equal(disclosure.parentElement?.hasAttribute('open'), false);
    assert.doesNotMatch(dialog.textContent, /editor\.checks\.offPage/);
    fireEvent.click(disclosure);
    const write = [...dialog.querySelectorAll('button')].find(button => button.textContent === t('editor.checks.write'));
    assert.ok(write);
    fireEvent.click(write);
    await waitFor(() => assert.ok(document.getElementById('mega-menu-part-banner-alt')));
    assert.equal(screen.queryAllByRole('dialog').length, 0);
});

it('orders problems by severity then design order, counts only problems and marks the faulty parts', async () => {
    await editor();
    assert.deepEqual([...document.querySelectorAll('[data-mm-check]')].map(row => row.getAttribute('data-mm-check')),
        ['alt-banner', 'own-bags', 'link-gear', 'bar', 'tr-2', 'weight', 'keys']);
    assert.equal(document.querySelector('[data-mm-checks] .mega-menu-checks__count')?.textContent, '6');
    assert.ok(document.querySelector('[data-part-id="gear"] [title="' + t('editor.tree.mark.offPage') + '"]'));
});

it('says beside a link of a block why the menu leaves it out, and nothing of its kind beside the others', async () => {
    await editor(async () => ({ ...report, findings: [
        { code: 'without_products', tone: 'warn', partId: 'empty', storeId: null, facts: {} },
    ] }));
    fireEvent.click(document.querySelector('[data-part-id="links"]') ?? document.body);
    await settle();
    const told = [...document.querySelectorAll('.mega-menu-block-list li')]
        .map(row => row.textContent.includes(t('editor.tree.mark.withoutProducts')));
    assert.deepEqual(told, [false, true]);
});

it('crosses the eye of a part the visit looked at leaves out, and of none that only another group or store view misses', async () => {
    const { report } = await editor();
    const crossed = () => document.querySelector('[data-part-id="gear"] [title^="editor.rule.markHidden"]');
    const row = document.querySelector('[data-part-id="gear"]');
    assert.ok(row && !row.textContent.includes('visibility_off'));
    assert.equal(crossed(), null, 'the bars of other visits leave the part out');
    await report(partsHidden(['gear']));
    assert.ok(crossed());
    assert.equal(row.getAttribute('data-muted'), 'true');
});

it('opens the offending item, focuses the alternative text, and distinguishes part and menu design', async () => {
    await editor();
    follow('link-gear');
    assert.ok(document.getElementById('mega-menu-part-gear-t'));
    follow('own-bags');
    assert.match(document.querySelector('.mega-menu-inspector')?.textContent ?? '', /Bags/);
    follow('weight');
    assert.ok(screen.getByText(/editor.design.title/));
    follow('alt-banner');
    assert.equal(document.activeElement?.id, 'mega-menu-part-banner-alt');
});

it('shows missing titles in the named view, returning to its tree', async () => {
    await editor();
    follow('link-gear');
    follow('tr-2');
    assert.ok(screen.getByRole('treeitem', { name: /Taschen/ }));
});

it('opens the widest group in the affected view at its first bar breakpoint', async () => {
    const { visits } = await editor();
    await act(async () => follow('bar'));
    assert.equal(visits.at(-1), 2);
    assert.equal(document.querySelector('[data-mm-bp="m"]')?.getAttribute('aria-pressed'), 'true');
    assert.ok(screen.getByRole('treeitem', { name: /Taschen/ }));
});

it('keeps the last results and their marks on the screen until a changed draft has been checked', async () => {
    const answers = [Promise.resolve(report)];
    let finish: (value: ServerReport) => void = () => assert.fail('the changed draft is checked');
    const { tick, report: say } = await editor(() => answers.pop() ?? new Promise(resolve => { finish = resolve; }));
    const marked = () => document.querySelector('[data-part-id="gear"] [title="' + t('editor.tree.mark.offPage') + '"]');
    assert.ok(check('link-gear') && marked());
    fireEvent.click(within(screen.getByRole('treeitem', { name: /Gear/ })).getByRole('button', { name: /editor\.tree\.menu\.open/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: t('editor.tree.menu.moveUp') }));
    assert.ok(check('link-gear') && screen.getByText(t('editor.checks.foot')), 'nothing blinks while the draft is drawn');
    await tick(1000);
    await say(drawn('2', 'shown'));
    assert.ok(check('link-gear') && screen.getByText(t('editor.checks.foot')), 'nor while it is checked');
    await act(async () => finish({ findings: [], bars: [] }));
    await settle();
    assert.ok(document.querySelector('[data-mm-check="link-gear"]') === null, 'the check that no longer holds is gone');
    assert.ok(marked() === null, 'and its mark leaves the tree with it');
});

it('aborts a check on edit and drops its late result even when the reader ignores cancellation', async () => {
    const reads: { token: string; signal: AbortSignal; finish: (value: ServerReport) => void }[] = [];
    const { tick, report: say } = await editor((token, signal) =>
        new Promise(finish => reads.push({ token, signal, finish })));
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    const input = document.getElementById('mega-menu-part-bags-t');
    assert.ok(input);
    fireEvent.input(input, { target: { value: 'Tea' } });
    assert.ok(reads[0]?.signal.aborted);
    await tick(1000);
    await say(drawn('2', 'shown'));
    assert.equal(reads[1]?.token, '2');
    await act(async () => reads[1]?.finish(report));
    await settle();
    await act(async () => reads[0]?.finish({ findings: [], bars: [] }));
    await settle();
    assert.ok(check('alt-banner'));
});

it('replaces an expired checks token once, waits for the next drawing and stops on a second expiry', async () => {
    const reads: string[] = [];
    const { tick, report: say, keeps } = await editor(async token => { reads.push(token); return 'expired'; });
    assert.deepEqual(keeps, [null, '1']);
    assert.deepEqual(reads, ['1']);
    await say(drawn('2', 'shown'));
    await settle();
    await tick(5000);
    assert.deepEqual(reads, ['1', '2']);
    assert.deepEqual(keeps, [null, '1']);
    assert.ok(screen.queryByText(t('editor.checks.failed')));
});

it('shares identical rule queries and checks non-home pages before declaring a rule impossible', async () => {
    const pages: string[] = [];
    const cond = group('all', condition('page_type', '==', 'cart'));
    const kind = describedKind({ code: 'item', fields: [describedField({ name: 'cond', type: 'rule' })] });
    const view = drawEditor(editorData({
        partKinds: [kind], previews: [{ storeId: 1, address: 'https://shop.test/1' }],
    }), {
        rules: { reading: { read: async () => parseRuleSetup(vocabularyAnswer(), '$') },
            builders: { load: async () => { throw new Error('unexpected edit'); } } },
        seeing: { whoSees: async (_, storeId, page) => {
            pages.push(storeId + '/' + page);
            return { stretches: [{ from: '2026-01-01', to: null }],
                rows: [{ groupId: 1, name: 'General', shown: [page === 'cart'] }] };
        } },
        keeping: { keep: async () => ({ token: 'sample' }) },
        checking: { read: async () => ({ findings: [], bars: report.bars.slice(0, 1) }),
            fonts: async () => ({ missing: new Set(), measure: () => 10 }) },
    });
    await view.read(treeOf({ v: 1, kids: ['a', 'b'].map(id => ({ id, k: 'item', cond })) }));
    const frame = await connectFrame(view.container);
    await act(async () => view.time.advance(1000));
    await frame.report(drawn('sample', 'shown'));
    await settle();
    assert.deepEqual(pages, ['1/home', '1/cart']);
    assert.ok(check('rules') && !document.querySelector('[data-mm-check^="never-"]'));
});
