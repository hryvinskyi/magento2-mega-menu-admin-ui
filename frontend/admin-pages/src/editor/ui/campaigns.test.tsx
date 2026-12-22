import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { campaignVersion, draftVersion, editorData, editorWording as word, readOnlyData, storedBar } from '../../test/editor-document-fixtures.ts';
import { drawEditor, editorFacts } from '../../test/editor-harness.tsx';
import { treeOf } from '../../test/editor-fixtures.ts';
import type { Campaigns } from '../application/ports.ts';

afterEach(cleanup);

const version = () => screen.getByRole<HTMLSelectElement>('combobox', { name: word('editor.version.label') });
const choose = (value: string) => fireEvent.change(version(), { target: { value } });
const button = (key: string) => screen.getByRole<HTMLButtonElement>('button', { name: word(key) });
const campaign = editorFacts(editorData({ version: campaignVersion() })).version;
const undated = { ...campaign, startsAt: null, endsAt: null };
const tree = treeOf(storedBar());
const writes: unknown[] = [];
const campaigns: Campaigns = {
    async saveCampaign(input) {
        writes.push(input);
        return { kind: 'saved', version: undated };
    },
    async scheduleCampaign(input) {
        writes.push(input);
        return { kind: 'scheduled', version: campaign };
    },
};
afterEach(() => { writes.length = 0; });

it('confirms cancellation of a pending publish separately from publishing the draft', async () => {
    let cancellations = 0;
    const editor = drawEditor(editorData({ pending: { liveFrom: campaign.startsAt } }), {
        campaigns, cancelPublish: async () => { cancellations++; },
    });
    await editor.read(tree);
    fireEvent.click(button('editor.publish.stop'));
    fireEvent.click(button('editor.publish.cancel'));
    assert.equal(cancellations, 0);
    fireEvent.click(button('editor.publish.stop'));
    fireEvent.click(button('editor.publish.stopConfirm'));
    await waitFor(() => assert.equal(cancellations, 1));
    await waitFor(() => assert.equal(screen.queryAllByText(/editor.publish.pending/).length, 0));
    assert.ok(screen.getByText(word('editor.publish.stopped')));
    assert.equal(editor.publishes(), 0);
});

it('offers a first campaign only to an editor and cancel keeps the previous selection without writing', async () => {
    const viewer = drawEditor(readOnlyData(), { campaigns });
    await viewer.read(tree);
    assert.deepEqual([...version().options].map(option => option.value), ['31']);
    viewer.unmount();
    const editor = drawEditor(editorData(), { campaigns });
    await editor.read(tree);
    assert.equal([...version().options].at(-1)?.value, 'new');
    choose('new');
    fireEvent.click(button('editor.publish.cancel'));
    assert.equal(version().value, '31');
    assert.deepEqual(writes, []);
    assert.deepEqual(editor.readVersions, [31]);
});

it('refuses long names at the field, then creates from the draft without dates and schedules the loaded revision', async () => {
    const editor = drawEditor(editorData(), { campaigns });
    await editor.read(tree);
    choose('new');
    const name = screen.getByLabelText(word('editor.campaign.name'));
    assert.equal(document.activeElement, name, 'the name can be typed at once');
    fireEvent.input(name, { target: { value: 'x'.repeat(256) } });
    assert.ok(screen.getByText(word('editor.campaign.limit')));
    assert.ok(button('editor.campaign.create').disabled);
    fireEvent.input(name, { target: { value: ' Black Friday ' } });
    fireEvent.click(button('editor.campaign.create'));
    await waitFor(() => assert.deepEqual(editor.readVersions, [31, 40]));
    assert.deepEqual(writes, [{ name: 'Black Friday', tree, baseKey: 'regular-six' }]);
    await editor.read(tree, 7);
    fireEvent.click(button('editor.publish.schedule'));
    const drawer = within(screen.getByRole('dialog'));
    assert.ok(drawer.getByText(word('schedule.both')));
    const dates = drawer.getAllByLabelText(/^schedule\.(takes|hands) /);
    for (const [index, input] of dates.entries()) {
        fireEvent.input(input, { target: { value: index ? '2026-11-30' : '2026-11-27' } });
    }
    fireEvent.input(drawer.getByLabelText(word('schedule.note')), { target: { value: 'Deals first' } });
    fireEvent.click(drawer.getByRole('button', { name: word('editor.publish.schedule') }));
    await waitFor(() => assert.deepEqual(writes[1], {
        version: 40, revision: 7, startsAt: '2026-11-27T00:00', endsAt: '2026-11-30T00:00', note: 'Deals first',
    }));
    const scheduled = () => screen.queryByText(/^editor\.campaign\.scheduled /);
    await waitFor(() => assert.ok(scheduled()));
    fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));
    assert.equal(scheduled(), null);
    assert.equal(editor.saves.length, 0);
});

it('locks a dated campaign for a non-publisher while an undated one remains editable', async () => {
    const editor = drawEditor(editorData({ may: { change: true, publish: false }, version: campaign,
        versions: [draftVersion(), campaign, { ...undated, id: 45 }] }), { campaigns });
    await editor.read(tree);
    assert.equal(screen.queryAllByRole('button', { name: word('editor.add.open') }).length, 0);
    choose('45');
    await editor.read(tree);
    assert.ok(button('editor.add.open'));
    assert.equal(screen.queryAllByRole('button', { name: word('editor.publish.schedule') }).length, 0);
});

it('shows a live comparison, blocks an unchanged publish and offers shop time at half-hour intervals', async () => {
    const editor = drawEditor(editorData({ zone: 'Europe/Berlin' }), { campaigns });
    await editor.read(tree);
    fireEvent.click(button('editor.publish.open'));
    assert.ok(screen.getByRole('dialog', { name: word('editor.publish.regular') }));
    assert.ok(button('editor.publish.confirm').disabled);
    fireEvent.click(screen.getByText(word('schedule.later')));
    assert.equal(screen.getByLabelText(word('schedule.time')).getAttribute('step'), '1800');
    assert.ok(screen.getByText(/schedule.zone Europe\/Berlin/));
    assert.ok(screen.getByText(word('schedule.cache')));
});

for (const tab of ['design', 'place']) {
    it(`says on the ${tab} tab of a campaign that it belongs to the regular menu, and leads there`, async () => {
        const editor = drawEditor(editorData({ version: campaign, versions: [draftVersion(), campaign] }), { campaigns });
        await editor.read(tree);
        fireEvent.click(button('editor.tabs.' + tab));
        assert.ok(screen.getByText(word('editor.campaign.regular.' + tab)));
        fireEvent.click(button('editor.campaign.regular.open'));
        assert.deepEqual(editor.readVersions, [40, 31]);
        await editor.read(tree);
        assert.equal(screen.queryByText(word('editor.campaign.regular.' + tab)), null);
    });
}
