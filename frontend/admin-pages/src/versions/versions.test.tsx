import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act as settled, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { KitProvider, type JsonClient } from '@hryvinskyi/admin-ui';
import { createTestGlyphs } from '@hryvinskyi/admin-ui/testing';
import { drawn, figures, ready } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { describedItem, editorDocument, editorPhrases } from '../test/editor-document-fixtures.ts';
import { testKit } from '../test/editor-harness.tsx';

afterEach(cleanup);
const glyphs = createTestGlyphs([
    'view_timeline', 'layers', 'menu_open', 'edit', 'edit_note', 'campaign', 'arrow_forward',
    'warning', 'event', 'info', 'expand_more', 'close', 'add_circle', 'remove_circle', 'swap_vert',
], ['warning', 'check_circle']);
const path = (element: Element | null) => element?.querySelector('path')?.getAttribute('d');
const when = (day: string) => ({ at: '2026-03-' + day + ' 00:00:00', day, date: day, time: '00:00' });
const common = {
    savedAt: when('01'), savedBy: 'A', note: '', liveFrom: null, startsAt: null, endsAt: null,
    revision: 3, number: null, restoredFrom: null, comparedWith: 2,
};
const draft = { ...common, id: 1, kind: 'draft', name: '', revision: 13 };
const regular = { ...common, id: 2, kind: 'regular', name: '', liveFrom: when('02'), number: 7, note: 'Rebuilt',
    comparedWith: null };
const sale = { ...common, id: 3, kind: 'campaign', name: 'Spring', startsAt: when('10'), endsAt: when('15') };
const reference = { k: 'cat', id: 13 };
const renamed = { k: 'cat', id: 14 };
const earlier = { ...regular, id: 4, number: 6, liveFrom: when('01') };
const vocabulary = { fields: [{
    type: 'group', label: 'Customer group', operators: [{ value: '=', label: 'is' }],
    options: [{ value: '2', label: 'Wholesale' }], scalarType: 'string', aboutPage: false,
}] };
const data = {
    menu: { id: 9, name: 'Main', storeIds: [1, 2] }, menus: [{ id: 9, name: 'Main' }, { id: 8, name: 'Outlet' }],
    zone: 'UTC', now: when('04'), today: '2026-03-04', storeId: 3, storeCode: 'uk', partKinds: [],
    vocabulary, asked: null, headers: [], topCategories: null, draft: { version: 1, revision: 13 },
    placement: { place: 'header', storeIds: [1, 2] }, placementChanged: false,
    kept: 25, may: { change: true, publish: true }, liveVersion: 2, pending: null,
    versions: [draft, regular, sale, earlier],
    changes: ['removed', 'added'].map((kind, i) => ({
        version: 3, partId: i ? 'new' : 'old', kind, holderId: '', position: 0, fields: [],
    })),
    designChanges: [{ version: 1, field: 'align', before: '"left"', after: '"center"' }],
    trees: [1, 2, 3].map(version => ({ version, tree: JSON.stringify({ v: 1, kids: [
        { id: version === 3 ? 'new' : 'old', k: 'item', link: version === 3 ? renamed : reference },
    ] }) })),
    linked: [reference, renamed].map(one => ({ storeId: 3, reference: one, name: one === renamed ? 'New' : 'Old',
        address: null, products: null })),
};
const endpoints = ['day', 'compare', 'scheduleCampaign', 'publish', 'publishCancel', 'endNow', 'restoreDraft',
    'runAgain', 'unschedule', 'deleteCampaign', 'read', 'review'];
