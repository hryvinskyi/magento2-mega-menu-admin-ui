/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the drawer of icons shows as answers come: the icon chosen now before the others of its set, a further page
 * after what is shown, and nothing of a search that failed.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DrawnIcon } from '../domain/icons.ts';
import { hasMoreIcons, iconSearchReducer, openIconSearch, visibleIcons, type IconSearchEvent, type IconSearchState } from './icon-search.ts';

const icon = (name: string): DrawnIcon => ({ name, paths: ['M0 0h1'] });
const LOOK = { viewBox: '0 0 24 24', attributes: {} };
const counted = (lines: number) => [{ code: 'shapes', found: 9 }, { code: 'lines', found: lines }];

const after = (...events: readonly IconSearchEvent[]): IconSearchState =>
    events.reduce(iconSearchReducer, openIconSearch('lines'));
const page = (names: readonly string[], total: number, over: { from?: number; words?: string; chosen?: string } = {}): IconSearchEvent => ({
    type: 'found',
    from: over.from ?? 0,
    words: over.words ?? '',
    answer: { look: LOOK, icons: names.map(icon), sets: counted(total) },
    chosen: over.chosen === undefined ? null : { set: 'lines', icon: icon(over.chosen) },
});
const names = (state: IconSearchState): readonly string[] => visibleIcons(state).map((one) => one.name);

describe('the icons the drawer shows', () => {
    it('are led by the chosen one while nothing is typed, and hold it once when its own page comes', () => {
        const opened = after(page(['a', 'b'], 4, { chosen: 'house' }));

        assert.deepEqual(names(opened), ['house', 'a', 'b']);
        assert.deepEqual(names(iconSearchReducer(opened, page(['c', 'house'], 4, { from: 2 }))), ['house', 'a', 'b', 'c']);
    });

    it('are only what is found for typed words, and only another set’s own in another set', () => {
        const opened = after(page(['a', 'b'], 4, { chosen: 'house' }));

        assert.deepEqual(names(iconSearchReducer(opened, page(['b'], 1, { words: 'b' }))), ['b']);
        assert.deepEqual(
            names([{ type: 'choseSet', set: 'shapes' } as const, page(['x'], 4)].reduce(iconSearchReducer, opened)),
            ['x'],
        );
    });

    it('go on while the set has more of them than have come, not counting the chosen one twice', () => {
        const opened = after(page(['a', 'b'], 3, { chosen: 'house' }));

        assert.ok(hasMoreIcons(opened));
        assert.ok(!hasMoreIcons(iconSearchReducer(opened, page(['house'], 3, { from: 2 }))));
    });

    it('stay when a further page fails, and go when a search does', () => {
        const opened = after(page(['a', 'b'], 4));
        const failure = { kind: 'network', reason: null } as const;

        assert.deepEqual(names(iconSearchReducer(opened, { type: 'failed', from: 2, failure })), ['a', 'b']);
        assert.deepEqual(names(iconSearchReducer(opened, { type: 'failed', from: 0, failure })), []);
    });
});
