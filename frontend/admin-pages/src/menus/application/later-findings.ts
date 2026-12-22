/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Finds how much more of each menu's saved draft needs a look than the list was drawn with: what the server found in the
 * draft written whole, and one more when a bar takes a second line for any store view or customer group. That one is an
 * estimate while no bar measured in its own font takes a second line.
 */
import { estimated, measured, type Ruler } from '../../shared/domain/fit.ts';
import type { BarFont, DraftBars, LaterFindings, MenuBars, MoreFound } from './ports.ts';

/** What to measure with in the fonts given, once they are here or known not to come. */
type LoadRuler = (fonts: readonly BarFont[], signal: AbortSignal) => Promise<Ruler>;

function moreIn({ bars, warnings }: DraftBars, ruler: Ruler): MoreFound {
    const wrapped = bars.filter((bar) => measured(bar, ruler.width).wraps);
    return {
        count: warnings + (wrapped.length > 0 ? 1 : 0),
        estimated: wrapped.length > 0 && wrapped.every((bar) => estimated(bar, ruler)),
    };
}

export async function laterFindings(bars: MenuBars, load: LoadRuler, signal: AbortSignal): Promise<LaterFindings> {
    const { menus, fonts } = await bars.read(signal);
    const ruler = await load(fonts, signal);
    return new Map(menus.map((menu) => [menu.id, moreIn(menu, ruler)] as const).filter(([, { count }]) => count > 0));
}