const phrases = {
    ...editorPhrases(), 'versions.number': '%1, version %2', 'versions.regular': 'Regular menu',
    'versions.theRegular': 'the regular menu', 'versions.quoted': '“%1”',
    'versions.visitors': 'On %1', 'versions.live': 'Live: %1', 'versions.ended': '%1 ended',
    'versions.unscheduled': '%1 unscheduled', 'versions.restored': 'Restored %1',
    'versions.deleteText': '%1 goes for good', 'versions.deleted': '%1 deleted',
    'versions.unscheduleText': 'Instead %2', 'versions.endText': 'Next %1', 'versions.restoreText.one': 'Replace %1',
    'change.removed': 'Removed %1', 'change.added': 'Added %1', 'change.design': 'Design',
    'schedule.title': 'Schedule %1', 'editor.publish.schedule': 'Schedule', 'editor.publish.confirm': 'Publish now',
    'editor.publish.cancel': 'Cancel', 'editor.publish.stopConfirm': 'Cancel publish',
    'versions.dayUntil': 'Until %1', 'versions.dayFrom': 'From %1', 'versions.dayBetween': 'From %1 until %2',
    'versions.restoreNone': 'Nothing of %1 is lost', 'versions.restoredFrom': 'Restored from version %1',
    'versions.next': 'Next: %1',
    'editor.design.align': 'Alignment', 'editor.design.alignLeft': 'Left', 'editor.design.alignCenter': 'Centred',
    'versions.sinceBefore.one': '%1 change since version %2: %3.',
    'versions.pastRegularDay': '%1 · published by %2',
    'versions.sinceBefore.other': '%1 changes since version %2: %3.',
    'versions.check.one': '%1 check fails', 'versions.check.other': '%1 checks fail',
};
const span = { from: null, until: null, version: null, bar: [], kept: true };
const empty = { spans: [span] };
/** A browser module that answers the checks of a draft, as the editor's own does. */
const checksModule = (failed: object[]) => 'data:text/javascript,' + encodeURIComponent(
    'export const storedDraftChecks = async () => (' + JSON.stringify(failed) + ')');
const act = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const row = (name: string) => within(screen.getByRole('article', { name }));
const click = (name: string, action: string) => fireEvent.click(row(name).getByRole('button', { name: action }));

async function draw(changes: object = {}, answer: (action: string, body: unknown) => unknown = () => undefined) {
    const { versionsPage } = await import('./page.tsx');
    const page = {
        ...editorDocument({ ...data, ...changes }, phrases),
        routes: { 'hryvinskyi_mega_menu/editor/index': '/edit', 'hryvinskyi_mega_menu/versions/index': '/list' },
        urls: Object.fromEntries(endpoints.map(name => [name, '/api/' + name])),
    };
    const calls: unknown[] = [];
    const moves: string[] = [];
    const post: JsonClient['post'] = async (url, body) => {
        const action = url.slice(5);
        calls.push([action, body]);
        return answer(action, body) ?? (action === 'day' ? empty : { document: data });
    };
    render(<KitProvider kit={testKit()}>
        <glyphs.Provider>{versionsPage(page, post, href => moves.push(href))}</glyphs.Provider>
    </KitProvider>);
    return { calls, moves };
}

it('keeps the selected view on day, comparison and refresh requests and when opening the compared campaign', async () => {
    const { calls, moves } = await draw({ selectedStore: 3 }, action => {
        if (action.startsWith('day')) return empty;
        if (action.startsWith('compare')) return { regular: null, selected: null };
        if (action.startsWith('review')) return {};
        if (action.startsWith('publish')) return { version: 8, pending: null };
        return { document: { ...data, selectedStore: 3 } };
    });
    await screen.findByText('versions.noVersion');
    click('Spring', 'versions.compare');
    await screen.findByText('versions.unavailable');
    const href = within(screen.getByRole('dialog')).getByRole('link').getAttribute('href');
    act('versions.close');
    act('editor.publish.open %1 %2 %3');
    act('Publish now');
    await screen.findByText(/^editor\.publish\.published/);
    assert.deepEqual({ calls: calls.slice(0, 5), href, moves }, {
        calls: [['day?store=3', { day: '2026-03-10' }], ['compare?store=3', { version: 3 }], ['review?store=3', {}],
            ['publish?store=3', { revision: 13, note: '' }], ['read?store=3', {}]],
        href: '/edit?id=9&store=3&version=3', moves: [],
    });
});

it('distinguishes the timeline, version actions and the warning before unscheduling a campaign', async () => {
    await draw();
    assert.equal(path(screen.getByRole('heading', { name: 'versions.timeline' }).closest('.hui-card__head')),
        glyphs.glyphPath('view_timeline'));
    assert.equal(path(screen.getByRole('link', { name: 'versions.openEditor' })), glyphs.glyphPath('edit'));
    assert.equal(path(screen.getByRole('article', { name: 'Regular menu' })), glyphs.glyphPath('edit_note'));
    assert.equal(path(screen.getByRole('article', { name: 'Regular menu, version 7' })), glyphs.glyphPath('menu_open'));
    assert.equal(path(screen.getByRole('article', { name: 'Spring' })), glyphs.glyphPath('campaign'));
    click('Spring', 'versions.unschedule');
    const alert = row('Spring').getByRole('alert');
    assert.ok(within(alert).getByRole('button', { name: 'versions.unschedule' }));
    assert.equal(path(alert), glyphs.glyphPath('warning', true));
});

