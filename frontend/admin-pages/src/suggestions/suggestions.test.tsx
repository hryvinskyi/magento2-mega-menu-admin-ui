/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it, type TestContext } from 'node:test';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { KitProvider, type JsonClient } from '@hryvinskyi/admin-ui';
import { createTestGlyphs } from '@hryvinskyi/admin-ui/testing';
import type { GlobalWindow } from 'happy-dom';
import { drawn, figures, mode, ready, type FromThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { editorDocument } from '../test/editor-document-fixtures.ts';
import { testKit } from '../test/editor-harness.tsx';

declare const happyDOM: GlobalWindow['happyDOM'];
afterEach(cleanup);
const glyphs = createTestGlyphs(['menu_open', 'lightbulb', 'rule', 'refresh', 'auto_awesome', 'query_stats',
    'done_all', 'translate', 'short_text', 'move_down', 'add_link', 'view_column', 'edit', 'check', 'visibility',
    'arrow_forward', 'close', 'add_circle', 'remove_circle', 'info'], ['check_circle', 'warning', 'error', 'info']);
const phrases = Object.fromEntries(('title loading look models structure all wording translations edit accept edited cancel '
    + 'reject draft separate open preview hide now proposed running runningAi runningNote timeout check readFailed retry '
    + 'failed stale reread missing switchedOff budgetSpent worksAbove worksAlone setup settings done empty none other '
    + 'disabled rejectedShop rejectedAi store menu noMenu noViews shop ai accepted notYet defaultModel calls starterRunning '
    + 'noneFound').split(' ').map(key => ['suggest.' + key, key]));
Object.assign(phrases, {
    'suggest.batch': 'Add all %1', 'suggest.waiting': 'Waiting %1 for %2', 'suggest.input': 'Edit %1',
    'suggest.acceptName': '%1: %2', 'suggest.acceptedSaid': '%1 Storefront as before.', 'suggest.ofBudget': '%1 of %2',
    'suggest.accepted': 'Added %1 to %2', 'suggest.acceptedGroup': 'Version %1 of %2',
    'suggest.acceptedAll.other': '%1 %2 titles into %3', 'suggest.doneAdded.other': '%1 went into %2',
    'suggest.nothingNew.other': 'Still %1', 'suggest.found.one': '%1 is new', 'suggest.otherNote.other': '%1 elsewhere',
    'suggest.unpriced.other': '%1 without a price',
    'suggest.barMove': '%1 lacks %2 of %3 with %4.', 'suggest.barAfter': '%1 then needs %2 of %3.',
    'suggest.spareLongest': '%1 letters in %2, %3 left of %4, %6 with %5.',
});
const scope = { menu: 7, store: 2 };
const stamp = { generation: 3, revision: 0, baseKey: 'draft-0' };
const step = (icon: string, text: string) => ({ icon, text });
const translation = { action: 'translation', kind: 'translation', ai: true, id: 'a', current: 'Care',
    proposed: 'Pflege', target: 'x', location: 'Bar', reason: 'Missing German title', title: 'Care in German', note: '',
    done: '', steps: [step('info', 'No steps')].slice(1), labels: { current: 'English', proposed: 'German' } };
const second = { ...translation, id: 'b', current: 'New', proposed: 'Neu', title: 'New in German' };
const group = { ...translation, id: 'g', kind: 'structure', action: 'regroup', proposed: 'Season', reason: 'By season',
    title: 'Group the bags', steps: [step('edit', 'Three short lists')] };
const shop = { ...group, ai: false, id: 's', action: 'move', current: 'Sale', proposed: 'Outlet', reason: 'Few clicks',
    title: 'Move Sale', note: 'The bar is shorter', done: 'Sale was moved.',
    steps: [step('remove', 'Sale leaves the bar'), step('add', 'It goes under Outlet')] };
const provider = { available: true, model: 'Local model', spent: '€0.08', budget: '€2.00', share: 0.04 };
function review(items: typeof translation[], patch: object = {}, status: object = {}) {
    return { review: { ...stamp, items, state: 'ready', initial: false, accepted: 0, rejected: 0,
        ai: true, look: 'nightly', askedAt: null, signals: { from: '2026-02-01', to: '2026-03-02',
            terms: 3, searches: 48, clicks: 432, categories: 5 }, ...patch }, provider: { ...provider, ...status } };
}
const nowhere = { available: false, model: '', budget: '', spent: '' };
const waitingTab = () => document.querySelector('nav [aria-current="page"]')?.textContent ?? '';
function deferred() {
    let resolve: (value: unknown) => void = () => undefined;
    const promise = new Promise<unknown>(done => { resolve = done; });
    return { promise, resolve };
}
const pending = () => review([], { state: 'running' });
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const tab = (name: RegExp) => fireEvent.click(screen.getByRole('tab', { name }));
const shown = (text: string) => screen.findByText(text);
const answer = (value: unknown) => async () => value;
/** The bar of a store view in which every letter is ten pixels wide. */
const bar = (view: number, room: number, titles: Record<string, string>) => ({
    view, campaign: null, font: 'Sans', viewport: 1024, room, gap: 20,
    entries: Object.entries(titles).map(([id, title]) => ({ id, key: id, title, was: null, caps: false, size: 14, weight: 600,
        spacing: 0, suffix: '', extra: 0, badge: null })),
});

async function draw(post: JsonClient['post'], patch: object = {}, mayChange = true,
    bars: () => Promise<unknown> = answer({ bars: [], fonts: [] })) {
    const { suggestionsPage } = await import('./page.tsx');
    const page = {
        ...editorDocument({ ...scope, menus: [
            { id: 7, name: 'Main', storeIds: [1, 2] }, { id: 9, name: 'Footer', storeIds: [1, 2] },
            { id: 11, name: 'English only', storeIds: [1] }, { id: 12, name: 'Inactive', storeIds: [] },
        ], respond: true, zone: 'UTC', models: { calls: '/calls', setUp: '/set-up' }, ...patch }, phrases),
        shell: { module: 'Mega Menu', page: 'Suggestions', storefront: 'https://shop.test/', nav: [
            { code: 'suggestions', label: 'Suggestions', url: '/suggestions', current: true, count: 8 },
            { code: 'settings', label: 'Settings', url: '/settings', current: false },
        ] },
        permissions: { menus: mayChange, config: true },
        urls: { review: '/review', refresh: '/refresh', preview: '/preview', accept: '/accept', reject: '/reject', bars: '/bars' },
        routes: { 'hryvinskyi_mega_menu/editor/index': '/editor', 'hryvinskyi_mega_menu/menus/index': '/menus' },
    };
    let fire: (() => void) | null = null;
    let now = 0;
    const clock = {
        now: () => now,
        later: (run: () => void) => { fire = run; return () => { fire = null; }; },
    };
    const calls: { url: string; body: unknown; signal: AbortSignal }[] = [];
    const measured: unknown[] = [];
    const errors: string[] = [];
    const result = render(<KitProvider kit={testKit()}><glyphs.Provider>
        {suggestionsPage(page, (url, body, options) => {
            if (url === '/bars') {
                measured.push(body);
                return bars();
            }
            calls.push({ url, body, signal: options.signal });
            return post(url, body, options);
        }, clock, { error: message => errors.push(message) },
        async () => ({ width: (text: string) => text.length * 10, missing: new Set<string>() }))}
    </glyphs.Provider></KitProvider>);
    return { calls, measured, errors, tick: (ms = 3000) => { now += ms; fire?.(); }, unmount: result.unmount };
}

it('groups just the waiting translations into one answer and refreshes the remaining count', async () => {
    let saved = false;
    const { calls } = await draw(async url => {
        if (url === '/accept') { saved = true; return { version: 5 }; }
        return review(saved ? [shop] : [translation, shop, second], { accepted: saved ? 2 : 0 });
    });
    await shown('Few clicks');
    assert.ok(screen.getByText('Waiting 3 for Main'));
    assert.match(waitingTab(), /3$/);
    tab(/translations.*2/);
    assert.ok(!screen.queryByText('Few clicks'));
    click('Add all 2');
    await shown('Waiting 1 for Main');
    assert.ok(screen.getByText('Few clicks'));
    assert.ok(screen.getByText('2 Deutsch titles into Main'));
    assert.match(waitingTab(), /1$/);
    assert.deepEqual(calls.map(c => c.url), ['/review', '/accept', '/review']);
    assert.deepEqual(calls[1]?.body, { ...scope, ...stamp, ids: ['a', 'b'] });
    assert.equal(screen.getByRole('link', { name: 'open' }).getAttribute('href'), '/editor?id=7&store=2');
});

it('cancels a wording edit and refuses an empty edit before sending only the typed title once', async () => {
    const save = deferred();
    const title = { ...translation, kind: 'title', action: 'title' };
    const { calls } = await draw(async url => url === '/accept' ? save.promise : review([title]));
    await shown('Pflege');
    click('edit');
    fireEvent.input(screen.getByRole('textbox'), { target: { value: '  ' } });
    assert.ok(button('edited').hasAttribute('disabled'));
    click('cancel');
    click('edit');
    assert.equal(screen.getByRole('textbox').getAttribute('aria-label'), 'Edit Care');
    fireEvent.input(screen.getByRole('textbox'), { target: { value: ' Neu! ' } });
    const send = button('edited');
    fireEvent.click(send);
    fireEvent.click(send);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1]?.body, { ...scope, ...stamp, ids: ['a'], text: 'Neu!' });
    save.resolve({ version: 2 });
    await waitFor(() => assert.equal(calls.length, 3));
});

