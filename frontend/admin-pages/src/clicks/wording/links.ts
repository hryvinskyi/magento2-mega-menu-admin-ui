/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Destination } from '../domain/report.ts';
import type { Words } from './words.ts';

/** Where a link stands: "Bar", or the names down to its heading, or what it is where nothing heads it. */
export const placeOf = ({ path, place }: Pick<Destination, 'path' | 'place'>, { t }: Pick<Words, 't'>) =>
    [...path, ...(place ? [t('clicks.place.' + place)] : [])].join(' › ');
