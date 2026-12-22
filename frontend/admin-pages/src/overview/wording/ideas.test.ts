/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken as words } from '../../test/spoken.ts';
import { ideasLine } from './ideas.ts';

const idea = (action: string, count: number, view: string | null, name: string | null = null) =>
    ({ action, count, view, name });

for (const [what, own, drafted, kinds, said] of [
    ['both sources', 2, 7,
        [idea('title', 1, 'Deutsch'), idea('translation', 5, 'Polski'), idea('regroup', 1, null, 'Bags')],
        'overview.ideas.both(Overview.ideas.own.other(2|overview.word.2)|overview.ideas.ai.other(7|overview.word.7|'
        + 'overview.idea.title.one(1|Deutsch|1)+overview.idea.translation.other(5|Polski|overview.word.5)+overview.idea.regroup.one(1|Bags|1)))'],
    ['the shop’s numbers alone', 12, 0, [], 'overview.ideas.alone(Overview.ideas.own.other(12|12))'],
    ['drafted alone', 0, 1, [idea('translation', 1, 'Polski')],
        'overview.ideas.alone(Overview.ideas.ai.one(1|1|overview.idea.translation.one(1|Polski|1)))'],
    ['a kind with no wording of its own', 0, 2, [idea('starter', 2, null)],
        'overview.ideas.alone(Overview.ideas.ai.other(2|overview.word.2|overview.idea.structure.other(2|overview.word.2)))'],
] as const) {
    it('tells the shop’s own numbers from what was drafted, and says what it is: ' + what, () => {
        assert.equal(ideasLine({ own, drafted, kinds, store: 1 }, words), said);
    });
}
