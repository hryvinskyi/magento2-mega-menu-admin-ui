/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Asks the editor's endpoints for the icons of the shop's sets: a page of those found by words, and one by its name.
 * Both answer what the set's icons are drawn by once — `viewBox` and `attributes` — beside `icons`, each a name with
 * the outlines of its shapes. Of the attributes only those that say how a shape is filled or stroked are read: how
 * large an icon is is the screen's to say, and nothing else belongs in a drawing.
 */
import {
    at,
    filledText,
    items,
    oneOf,
    READ_DEADLINE_MS,
    record,
    text,
    wholeNumber,
    type Fields,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type { IconFinding } from '../application/ports.ts';
import type { DrawnIcon, IconLook, IconPaint } from '../domain/icons.ts';
import type { EditorEndpointName } from './editor-document.ts';

type PaintName = keyof IconPaint;

/** How each attribute is read. */
const PAINT: { readonly [K in PaintName]-?: (value: unknown, path: string) => NonNullable<IconPaint[K]> } = Object.freeze({
    fill: text,
    'fill-rule': (value: unknown, path: string) => oneOf(['nonzero', 'evenodd'], value, path),
    stroke: text,
    'stroke-width': text,
    'stroke-linecap': (value: unknown, path: string) => oneOf(['butt', 'round', 'square'], value, path),
    'stroke-linejoin': (value: unknown, path: string) => oneOf(['miter', 'round', 'bevel'], value, path),
    'stroke-miterlimit': text,
});

const isPaintName = (name: string): name is PaintName => Object.hasOwn(PAINT, name);

const lookOf = (answer: Fields): IconLook => {
    const path = at('$', 'attributes');
    const given = record(answer['attributes'], path);

    return {
        viewBox: filledText(answer['viewBox'], at('$', 'viewBox')),
        attributes: Object.keys(given).filter(isPaintName).reduce(
            (paint: IconPaint, name): IconPaint => ({ ...paint, [name]: PAINT[name](given[name], at(path, name)) }),
            {}
        ),
    };
};

const iconsOf = (answer: Fields): readonly DrawnIcon[] => items(answer['icons'], at('$', 'icons'), (value, path) => {
    const icon = record(value, path);

    return {
        name: filledText(icon['name'], at(path, 'name')),
        paths: items(icon['paths'], at(path, 'paths'), filledText),
    };
});

export function pageIconFinding(client: JsonClient, url: (name: EditorEndpointName) => string): IconFinding {
    const ask = async (name: EditorEndpointName, query: Record<string, string>, signal: AbortSignal): Promise<Fields> => {
        const address = url(name);
        const asked = address + (address.includes('?') ? '&' : '?') + new URLSearchParams(query).toString();

        return record(await client.get(asked, { signal, timeoutMs: READ_DEADLINE_MS }), '$');
    };
    const finding: IconFinding = {
        async find({ set, words, from }, signal) {
            const answer = await ask('icons', { set, words, offset: String(from) }, signal);

            return {
                look: lookOf(answer),
                icons: iconsOf(answer),
                sets: items(answer['sets'], at('$', 'sets'), (value, path) => {
                    const one = record(value, path);

                    return {
                        code: filledText(one['code'], at(path, 'code')),
                        found: wholeNumber(one['found'], at(path, 'found')),
                    };
                }),
            };
        },
        async named(set, name, signal) {
            const answer = await ask('icon', { set, name }, signal);
            const [icon] = iconsOf(answer);

            return icon === undefined ? null : { look: lookOf(answer), icon };
        },
    };

    return Object.freeze(finding);
}
