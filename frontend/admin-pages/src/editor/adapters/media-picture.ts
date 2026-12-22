/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Choosing a picture in the shop's media browser, the dialog the admin already offers for its own images.
 *
 * The browser has no result of its own: it writes the file a person chose into an element it is given and tells it so.
 * This adapter makes that element, opens the browser on the address the page's document gives, and turns whatever is
 * written back into the path of the file below the media folder. That is a media address, the directive the shop's
 * pages understand (`{{media url="…"}}`), or the address of the page that decodes that directive.
 *
 * A gallery may close its dialog before the file arrives, because it fetches the file first. So a closed dialog is
 * not yet "nothing chosen": the adapter waits a while for an answer and gives up after it. The element it made is
 * taken away whatever the answer.
 */
import type { Timers } from '../application/autosave.ts';
import type { PictureChoosing } from '../application/ports.ts';

/** What the browser is given besides the address: how it tells the page it is closed, and the element it fills in. */
export interface MediaBrowserOptions {
    readonly closed: () => void;
    readonly targetElementId: string;
}

/** The part of the shop's media browser this adapter uses. */
export interface MediaBrowser {
    openDialog(url: string, width: number, height: number, title: string, options: MediaBrowserOptions): void;
}

const DIRECTIVE = /\{\{media url="([^"]+)"\}\}/;
const DECODER = /___directive\/([^/]+)/;
const MEDIA_FOLDER = '/media/';

/** The address segment that opens the gallery at the root of the media folder: the path `/`, as the admin encodes ids. */
const ROOT_OF_GALLERY = 'Lw--';

/** How long a closed dialog may still be answered before nothing is taken to have been chosen. */
const ANSWER_AFTER_CLOSE_MS = 15_000;

/** How often a closed dialog's element is read: a gallery tells it is filled in only to listeners of its own library. */
const READ_EVERY_MS = 250;

const DIALOG_WIDTH = 1000;
const DIALOG_HEIGHT = 600;

/** The text the address of a decoder page holds in place of its directive; null for an address that is no decoder's. */
function decodedDirective(answer: string): string | null {
    const encoded = DECODER.exec(answer)?.[1];
    if (encoded === undefined) {
        return null;
    }
    try {
        const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/').replace(/[,~]/g, '='));
        const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));

        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return null;
    }
}

/** The text of a path as the file is named, undone of the escapes an address puts into it. */
function unescaped(path: string): string {
    try {
        return decodeURIComponent(path);
    } catch {
        return path;
    }
}

/** The path below the media folder that a media address names; null for an address with no media folder in it. */
function pathOfAddress(answer: string): string | null {
    const folder = answer.indexOf(MEDIA_FOLDER);
    if (folder === -1) {
        return null;
    }
    const path = answer.slice(folder + MEDIA_FOLDER.length).split(/[?#]/)[0] ?? '';

    return path === '' ? null : unescaped(path);
}

/** The path of the file below the media folder that the browser's answer names; null when it names none. */
export function mediaPathOf(answer: string): string | null {
    const text = decodedDirective(answer) ?? answer;
    const directive = DIRECTIVE.exec(text)?.[1];

    return directive === undefined ? pathOfAddress(text) : directive;
}

/** Everything choosing a picture needs from outside. */
export interface MediaBrowserPictureDeps {
    /** The address of the browser's page; null for an admin whose role has no media gallery. */
    readonly address: string | null;
    /** Loads the shop's media browser; rejects when it cannot be loaded. */
    readonly browser: () => Promise<MediaBrowser>;
    readonly document: Document;
    readonly timers: Timers;
    /** The wording the dialog carries as its title. */
    readonly title?: string;
}

/** The address that opens the browser on the root of the gallery for the element with this id. */
const dialogAddress = (address: string, elementId: string): string =>
    `${address.endsWith('/') ? address : `${address}/`}target_element_id/${elementId}/current_tree_path/${ROOT_OF_GALLERY}/`;

/** Choosing a picture in the shop's media browser. */
export function mediaBrowserPictures(deps: MediaBrowserPictureDeps): PictureChoosing {
    let opened = 0;

    return {
        async choose(signal: AbortSignal, closed: () => void): Promise<string | null> {
            if (deps.address === null) {
                throw new Error('The media gallery is not available to this admin.');
            }
            const address = deps.address;
            const browser = await deps.browser();
            if (signal.aborted) {
                return null;
            }
            opened += 1;
            const elementId = `mega-menu-picture-${opened}`;
            const target = deps.document.createElement('input');
            target.type = 'hidden';
            target.id = elementId;
            deps.document.body.append(target);

            return new Promise<string | null>((resolve) => {
                let cancelWait = (): void => undefined;
                let done = false;
                const finish = (path: string | null): void => {
                    done = true;
                    cancelWait();
                    target.remove();
                    signal.removeEventListener('abort', leave);
                    resolve(path);
                };
                const leave = (): void => finish(null);
                const answered = (): void => {
                    const path = mediaPathOf(target.value);
                    if (path !== null) {
                        finish(path);
                    }
                };
                const waitForAnswer = (left: number): void => {
                    answered();
                    if (done) {
                        return;
                    }
                    cancelWait = deps.timers.after(READ_EVERY_MS, () => {
                        if (left > READ_EVERY_MS) {
                            waitForAnswer(left - READ_EVERY_MS);
                        } else {
                            leave();
                        }
                    });
                };
                target.addEventListener('change', answered);
                signal.addEventListener('abort', leave, { once: true });
                browser.openDialog(dialogAddress(address, elementId), DIALOG_WIDTH, DIALOG_HEIGHT, deps.title ?? '', {
                    targetElementId: elementId,
                    closed: (): void => {
                        if (done) {
                            return;
                        }
                        closed();
                        waitForAnswer(ANSWER_AFTER_CLOSE_MS);
                    },
                });
            });
        },
    };
}

/** How the page loads a module by name: the module loader's own signature. */
export type ModuleLoader = (
    names: readonly string[],
    ready: (...modules: readonly unknown[]) => void,
    failed: (error: unknown) => void
) => void;

const BROWSER_MODULE = 'mage/adminhtml/browser';

const isMediaBrowser = (module: unknown): module is MediaBrowser =>
    typeof module === 'object' && module !== null && 'openDialog' in module && typeof module.openDialog === 'function';

/** The media browser, loaded through the page's module loader on the first time it is asked for. */
export function amdMediaBrowser(load: ModuleLoader): () => Promise<MediaBrowser> {
    return () => new Promise<MediaBrowser>((resolve, reject) => {
        load(
            [BROWSER_MODULE],
            (module) => (isMediaBrowser(module)
                ? resolve(module)
                : reject(new Error(`The module ${BROWSER_MODULE} is no media browser.`))),
            (error) => reject(new Error(`The module ${BROWSER_MODULE} could not be loaded.`, { cause: error }))
        );
    });
}

/** The page's own module loader (`require`), or one that fails when the page has none. */
export function pageModuleLoader(page: Window): ModuleLoader {
    const loader: unknown = Reflect.get(page, 'require');

    return (names, ready, failed): void => {
        if (typeof loader !== 'function') {
            failed(new Error('The page has no module loader.'));

            return;
        }
        Reflect.apply(loader, undefined, [names, ready, failed]);
    };
}
