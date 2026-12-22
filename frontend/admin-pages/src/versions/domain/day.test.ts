import assert from 'node:assert/strict';
import { it } from 'node:test';

const today = '2026-03-04';
const shown = (kind: 'regular' | 'campaign') => ({ version: { kind }, kept: true });
const nothing = { version: null, kept: true };
const forgotten = { version: null, kept: false };

for (const [rule, day, spans, note] of [
    ['a past day is drawn from today’s catalogue', '2026-03-03', [shown('regular')], 'pastDay'],
    ['a day before the first publish', '2026-03-01', [nothing], 'beforeFirst'],
    ['a day the kept versions do not reach back to', '2026-03-01', [forgotten], 'tooOld'],
    ['the day the first publish fell on', '2026-03-02', [nothing, shown('regular')], 'pastDay'],
    ['today', today, [shown('regular')], 'futureDay'],
    ['a coming day of a menu nobody has published', '2026-03-09', [nothing], 'futureDay'],
    ['a coming day a campaign takes a part of', '2026-03-10', [shown('regular'), shown('campaign')], 'futureCampaign'],
] as const) {
    it('says of ' + rule + ' what the answer rests on', async () => {
        const { dayNote } = await import('./day.ts');
        assert.equal(dayNote(day, today, spans), note);
    });
}
