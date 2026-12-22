import assert from 'node:assert/strict';
import { it } from 'node:test';
import { dayWords } from './day-words.ts';

const now = '2026-11-18T09:00';
const next = '2026-11-18T09:30';
const end = '2026-11-19T00:00';

for (const [rule, start, stop, error] of [
    ['both dates are required', '', end, 'both'],
    ['hand-back at takeover', next, next, 'order'],
    ['hand-back before takeover', end, next, 'order'],
    ['hand-back at now', '2026-11-17T00:00', now, 'over'],
    ['already ended', '2026-11-17T00:00', '2026-11-18T08:30', 'over'],
    ['already started but still running', '2026-11-17T00:00', next, null],
] as const) {
    it(rule, async () => {
        const { campaignError } = await import('./scheduling.ts');
        assert.equal(campaignError({ startsAt: start, endsAt: stop }, now), error);
    });
}

for (const [at, error] of [['', 'ahead'], ['2026-11-18T08:30', 'ahead'], [now, 'ahead'], [next, null]] as const) {
    it('checks publish time ' + (at || 'missing') + ' against the shop clock', async () => {
        const { publishError } = await import('./scheduling.ts');
        assert.equal(publishError(at, now), error);
    });
}

for (const [when, key, icon] of [
    [null, 'editor.publish.confirm', 'bolt'], [end, 'schedule.laterButton', 'event'], ['campaign', 'editor.publish.schedule', 'event'],
] as const) {
    it('names the action for ' + (when ?? 'now'), async () => {
        const { runButton } = await import('./scheduling.ts');
        assert.deepEqual(runButton(when, dayWords('en_GB', now.slice(0, 10))), { key, icon, args: when === end ? ['19 Nov', '00:00'] : [] });
    });
}

it('converts UTC on both sides of a clock change, including the next shop day', async () => {
    const { shopTime } = await import('./scheduling.ts');
    assert.equal(shopTime('2026-03-28 23:30:00', 'Europe/Berlin'), '2026-03-29T00:30');
    assert.equal(shopTime('2026-03-29 01:00:00', 'Europe/Berlin'), '2026-03-29T03:00');
});

for (const [rule, startsAt, endsAt, relation] of [
    ['a later handover', end, '2026-11-20T00:00', 'follows'],
    ['an earlier handover', now, next, 'precedes'],
    ['an overlap on the same day', now, '2026-11-18T10:00', 'overlaps'],
    ['a gap on the same day', '2026-11-19T00:30', '2026-11-20T00:00', null],
] as const) {
    it('distinguishes ' + rule + ' and ignores the open campaign', async () => {
        const { meeting } = await import('./scheduling.ts');
        const own = { id: 1, name: 'First', startsAt: next, endsAt: end };
        const other = { id: 2, name: 'Second', startsAt, endsAt };
        assert.deepEqual(meeting(own, [own, other]), relation ? { relation, other } : null);
    });
}
