/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** What a suggestion does for the room in a bar, in whole pixels. */
import { changed, estimated, measured, type Bar, type Fix, type Ruler } from '../../shared/domain/fit.ts';
import type { Action, Item } from './review.ts';

export interface BarRoom {
    readonly view: number;
    readonly viewport: number;
    readonly room: number;
    /** What the bar needs now, and what it would need after the suggestion. */
    readonly width: number;
    readonly after: number;
    /** The font of the bar was not here to measure with. */
    readonly estimated: boolean;
}

/** The suggestions that change the width of a bar, as the bar check names them. */
const kinds: Partial<Record<Action, Fix['kind']>> = { move: 'move', title: 'title' };

export const aboutBar = ({ action }: Pick<Item, 'action'>) => kinds[action] !== undefined;

/**
 * An item leaves the bar of every store view, a title changes in the one that is reviewed. Of those bars the one with
 * the least room is told. Null when there is nothing true to say of it: the bar would take a second line all the
 * same, or an item would leave a bar that has room for it.
 */
export function roomFor(
    { action, target, proposed }: Pick<Item, 'action' | 'target' | 'proposed'>, store: number, bars: readonly Bar[],
    ruler: Ruler,
): BarRoom | null {
    const kind = kinds[action];
    if (!kind) return null;
    const pixels = (bar: Bar) => Math.round(measured(bar, ruler.width).width);
    const [tightest] = bars.flatMap(bar => {
        const left = changed(bar, { view: kind === 'title' ? store : bar.view, kind, part: target, current: '', proposed });
        return left ? [{
            view: bar.view, viewport: bar.viewport, room: bar.room, width: pixels(bar), after: pixels(left),
            estimated: estimated(bar, ruler),
        }] : [];
    }).sort((one, other) => (one.room - one.width) - (other.room - other.width));
    if (!tightest || tightest.after > tightest.room) return null;
    return kind === 'move' && tightest.width <= tightest.room ? null : tightest;
}
