/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How the storefront render in the preview is fitted to the stage that holds it, and the screen it is drawn for.
 *
 * The theme chooses its layout from the width it is drawn at, so the storefront is drawn at the width of a screen —
 * whatever the stage's width is — and the whole frame is scaled down to the stage: the person sees that screen's
 * menu, smaller, or the phone drawer when requested. The viewport keeps its height as the stage scales.
 */
import { onScreen, PHONE } from './column-widths.ts';
import { isObject } from './field-values.ts';
import { firstSubmenu } from '../../shared/domain/submenu.ts';
import type { Descriptions } from './kind-descriptions.ts';
import type { Part } from './tree.ts';
import type { StoredObject } from './stored-values.ts';
import { barFromOf, type MenuDesign } from './menu-design.ts';
import { familyOfStore, type Breakpoint, type ThemedStore, type ThemeFamily } from './theme-family.ts';

/** The desktop viewport height before scaling. */
export const DESKTOP_HEIGHT = 640;

/** The width a storefront is drawn at when the shop names no theme family to read a screen from. */
const DESKTOP_WIDTH = 1280;

/** The narrowest screen the preview draws by itself: a small desktop's. */
const DESKTOP_FROM = 1024;

/** What the stage makes of the render. */
export interface FrameFit {
    /** Between 0 and 1: the render is never made bigger than it is drawn. */
    readonly scale: number;
    /** How tall the render is drawn, so that, scaled, it fills the stage. */
    readonly frameHeight: number;
    /** How far from the stage's left edge the render stands: a render narrower than the stage stands in its middle. */
    readonly left: number;
    /** The scale as a whole percentage, as the stage's foot reads it. */
    readonly percent: number;
}

/**
 * How a render is scaled to the stage, how tall it is drawn, and where it stands.
 *
 * A stage that has no width yet scales the render to nothing.
 *
 * @param stageWidth The stage's inner width, in pixels.
 * @param renderWidth The width of the screen the storefront is drawn at.
 * @param frameHeight The unscaled viewport height, in pixels.
 */
export function fitFrame(stageWidth: number, renderWidth: number, frameHeight: number): FrameFit {
    const scale = Number.isFinite(stageWidth) && renderWidth > 0
        ? Math.min(1, Math.max(0, stageWidth / renderWidth))
        : 0;

    return {
        scale,
        frameHeight,
        left: Math.max(0, Math.floor((stageWidth - renderWidth * scale) / 2)),
        percent: Math.round(scale * 100),
    };
}

export interface InspectorScreens {
    readonly code: string;
    readonly label: string;
    readonly current: string;
    /** Width overrides below the first bar breakpoint still participate in the grid cascade. */
    readonly narrower?: readonly Breakpoint[];
    readonly bars: readonly Breakpoint[];
}

/** Screens on which the selected store view draws a bar, in order of inheritance. */
export function inspectorScreens(
    families: readonly ThemeFamily[],
    stores: readonly ThemedStore[],
    storeId: number | null,
    design: MenuDesign
): InspectorScreens | null {
    const family = familyOfStore(families, stores.find((store) => store.id === storeId)) ?? families[0];
    if (family === undefined) {
        return null;
    }
    const ordered = [...family.breakpoints].sort((one, other) => one.width - other.width);
    const from = ordered.find((point) => point.name === barFromOf(design, family))?.width
        ?? ordered.find((point) => point.name === family.barFrom)?.width ?? 0;
    const bars = ordered.filter((point) => point.width >= from);
    const current = (bars.find((point) => point.width >= DESKTOP_FROM) ?? bars.at(-1))?.name;

    const narrower = ordered.filter(point => point.width < from);
    return current === undefined ? null : { code: family.code, label: family.label, current, bars, narrower };
}

/**
 * The width the storefront is drawn at while no screen has been picked: in the theme family of the store view
 * previewed, the first screen at which the menu is a bar — from where the Design makes it one — that is at least a
 * small desktop's; the widest of those screens when none is. A store view whose theme is of no family reads the
 * shop's first family; a shop with no family at all draws a desktop's width.
 *
 * @param families The theme families of the shop, in the order it registers them.
 * @param stores The store views of the shop, with their theme's family and widths.
 * @param storeId The store view the preview is drawn for.
 * @param design The menu's Design, which may move where the bar starts.
 */
export function previewWidth(
    families: readonly ThemeFamily[],
    stores: readonly ThemedStore[],
    storeId: number | null,
    design: MenuDesign
): number {
    return screenWidth(inspectorScreens(families, stores, storeId, design));
}

export function shownOn(values: StoredObject, family: string, screen: string): boolean {
    const devices = values['dev'];
    return onScreen(values['hide'], family, screen) !== true
        && (!isObject(devices) || devices[screen === PHONE ? 'm' : 'd'] !== false);
}

export const PHONE_WIDTH = 390;

export function fitPhone(stageWidth: number): FrameFit {
    const scale = 0.76;
    return {
        scale, frameHeight: 780, percent: Math.round(scale * 100),
        left: Math.max(0, Math.round((stageWidth - PHONE_WIDTH * scale) / 2)),
    };
}

export function chosenScreens(screens: InspectorScreens | null, choice: string | null): InspectorScreens | null {
    if (!screens || !choice || (choice !== PHONE && !screens.bars.some(point => point.name === choice))) {
        return screens;
    }
    return { ...screens, current: choice };
}

export function screenWidth(screens: InspectorScreens | null): number {
    return screens?.current === PHONE ? PHONE_WIDTH
        : screens?.bars.find(point => point.name === screens.current)?.width ?? DESKTOP_WIDTH;
}

export { firstSubmenu };

function selectedPath(parts: readonly Part[], selected: string): Part[] {
    for (const part of parts) {
        if (part.id === selected) return [part];
        const path = selectedPath(part.children, selected);
        if (path.length) return [...path, part];
    }
    return [];
}

/** The innermost submenu on the selected path, or the bar item itself for a plain link. */
export function previewOpener(descriptions: Descriptions, parts: readonly Part[], selected: string): Part | undefined {
    const path = selectedPath(parts, selected);
    return firstSubmenu(descriptions, path) ?? path.at(-1);
}
