/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The mark of a part with no title of its own in the store view the screen is looked at in, while that store view
 * reads another language than the default one: the default title shows there, which the mark says, naming both.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { untranslatedIn, type StoreWording } from '../domain/part-title.ts';
import type { PartMarking } from './tree-marks.ts';

export const untranslatedMarking = (
    descriptions: Descriptions,
    view: StoreWording,
    t: Translator['t']
): PartMarking => {
    const label = t('editor.tree.untranslated', view.name, view.defaultName);

    return (part) => (untranslatedIn(descriptions, part, view) ? [{ icon: 'translate', tone: 'warning', label }] : []);
};