it('says a new year once under the timeline, at its first date', async () => {
    const now = { at: '2026-12-22 00:00:00', day: 'Tue 22 Dec', date: '22 Dec', time: '00:00' };
    await draw({ now, today: '2026-12-22', versions: [draft] });
    const dates = [...document.querySelectorAll('.mm-chart__ticks > span')].map(tick => tick.textContent);
    assert.deepEqual(dates, ['16 Nov', '30 Nov', '14 Dec', '28 Dec', '11 Jan 2027', '25 Jan', '8 Feb']);
});

it('links the exact version, filters undated campaigns and switches menus using the provided routes', async () => {
    const { moves } = await draw({ versions: [draft, regular, { ...sale, startsAt: null, endsAt: null }] });
    act('versions.draftFilter 2');
    assert.equal(screen.getAllByRole('article').length, 2);
    assert.deepEqual(screen.getAllByRole('link', { name: 'versions.open' }).map(a => a.getAttribute('href')),
        ['/edit?id=9&version=1', '/edit?id=9&version=3']);
    fireEvent.change(screen.getByLabelText('versions.menu'), { target: { value: '8' } });
    assert.deepEqual(moves, ['/list?menu=8']);
    assert.ok(screen.getByLabelText('versions.loading'));
});

it('requests the selected shop day alone and keeps the latest bar and badges over a late earlier answer', async () => {
    let finish: () => void = () => assert.fail('No request');
    const first = new Promise<unknown>(resolve => { finish = () => resolve(empty); });
    const { calls } = await draw({}, (_, body) => JSON.stringify(body).includes('03-10') ? first : { spans: [
        { ...span, version: regular, bar: [{ title: 'Sale', badge: 'New' }, { title: 'Bags', badge: '' }] },
    ] });
    const input = screen.getByLabelText('versions.day');
    fireEvent.change(input, { target: { value: '2026-03-02' } });
    await screen.findByText('Sale (New) · Bags');
    finish();
    await first;
    assert.deepEqual(calls, [['day', { day: '2026-03-10' }], ['day', { day: '2026-03-02' }]]);
    assert.ok(screen.getByText('versions.pastDay'));
    assert.ok(screen.getByText('Sale (New) · Bags'));
});

it('compares the two versions with their own linked names, fresh frames and an editor link', async () => {
    const { calls } = await draw({}, action => action === 'compare'
        ? { regular: 'https://shop.test/regular', selected: 'https://shop.test/sale' } : undefined);
    for (let i = 0; i < 2; i++) {
        click('Spring', 'versions.compare');
        const dialog = within(screen.getByRole('dialog'));
        assert.ok(dialog.getByText('Removed Old'));
        assert.ok(dialog.getByText('Added New'));
        assert.equal(dialog.queryAllByText('Design').length, 0);
        assert.equal(dialog.getByRole('link').getAttribute('href'), '/edit?id=9&version=3');
        assert.equal(path(dialog.getByRole('link')), glyphs.glyphPath('arrow_forward'));
        await waitFor(() => assert.deepEqual([...document.querySelectorAll('iframe')].map(frame => frame.src),
            ['https://shop.test/regular', 'https://shop.test/sale']));
        act('versions.close');
    }
    assert.deepEqual(calls.slice(1), [['compare', { version: 3 }], ['compare', { version: 3 }]]);
});

it('names campaign removals from the draft before the first publication', async () => {
    await draw({
        liveVersion: null, versions: [{ ...sale, comparedWith: draft.id }, { ...draft, comparedWith: null }],
        trees: data.trees.filter(tree => tree.version !== regular.id),
        linked: data.linked.map(link => link.reference === reference ? { ...link, name: 'Accessories' } : link),
    }, action => action === 'compare'
        ? { regular: 'https://shop.test/draft', selected: 'https://shop.test/sale' } : undefined);
    click('Spring', 'versions.compare');
    const dialog = within(screen.getByRole('dialog'));
    assert.equal(dialog.getByText(/^Removed /).textContent, 'Removed Accessories');
    await waitFor(() => assert.deepEqual([...document.querySelectorAll('iframe')].map(frame => frame.src),
        ['https://shop.test/draft', 'https://shop.test/sale']));
    assert.ok(dialog.getByText('Regular menu'), 'the draft is not called live');
});

