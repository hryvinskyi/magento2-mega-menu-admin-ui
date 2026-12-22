/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** What a theme says about the type of its bar: the family as CSS names it, and the file that holds it. */
export interface DrawnType {
    readonly fontFamily: string;
    readonly fontUrl: string | null;
    readonly weight: number;
}

/** Measures texts in the fonts the themes draw their bars with, and names the types whose font did not arrive. */
export async function canvasMeasure<T extends DrawnType>(
    document: Document, types: readonly T[], signal: AbortSignal, fonts = new Map<T, string>()
) {
    const context = document.createElement('canvas').getContext('2d');
    const missing = new Set<T>();
    await Promise.all(types.map(async type => {
        if (!context) {
            missing.add(type);
            return;
        }
        if (!type.fontUrl || fonts.has(type)) {
            return;
        }
        try {
            const response = await fetch(type.fontUrl, {
                signal: AbortSignal.any([signal, AbortSignal.timeout(800)]), credentials: 'omit',
            });
            if (!response.ok) {
                missing.add(type);
                return;
            }
            const family = 'MenuBar' + crypto.randomUUID();
            const face = await new FontFace(family, await response.arrayBuffer(), { weight: String(type.weight) }).load();
            signal.throwIfAborted();
            document.fonts.add(face);
            fonts.set(type, family + ', ' + type.fontFamily);
        } catch {
            signal.throwIfAborted();
            missing.add(type);
        }
    }));
    const measure = (type: T, text: string, size: number, weight: number) => {
        if (!context) {
            return [...text].length * size * 0.55;
        }
        context.font = weight + ' ' + size + 'px ' + (fonts.get(type) ?? type.fontFamily);
        return context.measureText(text).width;
    };
    return { measure, missing };
}
