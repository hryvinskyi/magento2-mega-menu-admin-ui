/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

interface Totals {
    readonly total: number;
    readonly previous: number | null;
    readonly phones: number;
    readonly hits: number;
}

export function shares({ total, previous, phones, hits }: Totals) {
    return {
        delta: previous && previous > 0 ? (total - previous) / previous : null,
        phones: total ? phones / total : 0,
        top: total ? hits / total : 0,
    };
}