it('another row is answered while a title is being typed, and what was typed stays until another kind is chosen', async () => {
    let rejected = false;
    const { calls } = await draw(async url => {
        if (url === '/reject') { rejected = true; return { ok: true }; }
        return review(rejected ? [translation, shop] : [translation, second, shop]);
    });
    await shown('Pflege');
    fireEvent.click(screen.getAllByRole('button', { name: 'edit' })[0] ?? document.body);
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Hilfe' } });
    assert.ok(screen.getAllByRole<HTMLButtonElement>('button', { name: 'edit' }).every(button => button.disabled),
        'one title is typed at a time');
    fireEvent.click(screen.getAllByRole('button', { name: 'reject' })[0] ?? document.body);
    await shown('Waiting 2 for Main');
    assert.deepEqual(calls[1]?.body, { ...scope, ...stamp, id: 'b' });
    assert.equal(screen.getByRole<HTMLInputElement>('textbox').value, 'Hilfe');
    tab(/structure/);
    tab(/translations/);
    assert.ok(screen.getByText('Pflege'));
});

it('keeps the edit after a conflict and requires a fresh review before another answer', async () => {
    let conflict = false;
    const { calls } = await draw(async (url, _body, options) => {
        if (url === '/accept') {
            assert.ok(options.answered?.includes(409));
            conflict = true;
            return { refused: 'stale_draft' };
        }
        return review([translation], { revision: conflict ? 9 : 0 });
    });
    await shown('Pflege');
    click('edit');
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Hilfe' } });
    click('edited');
    await shown('stale');
    assert.ok(button('edited').hasAttribute('disabled'));
    assert.equal(screen.getByRole<HTMLInputElement>('textbox').value, 'Hilfe');
    click('reread');
    await waitFor(() => assert.ok(!button('edited').hasAttribute('disabled')));
    click('edited');
    assert.deepEqual(calls.at(-1)?.body, { ...scope, ...stamp, ids: ['a'], revision: 9, text: 'Hilfe' });
});

