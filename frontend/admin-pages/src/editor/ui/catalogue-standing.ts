/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the shop's catalogue stands for every pane of the screen that reads it: asked for once for the screen, in the
 * store view it is looking at, and read by the tree that names what a group brings and by the pane that adds from it.
 */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import type { CatalogueStanding } from './use-catalogue.ts';

/** The catalogue was never asked for: the standing of a screen that is handed no way to list it. */
const NOT_ASKED: CatalogueStanding = { kind: 'none' };

export const CatalogueStandingContext = createContext<CatalogueStanding>(NOT_ASKED);

export const useCatalogueStanding = (): CatalogueStanding => useContext(CatalogueStandingContext);

/** The catalogue once it is listed; null while it is not asked for, on its way, or not listed. */
export const listedCatalogue = (standing: CatalogueStanding): Catalogue | null =>
    standing.kind === 'listed' ? standing.catalogue : null;