const say = (source: unknown, origin: string, data: unknown = ready()) => settled(() => {
    const event = new MessageEvent('message', { origin, data });
    Object.defineProperty(event, 'source', { value: source });
    window.dispatchEvent(event);
});

it('opens each comparison’s first submenu only when its own adapter announces readiness', async () => {
    const trees = [2, 3].map(version => ({ version, tree: JSON.stringify({ v: 1, kids: [
        { id: 'plain', k: 'item', sub: 'none', kids: [{ id: 'nested', k: 'item' }] },
        { id: 'panel' + version, k: 'item', sub: 'tabs', src: reference },
    ] }) }));
    await draw({ trees, partKinds: [describedItem()] }, action => action === 'compare'
        ? { regular: 'https://one.test/menu', selected: 'https://two.test/menu' } : undefined);
    click('Spring', 'versions.compare');
    await waitFor(() => assert.equal(document.querySelectorAll('iframe').length, 2));
    const sent: unknown[] = [];
    const sources = [...document.querySelectorAll('iframe')].map((frame, i) => {
        const source = { postMessage: (data: unknown, origin: string) => sent.push([i, data, origin]) };
        Object.defineProperty(frame, 'contentWindow', { value: source, configurable: true });
        fireEvent.load(frame);
        return source;
    });
    await say(sources[0], 'https://two.test');
    await say(window, 'https://one.test');
    await say(sources[1], 'https://two.test', { type: 'ready' });
    assert.deepEqual(sent, []);
    await say(sources[1], 'https://two.test');
    await say(sources[0], 'https://one.test');
    assert.deepEqual(sent, [[1, figures('panel3', []), 'https://two.test'], [0, figures('panel2', []), 'https://one.test']]);
});

it('a compared version is waited for, and both are drawn anew once the shop no longer keeps one', async () => {
    const { calls } = await draw({}, action => action === 'compare'
        ? { regular: 'https://one.test/menu', selected: 'https://two.test/menu' } : undefined);
    click('Spring', 'versions.compare');
    await waitFor(() => assert.equal(document.querySelectorAll('iframe').length, 2));
    const waiting = () => within(screen.getByRole('dialog')).queryAllByText('versions.loading').length;
    assert.equal(waiting(), 2);
    const frame = screen.getByTitle<HTMLIFrameElement>('Spring');
    const source = { postMessage: () => undefined };
    Object.defineProperty(frame, 'contentWindow', { value: source, configurable: true });
    await say(source, 'https://two.test');
    assert.equal(waiting(), 1);
    await say(source, 'https://two.test', drawn('t', 'expired'));
    assert.equal(screen.queryAllByTitle('Spring').length, 0);
    assert.match(screen.getByRole('alert').textContent ?? '', /versions\.previewFailed/);
    fireEvent.click(screen.getByRole('button', { name: 'versions.retry' }));
    await waitFor(() => assert.equal(document.querySelectorAll('iframe').length, 2));
    assert.deepEqual(calls.slice(1), [['compare', { version: 3 }], ['compare', { version: 3 }]]);
});

it('keeps draft design differences when no preview is available and shows an unpublished day', async () => {
    await draw({ versions: [draft] }, action =>
        action === 'compare' ? { regular: null, selected: null } : undefined);
    await screen.findByText('versions.noVersion');
    act('versions.compare');
    assert.ok(screen.getByText('Alignment: Left → Centred.'));
    await screen.findByText('versions.unavailable');
    assert.equal(document.querySelectorAll('iframe').length, 0);
});

it('dismisses unscheduling without a write, then sends the campaign and draws the returned document', async () => {
    const { calls } = await draw({}, action => action === 'unschedule' ? { document: {
        ...data, versions: [draft, regular, { ...sale, startsAt: null, endsAt: null }],
    } } : undefined);
    act('versions.nowFilter 2');
    act('versions.unschedule');
    assert.ok(screen.getByText(/Instead .*regular/));
    act('Cancel');
    act('versions.unschedule');
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'versions.unschedule' }));
    await screen.findByText('Spring unscheduled');
    assert.ok(screen.getByRole('button', { name: /^versions\.nowFilter/, pressed: true }), 'the filter stays');
    act('versions.allFilter 3');
    assert.ok(row('Spring').getByRole('button', { name: 'Schedule' }));
    assert.deepEqual(calls.filter(item => JSON.stringify(item).includes('unschedule')), [['unschedule', { version: 3 }]]);
});