function loadFrames(context: TestContext) {
    const settings = happyDOM.settings;
    const original = settings.fetch.interceptor;
    const enabled = settings.enableIframePageLoading;
    settings.fetch.interceptor = {
        beforeAsyncRequest: async ({ window, request }) => new window.Response(
            '<main>' + new URL(request.url).pathname + '</main>', { headers: { 'Content-Type': 'text/html' } },
        ),
    };
    settings.enableIframePageLoading = true;
    context.after(() => {
        settings.enableIframePageLoading = enabled;
        settings.fetch.interceptor = original;
    });
}

async function commands(label: string, ...then: readonly FromThePreview[]) {
    const frame = screen.getByTitle<HTMLIFrameElement>(label);
    const sent: unknown[] = [];
    const source = { postMessage: (data: unknown, origin: string) => sent.push([data, origin]) };
    Object.defineProperty(frame, 'contentWindow', { value: source, configurable: true });
    for (const data of [ready(), ...then]) {
        const event = new MessageEvent('message', { origin: 'https://shop.test', data });
        Object.defineProperty(event, 'source', { value: source });
        await act(() => void window.dispatchEvent(event));
    }
    return sent;
}

const pair = { regular: 'https://shop.test/now', selected: 'https://shop.test/next', open: 'bags' };

