/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the row under the editor's header says about the version on the screen: the badge that says how it stands
 * against what is live, the line that says what is live now or when a campaign takes over, and how each version is
 * named in the choice of the version. Each is chosen from the facts alone; the words are the page's.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { LiveVersion, MenuVersion, WordedMoment } from '../domain/menu-versions.ts';
import { badgeOf, lineOf, versionChoices, type VersionStanding } from './version-bar.ts';

const moment = (date: string, day: string, time: string): WordedMoment =>
    ({ at: `2026-11-${date.slice(0, 2)}T00:00:00+00:00`, date, day, time });

const NOV_3 = moment('03 Nov', 'Tue 03 Nov', '09:12');
const NOV_27 = moment('27 Nov', 'Fri 27 Nov', '00:00');
const NOV_30 = moment('30 Nov', 'Mon 30 Nov', '23:59');

const draft: MenuVersion = { id: 31, kind: 'draft', name: 'Regular menu', note: '', startsAt: null, endsAt: null, revision: 4 };
const friday: MenuVersion = { id: 40, kind: 'campaign', name: 'Black Friday', note: '', startsAt: NOV_27, endsAt: NOV_30, revision: 2 };
const undated: MenuVersion = { id: 41, kind: 'campaign', name: 'Spring', note: '', startsAt: null, endsAt: null, revision: 1 };
const live: LiveVersion = { number: 6, liveFrom: NOV_3, savedBy: 'admin' };

/** A publish made on this screen. */
const PUBLISHED_HERE = { at: '2026-12-22 01:45:14', date: '21 Dec', day: 'Mon 21 Dec', time: '17:45' };

const standing = (more: Partial<VersionStanding>): VersionStanding => ({
    opened: draft,
    live,
    changed: 0,
    pending: false,
    campaigns: true,
    meanwhile: { kind: 'menu', name: 'Main menu' },
    publishedAt: null,
    ...more,
});

describe('the badge of the version on the screen', () => {
    const rows: readonly (readonly [string, VersionStanding, ReturnType<typeof badgeOf>])[] = [
        ['a menu never published', standing({ live: null, changed: 3 }), { kind: 'fresh' }],
        ['a menu first published on this screen', standing({ live: null, publishedAt: PUBLISHED_HERE }), { kind: 'same' }],
        ['a campaign with its dates', standing({ opened: friday, changed: 2 }), { kind: 'scheduled', from: '27 Nov', to: '30 Nov' }],
        ['a campaign without dates yet', standing({ opened: undated, changed: 2 }), { kind: 'undated' }],
        ['a draft that differs from what is live', standing({ changed: 3 }), { kind: 'changed', count: 3 }],
        ['a draft that differs in nothing', standing({ changed: 0 }), { kind: 'same' }],
    ];

    for (const [what, given, said] of rows) {
        it(`says how ${what} stands`, () => {
            assert.deepEqual(badgeOf(given), said);
        });
    }
});

describe('the line beside the badge', () => {
    const rows: readonly (readonly [string, VersionStanding, ReturnType<typeof lineOf>])[] = [
        [
            'a menu never published',
            standing({ live: null }),
            { kind: 'fresh', meanwhile: { kind: 'menu', name: 'Main menu' } },
        ],
        [
            'a campaign with its dates',
            standing({ opened: friday, changed: 2 }),
            { kind: 'campaign', changed: 2, from: NOV_27, to: NOV_30 },
        ],
        ['a campaign without dates yet', standing({ opened: undated, changed: 1 }), { kind: 'campaignUndated', changed: 1 }],
        ['a dated campaign of a menu never published', standing({ opened: friday, live: null }), { kind: 'campaignWaits' }],
        ['a campaign of a menu whose first publish has its time', standing({ opened: undated, live: null, pending: true }), { kind: 'campaignUndated', changed: 0 }],
        ['a draft that differs from what is live', standing({ changed: 3 }), { kind: 'live', since: NOV_3 }],
        [
            'a draft changed again after it was published on this screen',
            standing({ changed: 1, publishedAt: PUBLISHED_HERE }),
            { kind: 'liveToday', since: PUBLISHED_HERE },
        ],
        ['a draft that is what is live, beside campaigns', standing({ changed: 0 }), { kind: 'liveThis', since: NOV_3, campaigns: true }],
        [
            'a draft that is what is live, with no campaign',
            standing({ changed: 0, campaigns: false }),
            { kind: 'liveThis', since: NOV_3, campaigns: false },
        ],
        [
            'a draft published on this screen',
            standing({ live: null, changed: 0, publishedAt: PUBLISHED_HERE }),
            { kind: 'liveThisToday', since: PUBLISHED_HERE },
        ],
    ];

    for (const [what, given, said] of rows) {
        it(`says what is live for ${what}`, () => {
            assert.deepEqual(lineOf(given), said);
        });
    }
});

describe('the choice of the version', () => {
    it('names the draft of a menu never published as its first draft, and each campaign by the day it takes over', () => {
        assert.deepEqual(versionChoices([draft, friday, undated], null, null), [
            { id: 31, saying: { kind: 'fresh' } },
            { id: 40, saying: { kind: 'campaign', name: 'Black Friday', from: 'Fri 27 Nov' } },
            { id: 41, saying: { kind: 'campaign', name: 'Spring', from: null } },
        ]);
    });

    it('names the draft as the regular menu’s once anything of it is live, here or before', () => {
        assert.deepEqual(versionChoices([draft], live, null), [{ id: 31, saying: { kind: 'draft' } }]);
        assert.deepEqual(versionChoices([draft], null, PUBLISHED_HERE), [{ id: 31, saying: { kind: 'draft' } }]);
    });
});