it('deletes a campaign without dates once the person confirms it, and draws the menu without it', async () => {
    const idle = { ...sale, startsAt: null, endsAt: null };
    const { calls } = await draw({ versions: [draft, regular, idle] },
        action => action === 'deleteCampaign' ? { document: { ...data, versions: [draft, regular] } } : undefined);
    click('Spring', 'versions.delete');
    assert.ok(row('Spring').getByText('Spring goes for good'));
    fireEvent.click(within(row('Spring').getByRole('alert')).getByRole('button', { name: 'versions.deleteConfirm' }));
    await screen.findByText('Spring deleted');
    assert.equal(screen.queryByRole('article', { name: 'Spring' }), null);
    assert.deepEqual(calls.filter(call => JSON.stringify(call).includes('delete')), [['deleteCampaign', { version: 3 }]]);
});

it('says that a change of the timeline failed until the message is dismissed', async () => {
    await draw({}, action => { if (action === 'unschedule') throw new Error('offline'); });
    click('Spring', 'versions.unschedule');
    fireEvent.click(within(row('Spring').getByRole('alert')).getByRole('button', { name: 'versions.unschedule' }));
    await screen.findByText('versions.failed');
    act('kit.strip.dismiss');
    assert.equal(screen.queryAllByText('versions.failed').length, 0);
});

it('explains which earlier campaign resumes before ending the current campaign', async () => {
    const { calls } = await draw({ now: when('12'), today: '2026-03-12', versions: [
        draft, regular, sale, { ...sale, id: 5, name: 'Earlier', startsAt: when('08') },
    ] });
    assert.ok(screen.getByText('Live: Spring'));
    click('Spring', 'versions.endNow');
    assert.ok(screen.getByText(/Next .*Earlier/));
    act('versions.endConfirm');
    await screen.findByText('Spring ended');
    assert.deepEqual(calls[1], ['endNow', { version: 3 }]);
});

it('restores with the current draft revision, preserving the draft on a stale response', async () => {
    const { calls } = await draw({}, action => action === 'restoreDraft' ? { refused: 'stale_draft' } : undefined);
    act('versions.restoreDraft');
    assert.ok(screen.getByText('Replace 1'));
    act('versions.restoreConfirm');
    await screen.findByText('versions.stale');
    assert.deepEqual(calls[1], ['restoreDraft', { version: 4, revision: 13 }]);
    assert.ok(screen.getByRole('button', { name: 'versions.restoreConfirm' }));
});

it('shows every version after a restore, and where the draft came from until it is saved again', async () => {
    const restored = { ...draft, restoredFrom: 6, revision: 14 };
    await draw({}, action => action === 'restoreDraft'
        ? { document: { ...data, versions: [restored, regular, sale, earlier] } } : undefined);
    act('versions.pastFilter 1');
    act('versions.restoreDraft');
    act('versions.restoreConfirm');
    await screen.findByText('Restored 6');
    assert.ok(screen.getByRole('button', { name: /^versions\.allFilter/, pressed: true }));
    assert.ok(row('Regular menu').getByText('Restored from version 6'));
});

it('leaves a draft that equals the live version out, and offers its editing alone', async () => {
    const { calls } = await draw({ versions: [regular, sale, earlier], designChanges: [] });
    assert.equal(screen.queryAllByRole('article', { name: 'Regular menu' }).length, 0);
    assert.ok(screen.getByRole('button', { name: 'versions.draftFilter 0' }));
    assert.equal(screen.queryAllByRole('button', { name: /^editor\.publish\.open/ }).length, 0);
    assert.ok(row('Regular menu, version 7').getByRole('link', { name: 'versions.editOnly' }));
    act('versions.restoreDraft');
    assert.ok(screen.getByText('Nothing of 6 is lost'));
    act('versions.restoreConfirm');
    await waitFor(() => assert.deepEqual(calls[1], ['restoreDraft', { version: 4, revision: 13 }]));
});

