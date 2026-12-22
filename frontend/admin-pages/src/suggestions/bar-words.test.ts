/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { inWords } from './bar-words.ts';

const words = { t: (key: string, ...args: readonly (string | number)[]) => [key, ...args].join(' '), n: (value: number) => `<${value}>` };
const room = { view: 2, viewport: 1024, room: 944, width: 942, after: 869, estimated: false };
const title = { action: 'title', current: 'Geschenkgutscheine', proposed: 'Gutscheine', reason: 'Long.', note: 'Only here.',
    letters: 'Eighteen', longest: true } as const;

it('a move adds what the bar lacks to its reason, and the width that is left as its note', () => {
    const move = { action: 'move', current: 'Journal', proposed: 'About', reason: 'Few clicks.', note: '', letters: '', longest: false } as const;
    assert.deepEqual(inWords(move, { ...room, width: 997, after: 886 }, 'Polski', words), {
        reason: 'Few clicks. suggest.barMove Polski <53> 1024 Journal', note: 'suggest.barAfter Polski <886> <944>',
    });
});

it('a shorter title says what its bar has to spare or lacks, and whether it is the longest there', () => {
    const said = (item: object, width: number) => inWords({ ...title, ...item }, { ...room, width }, 'Deutsch', words);
    assert.deepEqual(said({}, 942), {
        reason: 'suggest.spareLongest Eighteen Deutsch <2> 1024 Gutscheine <75>', note: 'Only here.',
    });
    assert.equal(said({ longest: false }, 944).reason, 'suggest.spare Eighteen Deutsch <0> 1024 Gutscheine <75>');
    assert.equal(said({}, 945).reason, 'suggest.lacksLongest Eighteen Deutsch <1> 1024 Gutscheine');
    assert.equal(said({ longest: false }, 950).reason, 'suggest.lacks Eighteen Deutsch <6> 1024 Gutscheine');
});

it('a title that came without its length in words keeps the reason it came with', () => {
    assert.deepEqual(inWords({ ...title, letters: '' }, room, 'Deutsch', words), { reason: 'Long.', note: 'Only here.' });
});

it('figures that were not measured in the font of the bar are said to be an estimate, beside them', () => {
    const move = { action: 'move', current: 'Journal', proposed: 'About', reason: 'Few clicks.', note: '', letters: '', longest: false } as const;
    const reason = (item: Parameters<typeof inWords>[0]) => inWords(item, { ...room, estimated: true }, 'Polski', words).reason;
    assert.match(reason(move), /^Few clicks\. suggest\.barMove .* bar\.estimated$/);
    assert.match(reason(title), /^suggest\.spareLongest .* bar\.estimated$/);
    assert.equal(reason({ ...title, letters: '' }), 'Long.', 'nothing measured is said');
});
