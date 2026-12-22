/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { usePage } from '@hryvinskyi/admin-ui';
import { catalogueRows, type Catalogue } from '../domain/catalogue-rows.ts';

/** Use the reference itself for edits so identifiers containing punctuation stay intact. */
export function useDestinations(catalogue: Catalogue | null) {
    const { t } = usePage().translator;
    const rows = catalogue && catalogueRows(catalogue);

    return rows ? [
        ...rows.categories.map((row) => ({ ...row, value: 'cat:' + row.reference['id'], label: row.nested })),
        ...rows.pages.map((row) => ({ ...row, value: 'cms:' + row.identifier, label: t('editor.block.page', row.label) })),
    ] : [];
}
