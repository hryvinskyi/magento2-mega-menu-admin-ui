/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken as words } from '../../test/spoken.ts';
import { statusOf } from './status.ts';

const moment = (day: string) => ({ at: '2026-11-27 00:00:00', date: day.replace(/^\w+ /, ''), day, time: '00:00' });
const menu = { id: 7, name: 'Main menu', placed: true };
const regular = { kind: 'regular' as const, name: '', number: 14, since: moment('Tue 3 Nov') };
const sale = { kind: 'campaign' as const, name: 'Black Friday', number: null, since: moment('Fri 27 Nov') };
const step = (kind: 'regular' | 'campaign', name: string, day: string, days: number, returns = kind === 'regular') =>
    ({ kind, name, at: moment(day), days, returns });
const friday = step('campaign', 'Black Friday', 'Fri 27 Nov', 9);
const gifts = step('campaign', 'Gifts', 'Tue 1 Dec', 13);
const back = step('regular', '', 'Sun 27 Dec', 39);
const lines = (live: typeof regular | typeof sale, course: Parameters<typeof statusOf>[2]) =>
    statusOf(menu, live, course, words).lines.map(line => line.label + ': ' + line.text);

it('names what is live, the menu it is of and since when', () => {
    assert.deepEqual([statusOf(menu, regular, [], words)].map(({ tone, word, note }) => [tone, word, note]),
        [['ok', 'overview.status.regular', 'overview.status.version(Main menu|14|Tue 3 Nov)']]);
    assert.deepEqual([statusOf(menu, sale, [], words)].map(({ tone, word, note }) => [tone, word, note]),
        [['ok', 'overview.status.campaign(Black Friday)', 'overview.status.since(Main menu|Fri 27 Nov|00:00)']]);
});

it('a menu that no header shows, or that was never published, is not called live', () => {
    assert.deepEqual([statusOf({ ...menu, placed: false }, regular, [], words)].map(({ tone, word }) => [tone, word]),
        [['idle', 'overview.status.nowhere']]);
    assert.deepEqual([statusOf(menu, null, [], words)].map(({ tone, word }) => [tone, word]),
        [['idle', 'overview.status.unpublished']]);
});

for (const [what, live, course, expected] of [
    ['nothing scheduled', regular, [], ['overview.next: overview.nothing']],
    ['one campaign, then the regular menu', regular, [friday, back], [
        'overview.next: overview.step.in.other(9|Black Friday|Fri 27 Nov|00:00)',
        'overview.then: overview.step.back(Sun 27 Dec|00:00)']],
    ['a campaign that follows another', regular, [friday, gifts, back], [
        'overview.next: overview.step.in.other(9|Black Friday|Fri 27 Nov|00:00)',
        'overview.then: overview.step.sentence(overview.step.chain(overview.step.from(Gifts|Tue 1 Dec)|overview.step.until(Sun 27 Dec)))']],
    ['a campaign that starts today', regular, [{ ...friday, days: 0 }], [
        'overview.next: overview.step.today(Black Friday|00:00)']],
    ['a new regular version', regular, [step('regular', '', 'Fri 20 Nov', 2, false)], [
        'overview.next: overview.step.version.other(2|Fri 20 Nov|00:00)']],
    ['a live campaign, then another', sale, [gifts, back], [
        'overview.then: overview.step.takes(Gifts|Tue 1 Dec|00:00)',
        'overview.after: overview.step.back(Sun 27 Dec|00:00)']],
    ['a live campaign, then the regular menu', sale, [back], ['overview.then: overview.step.back(Sun 27 Dec|00:00)']],
] as const) {
    it('says what follows: ' + what, () => assert.deepEqual(lines(live, course), expected));
}
