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
 * specifier. Importing one page's module from another fails the build.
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
    { file: 'overview.js', entry: 'src/overview/main.tsx' },
    { file: 'menus.js', entry: 'src/menus/main.tsx' },
    { file: 'editor.js', entry: 'src/editor/main-editor.tsx' },
    { file: 'versions.js', entry: 'src/versions/main-versions.tsx' },
    { file: 'suggestions.js', entry: 'src/suggestions/main.tsx' },
    { file: 'clicks.js', entry: 'src/clicks/main.tsx' },
]);

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const config = createRequire(import.meta.url)('../tsconfig.json');

/** The sources of the preview that other packages publish: the menu's protocol, the shared one and its editor's side. */
const PREVIEW = [
    'Hryvinskyi_MegaMenuApi/preview-protocol',
    'Hryvinskyi_StorefrontPreview/preview-protocol',
    'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor',
];

/**
 * The directories a published source may stand in, one for each layout its package may be installed in
 *
 * @param {string} specifier
 * @returns {string[]}
 */
function directoriesOf(specifier) {
    /** @type {string[]} */
    const places = config.compilerOptions.paths[specifier];

    return places.map((place) => dirname(place));
}

export default {
    root,
    tsconfig: 'tsconfig.json',
    shared: SHARED.map((specifier) => ({ specifier })),
    // Versions loads the editor's module only to run its checks, so their copies of this code share no state. Each
    // needs its own changes, scheduling and preview, whose state is that of the frames on its own page.
    // The overview's domain is calculations without state: the list of menus measures a bar with the same ones.
    bundledIntoEach: ['src/shared', 'src/overview/domain', ...PREVIEW.flatMap(directoriesOf)],
    refused: [
        {
            label: 'the UI library',
            directory: dirname(createRequire(resolve(root, 'package.json')).resolve('preact/package.json')),
        },
        { label: 'the admin UI kit', directory: packageRoot(KIT) },
    ],
    outputs: PAGES.map((page) => ({ ...page, external: SHARED })),
};
