/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the shop's catalogue to the pane that adds from it: it is asked for once when the pane opens, in the store
 * view the pane adds in, and leaving the pane gives up the request still on its way. Why the listing failed goes to
 * the logger; the person reads the pane's own words.
 */
import { useEffect, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { CatalogueListing } from '../application/ports.ts';
import type { Catalogue } from '../domain/catalogue-rows.ts';

const UNLISTED = 'The shop\'s catalogue could not be listed.';

/** Where the catalogue stands: not asked for at all, on its way, listed, or not listed. */
export type CatalogueStanding =
    | { readonly kind: 'none' }
    | { readonly kind: 'loading' }
    | { readonly kind: 'listed'; readonly catalogue: Catalogue }
    | { readonly kind: 'failed' };

const NOT_ASKED: CatalogueStanding = { kind: 'none' };

/**
 * @param listing The shop's catalogue; null where the shop cannot list it.
 * @param storeId The store view the catalogue is named in; null when there is none.
 */
export function useCatalogue(listing: CatalogueListing | null, storeId: number | null, logger: Logger): CatalogueStanding {
    const [result, setResult] = useState<{ storeId: number; standing: CatalogueStanding }>();
    useEffect(() => {
        if (listing === null || storeId === null) {
            setResult(undefined);

            return undefined;
        }
        const request = createLatestRequest((error: unknown): void => logger.error(UNLISTED, error));
        const show = (standing: CatalogueStanding) => setResult({ storeId, standing });
        show({ kind: 'loading' });
        void request
            .run((signal) => listing.of(storeId, signal))
            .then((outcome) => settle(outcome, {
                done: (catalogue) => show({ kind: 'listed', catalogue }),
                failed: () => show({ kind: 'failed' }),
            }));

        return (): void => request.cancel();
    }, [listing, storeId, logger]);

    if (listing === null || storeId === null) {
        return NOT_ASKED;
    }

    return result?.storeId === storeId ? result.standing : { kind: 'loading' };
}