it('compares both previews before opening the separate version returned by the draft write', async context => {
    loadFrames(context);
    const { calls } = await draw(async url => {
        if (url === '/preview') return pair;
        return url === '/accept' ? { version: 94 } : review([group]);
    });
    await shown('By season');
    click('preview');
    assert.equal((await screen.findByTitle('now')).getAttribute('src'), 'https://shop.test/now');
    assert.equal(screen.getByTitle('proposed').getAttribute('src'), 'https://shop.test/next');
    assert.deepEqual(calls[1]?.body, { ...scope, ...stamp, id: 'g' });
    const reveal = [[figures('bags', []), 'https://shop.test']];
    assert.deepEqual([await commands('proposed'), await commands('now')], [reveal, reveal]);
    click('hide');
    assert.ok(!screen.queryByTitle('now'));
    fireEvent.click(screen.getByText('separate'));
    const link = await screen.findByRole('link', { name: 'open' });
    assert.ok(screen.getByText('Version Season of Main'));
    assert.equal(link.getAttribute('href'), '/editor?id=7&store=2&version=94');
});

it('keeps starter frames in Try and clears both when switching to a draft with a different store', async context => {
    loadFrames(context);
    const results = [review([{ ...group, action: 'starter' }], { initial: true }), { ...pair, open: null }, review([shop])];
    const { calls } = await draw(async () => results.shift());
    await shown('By season');
    click('preview');
    await screen.findByTitle('now');
    const visit = [[mode('try'), 'https://shop.test']];
    assert.deepEqual([await commands('now'), await commands('proposed')], [visit, visit]);
    fireEvent.change(screen.getByLabelText('menu'), { target: { value: '11' } });
    assert.equal(document.querySelectorAll('iframe').length, 0);
    assert.deepEqual(calls.slice(2).map(call => call.body), [{ menu: 11, store: 1 }]);
    await shown('Few clicks');
    assert.ok(!screen.queryByLabelText('store'), 'one store view is no choice');
});

it('a compared menu the shop no longer keeps is taken away, and both are drawn anew when asked', async context => {
    loadFrames(context);
    const { calls } = await draw(async url => url === '/preview' ? pair : review([group]));
    await shown('By season');
    click('preview');
    await screen.findByTitle('proposed');
    await commands('proposed', drawn('t', 'expired'));
    assert.deepEqual([...document.querySelectorAll('iframe')].map(frame => frame.title), ['now']);
    assert.match(screen.getByRole('alert').textContent ?? '', /previewFailed/);
    click('retry');
    await waitFor(() => assert.equal(document.querySelectorAll('iframe').length, 2));
    assert.deepEqual(calls.map(call => call.url), ['/review', '/preview', '/preview']);
});

it('leaves a draft with no eligible view idle even when the previous comparison arrives late', async () => {
    const late = deferred();
    const { calls } = await draw(async url => url === '/preview' ? late.promise : review([group]));
    await shown('By season');
    click('preview');
    fireEvent.change(screen.getByLabelText('menu'), { target: { value: '12' } });
    late.resolve(pair);
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(calls.map(call => call.url), ['/review', '/preview']);
    assert.ok(calls[1]?.signal.aborted);
    assert.ok(screen.getByText('noViews'));
    assert.ok(!screen.queryByLabelText('store'));
    assert.ok(!screen.queryByText('look'));
    assert.equal(document.querySelectorAll('iframe').length, 0);
});

it('rejects a shop suggestion without a model and says what went into the draft', async () => {
    let rejected = false;
    const { calls } = await draw(async url => {
        if (url === '/reject') { rejected = true; return { ok: true }; }
        return review(rejected ? [] : [shop], { ai: false, accepted: 2, rejected: Number(rejected) }, nowhere);
    });
    await shown('Move Sale');
    assert.ok(screen.getByText('missing'));
    assert.ok(screen.getByText('worksAbove', { exact: false }));
    assert.equal(screen.getByRole('link', { name: 'setup' }).getAttribute('href'), '/set-up');
    assert.ok(!screen.queryByText('ai'), 'without a model there is nothing to tell about one');
    click('reject');
    await shown('done');
    assert.ok(screen.getByText('rejectedShop'));
    assert.ok(screen.getByText('2 went into Main', { exact: false }));
    assert.ok(screen.getByText('worksAlone', { exact: false }));
    assert.deepEqual(calls[1]?.body, { ...scope, ...stamp, id: 's' });
    assert.ok(!screen.queryByText('open'));
    assert.doesNotMatch(waitingTab(), /\d/);
});

