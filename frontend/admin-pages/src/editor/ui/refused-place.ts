/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The place of a fault the engine found in the menu, as the person knows it: the part by the name the tree shows it
 * under, and the field by its label (`Weekender › Picture`). A path that names no part of the menu is said as the
 * engine said it, so the fault is never left unsaid.
 */
import { fieldOf, partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { LinkedThings } from '../domain/linked-things.ts';
import { placeAt } from '../domain/tree-paths.ts';
import type { Tree } from '../domain/tree.ts';
import { partName } from './tree-layout.ts';

const BETWEEN = ' › ';

export function refusedPlace(
    descriptions: Descriptions,
    linked: () => LinkedThings
): (path: string, tree: Tree) => string {
    return (path, tree) => {
        const place = placeAt(tree.parts, path);
        if (place === null) {
            return path;
        }
        const name = partName(descriptions, place.part, linked());
        const kind = partKind(descriptions, place.part.kind);
        const field = place.field === null || kind === null ? null : fieldOf(kind, place.field);

        return field === null ? name : name + BETWEEN + field.label;
    };
}