it('offers to edit the draft beside the live version while the two differ', async () => {
    await draw();
    assert.equal(row('Regular menu, version 7').getByRole('link').textContent, 'versions.edit');
});

it('words what a published version without a note changed since the one before it', async () => {
    await draw({
        versions: [draft, { ...regular, note: '', comparedWith: 4 }, sale, earlier],
        changes: [{ version: 2, partId: 'old', kind: 'added', holderId: '', position: 0, fields: [] }],
        trees: [1, 2, 3, 4].map(version => ({ version, tree: data.trees[1]?.tree })),
    });
    assert.ok(row('Regular menu, version 7').getByText('1 change since version 6: added Old.'));
    assert.ok(row('Regular menu, version 6').getByText('Rebuilt.'));
});

it('says once that the Design changed, and once the day on which a version came and was replaced', async () => {
    const change = { version: 2, before: 'false', after: 'true' };
    await draw({
        versions: [draft, { ...regular, note: '', comparedWith: 4 }, { ...earlier, liveFrom: { ...when('02'), at: '2026-03-01 23:00:00' } }],
        changes: [], designChanges: [{ ...change, field: 'caps' }, { ...change, field: 'bottom' }],
        trees: [1, 2, 4].map(version => ({ version, tree: data.trees[1]?.tree })),
    });
    assert.ok(row('Regular menu, version 7').getByText('2 changes since version 6: design.'));
    assert.ok(row('Regular menu, version 6').getByText('02 · published by A'));
});

it('words a changed display rule as the rule reads in the editor', async () => {
    const rule = { type: 'combine', aggregator: 'all', conditions: [{ type: 'group', operator: '=', value: '2' }] };
    await draw({ designChanges: [], changes: [{ version: 1, partId: 'old', kind: 'set', holderId: '', position: 0, fields: [
        { field: 'cond', before: null, after: JSON.stringify(rule) },
    ] }] }, action => action === 'compare' ? { regular: null, selected: null } : undefined);
    click('Regular menu', 'versions.compare');
    assert.ok(within(screen.getByRole('dialog')).getByText(/Customer group is Wholesale/));
});

it('says in the draft’s row who asked for its publishing', async () => {
    await draw({ asked: { by: 'maria', on: when('03'), mine: false } });
    assert.ok(row('Regular menu').getByText('editor.publish.asked maria 03 %3'));
});

it('names what each part of a day shows when what is live changes inside it', async () => {
    await draw({}, action => action === 'day' ? { spans: [
        { ...span, until: '09:00', version: regular }, { ...span, from: '09:00', until: '18:00', version: sale },
        { ...span, from: '18:00', version: null, kept: false },
    ] } : undefined);
    await screen.findByText('Until 09:00');
    const said = [...document.querySelectorAll('.mm-day strong, .mm-day small')].map(one => one.textContent);
    assert.deepEqual(said, ['On Tue 10 Mar', 'Until 09:00', 'Regular menu, version 7', 'From 09:00 until 18:00', 'Spring',
        'From 18:00', 'versions.noneKept', 'versions.futureCampaign']);
});

it('says that the regular menu is live throughout only once it is published', async () => {
    await draw({ versions: [draft, regular] });
    assert.ok(screen.getByText('versions.noCampaign'));
    cleanup();

    await draw({ versions: [{ ...draft, comparedWith: null }], liveVersion: null });
    assert.ok(screen.getByText('versions.noCampaignYet'));
    assert.equal(screen.queryAllByText('versions.noCampaign').length, 0);
});

it('does not say that there are no campaigns when the one there is lies outside the weeks drawn', async () => {
    const far = (month: string) => ({ ...when('01'), at: `2027-${month}-01 00:00:00`, date: `1 ${month} 2027` });
    await draw({ versions: [draft, regular, { ...sale, startsAt: far('06'), endsAt: far('07') }] });
    assert.ok(screen.getByText('versions.noCampaignNow'));
});

it('has no menu to choose in a shop with one', async () => {
    await draw({ menus: [{ id: 9, name: 'Main' }] });
    assert.equal(screen.queryAllByLabelText('versions.menu').length, 0);
    assert.ok(screen.getByText('Main'));
});

it('runs an ended campaign again without changing the original or forwarding dates', async () => {
    const { calls } = await draw({ today: '2026-03-15', now: when('15') });
    act('versions.runAgain');
    await waitFor(() => assert.deepEqual(calls[1], ['runAgain', { version: 3 }]));
});