it('a row says what the engine worded: its source, its reason, each change and its note', async () => {
    await draw(async url => url === '/accept' ? { version: 5 } : review([shop, translation]));
    await shown('Move Sale');
    const row = (id: string) => document.querySelector('[data-mm-row="' + id + '"]');
    const badges = (id: string) => Array.from(row(id)?.querySelectorAll('.hui-badge') ?? [], badge => badge.textContent);
    assert.deepEqual([badges('s'), badges('a')], [['shop'], ['ai', 'Deutsch']]);
    assert.deepEqual(
        Array.from(row('s')?.querySelectorAll('[data-step]') ?? [], line => [line.getAttribute('data-step'), line.textContent]),
        [['remove', 'Sale leaves the bar'], ['add', 'It goes under Outlet']],
    );
    const said = (id: string, texts: string[]) => texts.filter(text => !row(id)?.textContent.includes(text));
    assert.deepEqual([said('s', ['Few clicks', 'The bar is shorter']), said('a', ['English', 'Care', 'German', 'Pflege'])], [[], []]);
    click('accept: Move Sale');
    await shown('Sale was moved. Storefront as before.');
});

it('tells how much of the month’s budget is spent, which calls have no price, and where every call is listed', async () => {
    await draw(answer(review([shop], { ai: false }, { spent: '€2.00', exhausted: true, unpriced: 4, share: 1, model: '' })));
    await shown('budgetSpent');
    assert.ok(screen.getByText('€2.00 of €2.00'));
    assert.ok(screen.getByText('defaultModel'));
    assert.ok(screen.getByText('notYet'));
    assert.ok(screen.getByText('4 without a price'));
    assert.equal(document.querySelector('[data-mm-spent]')?.getAttribute('data-mm-spent'), '1');
    assert.equal(screen.getByRole('link', { name: 'calls' }).getAttribute('href'), '/calls');
    assert.equal(screen.getByRole('link', { name: 'models' }).getAttribute('href'), '/calls');
});

it('offers no choice of a menu or a store view where there is only one', async () => {
    await draw(answer(review([shop])), { menus: [{ id: 7, name: 'Main', storeIds: [2] }] });
    await shown('Few clicks');
    assert.ok(!screen.queryByLabelText('menu'));
    assert.ok(!screen.queryByLabelText('store'));
});

it('looking again keeps the count beside the tab and then tells what is new', async () => {
    const results = [review([shop]), { ok: true }, pending(), review([shop, group])];
    const { tick } = await draw(async () => results.shift());
    await shown('Few clicks');
    click('look');
    await shown('runningAi');
    assert.ok(button('look').hasAttribute('disabled'));
    assert.match(waitingTab(), /1$/);
    tick();
    await shown('1 is new');
    assert.match(waitingTab(), /2$/);
});

it('allows requesting and rejecting without permission to put proposals into a draft', async () => {
    await draw(answer(review([group, translation, second])), {}, false);
    await shown('By season');
    assert.ok(button('look'));
    assert.ok(!screen.queryByText('separate'));
    tab(/translations/);
    assert.equal(screen.getAllByText('reject').length, 2);
    for (const name of ['edit', 'accept', 'Add all 2']) assert.ok(!screen.queryByText(name));
});

it('lets a viewer compare but never queue, edit, batch or answer', async () => {
    await draw(answer(review([group, translation, second])), { respond: false });
    await shown('By season');
    assert.ok(button('preview'));
    tab(/translations/);
    assert.ok(await shown('Pflege'));
    for (const name of ['look', 'edit', 'reject', 'accept', 'Add all 2']) assert.ok(!screen.queryByText(name));
});

it('retries a failed starter and follows queued work to a fresh draft proposal', async () => {
    const results = [review([], { state: 'failed', initial: true }), { ok: true },
        review([], { state: 'queued', initial: true }), review([{ ...group, action: 'starter', reason: 'A new bar' }])];
    const { tick, calls } = await draw(async () => results.shift());
    await shown('failed');
    click('look');
    await shown('starterRunning');
    assert.deepEqual(calls[1]?.body, { ...scope, initial: true });
    tick();
    await shown('A new bar');
    assert.ok(screen.getByText('accept'));
    assert.ok(!screen.queryByText('separate'));
});

it('drops a late poll on store change even when its transport ignores cancellation', async () => {
    const late = deferred();
    let reads = 0;
    const { tick, calls } = await draw(async () => [pending(), late.promise, review([shop])][reads++]);
    await shown('runningAi');
    tick();
    fireEvent.change(screen.getByLabelText('store'), { target: { value: '1' } });
    await shown('Few clicks');
    assert.ok(calls[1]?.signal.aborted);
    assert.deepEqual(calls[2]?.body, { menu: 7, store: 1 });
    late.resolve(review([translation]));
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.ok(!screen.queryByText('Pflege'));
});

