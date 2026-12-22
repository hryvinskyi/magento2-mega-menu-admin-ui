/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Lists the shop's catalogue once for the screen, in the store view the screen looks at, and hands where it stands
 * to every pane that reads it. Looking at another store view lists it again; leaving the screen gives up a listing
 * still on its way. Why a listing failed goes to the logger; the panes say it in their own words.
 */
import type { ComponentChildren, JSX } from 'preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import { BlockReads } from './use-block-read.ts';
import type { BlockReading, CatalogueListing } from '../application/ports.ts';
import { CatalogueStandingContext } from './catalogue-standing.ts';
import { useCatalogue } from './use-catalogue.ts';

export interface CatalogueProviderProps {
    readonly blocks?: BlockReading | undefined;
    /** The shop's catalogue; null where the shop cannot list it. */
    readonly listing: CatalogueListing | null;
    /** The store view the catalogue is named in; null when there is none. */
    readonly storeId: number | null;
    readonly logger: Logger;
    readonly children: ComponentChildren;
}

export function CatalogueProvider({ listing, storeId, logger, children, blocks }: CatalogueProviderProps): JSX.Element {
    const standing = useCatalogue(listing, storeId, logger);

    return (
        <CatalogueStandingContext.Provider value={standing}>
            <BlockReads.Provider value={{ storeId, reader: blocks, logger }}>{children}</BlockReads.Provider>
        </CatalogueStandingContext.Provider>
    );
}