it('warns that a campaign shows nowhere while the regular menu it is laid over is not published', async () => {
    await draw({ liveVersion: null, versions: [draft, sale] });
    assert.ok(row('Spring').getByText('versions.campaignWaits'));
    assert.ok(screen.getByText('versions.campaignsWait'));
    act('versions.unschedule');
    assert.ok(screen.getByText('versions.unscheduleWaiting'));
    act('Cancel');
    act('versions.dates');
    assert.ok(screen.getByText(/^schedule\.waits /));
    assert.equal(screen.queryByText(/^schedule\.back /), null, 'there is no published regular menu to come back');
    cleanup();

    await draw({ liveVersion: null, versions: [draft, sale], pending: { version: 6, liveFrom: when('06') } });
    assert.equal(row('Spring').queryByText('versions.campaignWaits'), null, 'the regular menu goes live before it');
});

it('sends the edited dates and campaign revision from the schedule drawer', async () => {
    const { calls } = await draw();
    act('versions.dates');
    fireEvent.input(screen.getByLabelText(/^schedule.hands/), { target: { value: '2026-03-18' } });
    fireEvent.input(screen.getByLabelText(/^schedule\.note /), { target: { value: 'Longer' } });
    act('Schedule');
    await waitFor(() => assert.deepEqual(calls[1], ['scheduleCampaign', {
        version: 3, revision: 3, startsAt: '2026-03-10T00:00', endsAt: '2026-03-18T00:00', note: 'Longer',
    }]));
});

it('offers a placement-only publication for the draft alone and disables it when placement matches', async () => {
    const emptyChanges = { changes: [], designChanges: [] };
    const enabled = [];
    for (const placementChanged of [false, true]) {
        await draw({ ...emptyChanges, placementChanged });
        act('editor.publish.open %1 %2 %3');
        enabled.push(!screen.getByRole<HTMLButtonElement>('button', { name: 'Publish now' }).disabled);
        act('Cancel');
        if (!placementChanged) cleanup();
    }
    assert.deepEqual(enabled, [false, true]);
    click('Regular menu', 'versions.compare');
    assert.ok(within(screen.getByRole('dialog')).getByText(/editor\.publish\.placement/));
    act('versions.close');
    click('Spring', 'versions.compare');
    assert.ok(within(screen.getByRole('dialog')).getByText('versions.same'));
});

it('publishes the stored draft once with its note, then draws the menu anew and says where it is live', async () => {
    const published = { ...data, versions: [{ ...regular, id: 8, number: 8 }, sale], liveVersion: 8,
        draft: { version: 9, revision: 1 }, designChanges: [], trees: data.trees.map(one => one.version === 1 ? { ...one, version: 8 } : one) };
    const { calls, moves } = await draw({}, action => ({
        publish: { version: 8, pending: null }, read: { document: published },
    })[action]);
    act('editor.publish.open %1 %2 %3');
    fireEvent.input(screen.getByLabelText(/^schedule\.note /), { target: { value: ' Bags by material ' } });
    const button = screen.getByRole('button', { name: 'Publish now' });
    fireEvent.click(button);
    fireEvent.click(button);
    const said = await screen.findByText(/^editor\.publish\.published/);
    assert.equal(said.textContent, 'editor.publish.publishedWithOne English and Deutsch Spring %3');
    assert.ok(screen.getByRole('article', { name: 'Regular menu, version 8' }));
    assert.deepEqual(calls.filter(call => /publish|read/.test(JSON.stringify(call))),
        [['publish', { revision: 13, note: 'Bags by material' }], ['read', {}]]);
    assert.deepEqual(moves, []);
});

it('loads the page again when the menu cannot be read after a publish that went through', async () => {
    const { moves } = await draw({}, action => ({ publish: { version: 8, pending: null }, read: { error: 'failed' } })[action]);
    act('editor.publish.open %1 %2 %3');
    act('Publish now');
    await waitFor(() => assert.deepEqual(moves, ['/list?menu=9']));
});

