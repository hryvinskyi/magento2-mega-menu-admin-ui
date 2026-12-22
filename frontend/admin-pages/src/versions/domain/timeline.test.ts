import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { VersionKind } from '../../shared/domain/menu-versions.ts';

const moment = (day: string) => ({ at: '2026-03-' + day + ' 00:00:00', day, date: day, time: '00:00' });
const version = (id: number, kind: VersionKind, from?: string, until?: string) => ({
    id, kind, name: String(id), revision: 1, savedBy: 'A', savedAt: moment('01'), note: '', comparedWith: 3, restoredFrom: null,
    number: kind === 'regular' ? id : null,
    startsAt: kind === 'campaign' && from ? moment(from) : null,
    endsAt: until ? moment(until) : null,
    liveFrom: kind === 'regular' && from ? moment(from) : null,
});
const versions = [
    version(1, 'draft'), version(2, 'regular', '02'), version(3, 'regular', '04'),
    version(4, 'campaign', '03', '08'), version(5, 'campaign', '05', '06'),
    version(6, 'regular', '09'), version(7, 'campaign'), version(8, 'campaign', '09', '12'),
];
const may = { change: true, publish: true };

it('folds the live lane at takeover, hand-back and regular publication, resuming an interrupted campaign', async () => {
    const { liveRuns } = await import('./timeline.ts');
    const runs = liveRuns(versions, moment('01').at, moment('14').at);
    assert.deepEqual(runs.map(r => [r.version.id, r.from.slice(8, 10), r.to.slice(8, 10)]), [
        [2, '02', '03'], [4, '03', '05'], [5, '05', '06'], [4, '06', '08'], [3, '08', '09'],
        [8, '09', '12'], [6, '12', '14'],
    ]);
});

it('clips to the chart, requires a regular base and breaks simultaneous starts by campaign id and regular number', async () => {
    const { liveRuns } = await import('./timeline.ts');
    const tied = [version(9, 'campaign', '01', '05'), version(8, 'campaign', '01', '06'),
        version(4, 'regular', '03'), { ...version(5, 'regular', '03'), number: 2 }];
    const runs = liveRuns(tied, moment('02').at, moment('10').at);
    assert.deepEqual(runs.map(r => [r.version.id, r.from, r.to]), [
        [9, moment('03').at, moment('05').at], [8, moment('05').at, moment('06').at],
        [4, moment('06').at, moment('10').at],
    ]);
});

it('plots 13 shop weeks from Monday and places a local midnight correctly across the summer clock change', async () => {
    const { chartWindow } = await import('./timeline.ts');
    const chart = chartWindow('2026-04-01', 'Europe/Warsaw');
    assert.equal(chart.start, '2026-02-23');
    assert.equal(chart.end, '2026-05-25');
    assert.equal(chart.position('2026-03-29 22:00:00'), 35 / 91);
    assert.equal(chart.position('2026-02-01 10:00:00'), 0);
    assert.equal(chart.position('2026-05-31 10:00:00'), 1);
});

it('orders the filters and assigns actions by version state, including the waiting regular and pending publish', async () => {
    const { rowsOf } = await import('./timeline.ts');
    const rows = rowsOf(versions, moment('06').at, 3, may);
    assert.deepEqual(rows.map(row => [row.version.id, row.group, row.actions]), [
        [3, 'now', ['edit']], [4, 'now', ['compare', 'endNow']],
        [1, 'draft', ['open', 'compare', 'publish']], [7, 'draft', ['open', 'compare', 'schedule', 'deleteCampaign']],
        [6, 'now', ['publishCancel']], [8, 'now', ['open', 'compare', 'dates', 'unschedule']],
        [5, 'past', ['runAgain']], [2, 'past', ['restoreDraft']],
    ]);
});

it('separates viewing, changing drafts and publishing in the available actions', async () => {
    const { rowsOf } = await import('./timeline.ts');
    const actions = (change: boolean, publish: boolean) => [...new Set(
        rowsOf(versions, moment('06').at, 3, { change, publish }).flatMap(row => row.actions)
    )].sort();
    assert.deepEqual(actions(false, false), ['compare', 'open']);
    assert.deepEqual(actions(true, false), ['compare', 'deleteCampaign', 'edit', 'open', 'runAgain']);
    assert.deepEqual(actions(false, true),
        ['compare', 'dates', 'endNow', 'open', 'publish', 'publishCancel', 'restoreDraft', 'schedule', 'unschedule']);
});

it('offers no comparison of the draft of a menu never published, which has nothing to stand beside', async () => {
    const { rowsOf } = await import('./timeline.ts');
    const rows = rowsOf([{ ...version(1, 'draft'), comparedWith: null }], moment('06').at, null, may);
    assert.deepEqual(rows.map(row => row.actions), [['open', 'publish']]);
});
