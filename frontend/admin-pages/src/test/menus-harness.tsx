/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page for tests: drawn from the page document the server prints, inside the providers the page gives it,
 * with every phrase of the page's contract (`Test/_contract/admin-pages/menus-phrases.json`) worded as its own key
 * followed by its first three placeholders, an admin in British English, and the page's own client over a JSON client
 * the test scripts: each request waits until the test answers it in the server's shape, or refuses it. An address the
 * page goes to is recorded in place of being opened. An export is answered at once with a file named for what it holds
 * (`<id>-shop-test.json` for one menu, `mega-menu-shop-test.json` for every one, holding four), and a file the page
 * saves is recorded in place of being downloaded.
 */
import { readFileSync } from 'node:fs';
import { render, type RenderResult } from '@testing-library/preact';
import {
    createTranslator,
    isRecord,
    KitProvider,
    type Kit,
    type Logger,
    type Translator,
} from '@hryvinskyi/admin-ui';
import { pageMenusClient } from '../menus/adapters/menus-client.ts';
import type { Downloads, ExportedFile, FindLaterFindings, MenuExports } from '../menus/application/ports.ts';
import { parseMenusDocument } from '../menus/adapters/menus-document.ts';
import { MenusIsland } from '../menus/ui/MenusIsland.tsx';
import { EXPORT_TEXT, menusDocument } from './menus-fixtures.ts';
import { scriptedClient, type ScriptedClient } from './scripted-client.ts';

const PHRASES = new URL('../../../../Test/_contract/admin-pages/menus-phrases.json', import.meta.url);

export const LOCALE = 'en_GB';

/** The page's phrase keys, as its contract lists them. */
export function menusKeys(): readonly string[] {
    const value: unknown = JSON.parse(readFileSync(PHRASES, 'utf8'));
    const keys: unknown = isRecord(value) ? value['keys'] : undefined;
    if (!Array.isArray(keys) || !keys.every((key: unknown): key is string => typeof key === 'string')) {
        throw new Error('menus-phrases.json: expected {"keys": [string, …]}');
    }
    return keys;
}

/** A phrase as these tests word it: its key, then its placeholders, so filled values show after the key. */
export const menusWording = (key: string): string => `${key} %1 %2 %3`;

/** Every phrase of the contract, worded as these tests word them. */
export const menusPhrases = (): Readonly<Record<string, string>> =>
    Object.fromEntries(menusKeys().map((key) => [key, menusWording(key)]));

/** The page's translator as these tests word it; every phrase it lacks is added to `missing`. */
export function menusTranslator(missing: Set<string> = new Set<string>()): Translator {
    return createTranslator({
        locale: LOCALE,
        phrases: new Map(Object.entries(menusPhrases())),
        onMissing: (key: string): void => void missing.add(key),
    });
}

/** The kit as a test provides it: its retry action worded, its other phrases read as their keys. */
export function testKit(): Kit {
    return {
        locale: LOCALE,
        translator: createTranslator({
            locale: LOCALE,
            phrases: new Map([['kit.state.retry', 'Try again']]),
            onMissing: () => undefined,
        }),
    };
}

export interface DrawnMenus extends RenderResult {
    readonly script: ScriptedClient;
    /** What the page logged as a fault. */
    readonly errors: readonly string[];
    /** The phrases the page asked for that its contract lacks. */
    readonly missing: ReadonlySet<string>;
    /** The addresses the page went to, in order. */
    readonly opened: readonly string[];
    /** The files the page saved, each as its name and its text, in order. */
    readonly saved: readonly (readonly [string, string])[];
}

/** Exports answered at once: one menu's file named for its id, every menu's in one file of four. */
const answeredExports: MenuExports = {
    one: async (id: number): Promise<ExportedFile> => ({ fileName: `${id}-shop-test.json`, text: EXPORT_TEXT, count: 1 }),
    all: async (): Promise<ExportedFile> => ({ fileName: 'mega-menu-shop-test.json', text: EXPORT_TEXT, count: 4 }),
};

/** Drafts that are still being looked at. */
const looking: FindLaterFindings = () => new Promise(() => undefined);

/** The Menus page drawn from its first data, as the page prints it; `later` finds what is told once it is drawn. */
export function drawMenus(data: unknown, later: FindLaterFindings = looking): DrawnMenus {
    const script = scriptedClient();
    const errors: string[] = [];
    const missing = new Set<string>();
    const logger: Logger = {
        error: (message: string): void => {
            const key = /no phrase "([^"]+)"/.exec(message)?.[1];
            if (key === undefined) {
                errors.push(message);
            } else {
                missing.add(key);
            }
        },
    };
    const document = parseMenusDocument(menusDocument(data, menusPhrases()));
    const client = pageMenusClient(script.client, document.url, document.data);
    const opened: string[] = [];
    const saved: (readonly [string, string])[] = [];
    const downloads: Downloads = { save: (fileName, text) => void saved.push([fileName, text]) };
    const result = render(
        <KitProvider kit={testKit()}>
            <MenusIsland
                document={document}
                client={client}
                later={later}
                exports={answeredExports}
                downloads={downloads}
                logger={logger}
                open={(address) => void opened.push(address)}
            />
        </KitProvider>,
    );
    return { ...result, script, errors, missing, opened, saved };
}