it('names in the drawer where the draft goes, the headers it takes and the checks it fails', async () => {
    const review = { module: checksModule([{ title: 'A link leads nowhere', description: 'Sale is gone.' }]) };
    await draw({ headers: [{ storeId: 1, heldBy: { id: 8, name: 'Outlet' } }] },
        action => action === 'review' ? review : undefined);
    act('editor.publish.open %1 %2 %3');
    const drawer = within(screen.getByRole('dialog'));
    assert.ok(drawer.getByText('editor.publish.subtitle Main English and Deutsch %3'));
    assert.ok(drawer.getByText('editor.publish.header.takesFrom English Outlet %3'));
    assert.ok(drawer.getByText('versions.checking'));
    await drawer.findByText('1 check fails');
    assert.ok(drawer.getByText('A link leads nowhere'));
    assert.ok(!screen.getByRole<HTMLButtonElement>('button', { name: 'Publish now' }).disabled);
});

it('says that the checks could not be run, and still lets the draft be published', async () => {
    await draw({}, action => action === 'review' ? { module: 'data:text/javascript,export const other = 1' } : undefined);
    act('editor.publish.open %1 %2 %3');
    await screen.findByText('versions.checksFailed');
    assert.ok(!screen.getByRole<HTMLButtonElement>('button', { name: 'Publish now' }).disabled);
});

it('blocks another publication of a stale draft until the user reloads Versions', async () => {
    const { moves } = await draw({}, action => action === 'publish' ? { refused: 'stale_draft' } : undefined);
    act('editor.publish.open %1 %2 %3');
    act('Publish now');
    await screen.findByText('versions.stale');
    assert.deepEqual(moves, []);
    assert.ok(!screen.queryByRole('dialog'), 'the stale confirmation closes');
    assert.ok(screen.getByRole<HTMLButtonElement>('button', { name: /^editor.publish.open/ }).disabled);
    act('editor.publish.reload %1 %2 %3');
    assert.deepEqual(moves, ['/list?menu=9']);
});

it('names the regular version that takes over next by its number', async () => {
    await draw({ versions: [draft, regular, { ...regular, id: 6, liveFrom: when('20'), number: 8 }] });
    assert.ok(screen.getByText('Next: Regular menu, version 8'));
});

it('cancels a waiting regular publication only after confirmation', async () => {
    const pending = { ...regular, id: 6, liveFrom: when('20'), number: 8 };
    const { calls } = await draw({ pending: { version: 6, liveFrom: pending.liveFrom }, versions: [draft, regular, pending] },
        action => action === 'publishCancel' ? { pending: null } : undefined);
    act('editor.publish.stop %1 %2 %3');
    act('Cancel publish');
    await screen.findByText(/^editor\.publish\.stopped /);
    assert.deepEqual(calls[1], ['publishCancel', {}]);
    assert.equal(screen.queryAllByRole('button', { name: /^editor\.publish\.stop / }).length, 0);
});

it('sends a shop-local publish time and leaves a rejected schedule open for correction', async () => {
    const { calls } = await draw({}, action => action === 'publish' ? { refused: 'time_not_ahead' } : undefined);
    act('editor.publish.open %1 %2 %3');
    fireEvent.click(screen.getByText(/^schedule.later /));
    fireEvent.input(screen.getByLabelText(/^schedule.time /), { target: { value: '06:30' } });
    fireEvent.click(screen.getByRole('button', { name: /^schedule.laterButton/ }));
    await screen.findByText(/^schedule.ahead/);
    assert.deepEqual(calls[2], ['publish', { revision: 13, at: '2026-03-05T06:30', note: '' }]);
});

it('says when a publish that waits for its time will reach visitors', async () => {
    const liveFrom = { ...when('05'), time: '06:30' };
    await draw({}, action => action === 'publish' ? { version: 8, pending: { version: 8, liveFrom } } : undefined);
    act('editor.publish.open %1 %2 %3');
    fireEvent.click(screen.getByText(/^schedule.later /));
    fireEvent.click(screen.getByRole('button', { name: /^schedule.laterButton/ }));
    await screen.findByText('editor.publish.pending 05 06:30 %3');
});

it('refuses non-web frame sources without losing the written comparison', async () => {
    await draw({}, action => action === 'compare' ? { regular: 'data:text/plain,none', selected: 'about:blank' } : undefined);
    click('Spring', 'versions.compare');
    await screen.findByText('versions.previewFailed');
    assert.ok(screen.getByText('Removed Old'));
    assert.equal(document.querySelectorAll('iframe').length, 0);
});