it('stops polling at the deadline and cancels the next read when unmounted', async () => {
    const { tick, calls, unmount } = await draw(async () => pending());
    await shown('runningAi');
    tick(180000);
    await shown('timeout');
    tick();
    assert.equal(calls.length, 1);
    click('check');
    await shown('runningAi');
    tick();
    unmount();
    assert.ok(calls.at(-1)?.signal.aborted);
    tick();
    assert.equal(calls.length, 3);
});

it('shows loading, refuses malformed reviews and recovers with a scoped menu read', async () => {
    const first = deferred();
    const results = [first.promise, review([], { look: 'never', state: 'idle' })];
    const { calls } = await draw(async () => results.shift());
    assert.ok(screen.getByLabelText('loading'));
    first.resolve(review([translation], { revision: 1.5 }));
    await shown('readFailed');
    fireEvent.change(screen.getByLabelText('menu'), { target: { value: '9' } });
    await shown('disabled');
    assert.ok(button('look').hasAttribute('disabled'));
    assert.deepEqual(calls[1]?.body, { menu: 9, store: 2 });
});

it('keeps shop rows on partial failure and does not render a malformed comparison', async () => {
    const results = [review([shop, group], { state: 'failed' }),
        { regular: 'javascript:void(0)', selected: 'https://shop.test/next', open: null }];
    await draw(async () => results.shift());
    await shown('failed');
    assert.ok(screen.getByText('Few clicks'));
    click('preview');
    await shown('retry');
    assert.ok(!screen.queryByTitle('proposed'));
});

it('does not silently substitute another menu when the selected one is missing', async () => {
    const { calls } = await draw(answer(pending()), { menu: null, menus: [] });
    assert.ok(screen.getByText('noMenu'));
    assert.equal(calls.length, 0);
});

it('a malformed write result cannot announce a successful draft or erase an edit', async () => {
    await draw(async url => url === '/accept' ? { version: 0 } : review([translation]));
    await shown('Pflege');
    click('edit');
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'My title' } });
    click('edited');
    await screen.findByRole('alert');
    assert.equal(screen.getByRole<HTMLInputElement>('textbox').value, 'My title');
    assert.ok(!screen.queryByText('open'));
});

it('a suggestion about the bar says what the bar lacks or has to spare, once it is measured', async () => {
    const gift = { ...translation, action: 'title', kind: 'title', id: 't', target: 'g', current: 'Gift cards',
        proposed: 'Gifts', title: 'Shorten it', reason: 'A long title.', letters: 'Ten', longest: true };
    const { measured } = await draw(answer(review([{ ...shop, target: 's' }, gift])), {}, true, answer({ fonts: [], bars: [
        bar(1, 100, { s: 'Sale', o: 'Outlet' }), bar(2, 170, { g: 'Gift cards', o: 'Now' }),
    ] }));
    await shown('Few clicks English lacks 20 of 1024 with Sale.');
    assert.ok(screen.getByText('English then needs 60 of 100.'));
    assert.ok(screen.getByText('Ten letters in Deutsch, 20 left of 1024, 70 with Gifts.'));
    assert.deepEqual(measured, [{ menu: 7 }]);
});

it('a bar that cannot be read is reported, and the suggestion keeps the reason it came with', async () => {
    const { errors } = await draw(answer(review([shop])), {}, true, async () => ({ bars: 'none', fonts: [] }));
    await waitFor(() => assert.equal(errors.filter(message => message.includes('bars')).length, 1));
    assert.ok(screen.getByText('Few clicks'));
    assert.ok(screen.getByText('The bar is shorter'));
    assert.ok(!screen.queryByRole('alert'));
});

it('the bars are read for a suggestion about them only, and again once the draft has changed', async () => {
    const looks = [review([translation, second]), ...[['One', 1], ['Two', 1], ['Three', 2]].map(([reason, revision]) =>
        review([{ ...shop, reason: String(reason) }], { revision }))];
    const { measured } = await draw(async url => url === '/review' ? looks.shift() : { ok: true });
    await shown('Care in German');
    assert.equal(measured.length, 0);
    for (const [reason, reads] of [['One', 1], ['Two', 1], ['Three', 2]] as const) {
        click('look');
        await shown(reason);
        await waitFor(() => assert.ok(!button('look').hasAttribute('disabled')));
        assert.equal(measured.length, reads, reason);
    }
});
