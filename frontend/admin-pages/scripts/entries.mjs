/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */
// @ts-check

/*
 * What the build produces from this workspace: one ES module per mega menu admin page, `<page>.js`, the entry the
 * page's island names (`Hryvinskyi_MegaMenuAdminUi::js/admin-pages/<page>.js`). A page is added by adding its entry
 * to PAGES.
 *
 * Every specifier the page host's import map resolves stays out of the bundles: the UI library's three entry points
 * and the admin UI kit. The sources of both are refused: an output that would carry either fails the build, naming
 * it, since the page would then hold two copies with state no one shares.
 *
 * What every page shares — the page document, links, requests, wording and frame — comes from the kit through its
 * specifier, so no source of this workspace is bundled into two outputs: one page's module imported by another
 * fails the build.
 */
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIT, packageRoot } from './packages.mjs';

/** The UI library's three entry points. */
export const UI_LIBRARY = ['preact', 'preact/hooks', 'preact/jsx-runtime'];

/** Every specifier the page's import map resolves for an island. */
export const SHARED = [...UI_LIBRARY, '@hryvinskyi/admin-ui'];

/** Each page's output file and its entry module. */
export const PAGES = Object.freeze([
    { file: 'menus.js', entry: 'src/menus/main.tsx' },
    { file: 'editor.js', entry: 'src/editor/main-editor.tsx' },
]);

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export default {
    root,
    tsconfig: 'tsconfig.json',
    shared: SHARED.map((specifier) => ({ specifier })),
    refused: [
        {
            label: 'the UI library',
            directory: dirname(createRequire(resolve(root, 'package.json')).resolve('preact/package.json')),
        },
        { label: 'the admin UI kit', directory: packageRoot(KIT) },
    ],
    outputs: PAGES.map((page) => ({ ...page, external: SHARED })),
};
