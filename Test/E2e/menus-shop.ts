import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freeing, givingBack, headersIn, shopHeaders } from './shop-headers';
import type { ShopHeaders } from './shop-headers';
import { CLEAN_CACHES, READ_SETTINGS_AGAIN, php, runInShop, shellWord } from './shop-shell';

/**
 * Every field of the module's section that is stored. Saving the section in the admin writes all of them, whichever
 * one a person changed, so all of them are noted before the flows and given back after.
 */
const SECTION_FIELDS = [
    'hryvinskyi_mega_menu/general/enabled',
    'hryvinskyi_mega_menu/general/adapter',
    'hryvinskyi_mega_menu/catalog/include_in_menu',
    'hryvinskyi_mega_menu/catalog/unavailable',
    'hryvinskyi_mega_menu/catalog/empty',
    'hryvinskyi_mega_menu/loading/images',
    'hryvinskyi_mega_menu/loading/submenus',
    'hryvinskyi_mega_menu/loading/hover_delay',
    'hryvinskyi_mega_menu/versions/keep',
    'hryvinskyi_mega_menu/developer/log',
    'hryvinskyi_mega_menu/checks/addresses',
] as const;

/**
 * Every menu a flow makes carries this in its name, so its identifier starts with `admin-flow`: what the flows leave
 * behind is found by that and by nothing else, and a menu that was in the shop before them is never touched.
 */
export const FLOW_NAME = 'Admin flow';

/** The identifier every menu of a flow starts with. */
export const FLOW_IDENTIFIER = 'admin-flow';

/** The tables that hold the menus, their versions, placement, pending writes and address checks. */
const MENU_TABLES = [
    'hryvinskyi_mega_menu',
    'hryvinskyi_mega_menu_store',
    'hryvinskyi_mega_menu_header',
    'hryvinskyi_mega_menu_written',
    'hryvinskyi_mega_menu_stale',
    'hryvinskyi_mega_menu_version',
    'hryvinskyi_mega_menu_address_check',
] as const;

/** A menu the shop was given for a flow. */
export interface MadeMenu {
    readonly id: number;
    readonly code: string;
}

/** A draft's tree as the engine stores it. */
export interface DraftDocument {
    readonly v: 1;
    readonly kids: readonly Record<string, unknown>[];
}

/** What a flow asks of the shop when it needs a menu to start from. */
export interface MenuToMake {
    /** Starts with `Admin flow`; the name is printed in a script, so it holds letters, digits, spaces and brackets only. */
    readonly name: string;
    /** Placed in the default store view's header, or by hand. */
    readonly place: 'header' | 'manual';
    /** The menu starts as the catalogue's tree or as an empty bar. */
    readonly seed: 'catalogue' | 'empty';
    /** Published at once, so it is live. */
    readonly live: boolean;
}

/**
 * What a run changed in the shop, kept on disk so a run that died is undone by the next one. It is the record the
 * storefront menu's browser runs keep in the same file, with the same members, so the two kinds of run take turns on
 * the shop and each recognises the other's lock.
 */
interface Changes {
    pid: number;
    /** The value each changed setting had before, `null` where the shop held none of its own. */
    settings: Record<string, string | null>;
    customers: string[];
    /** Who holds the shop: the admin's flows write it, so only they undo what they left behind. */
    owner?: string;
    /** The rows of each menu table before the flows ran. */
    tables?: Record<string, number>;
    /** The menus the shop's headers showed before the run, which it gives back. */
    headers?: ShopHeaders;
}

const OWNER = 'admin-flows';
const CHANGES_FILE = path.join(os.tmpdir(), 'magento-mega-menu-browser-sample.json');
const SETTING_PATH = /^[a-z0-9_]+\/[a-z0-9_]+\/[a-z0-9_]+$/;
const SETTING_VALUE = /^[A-Za-z0-9_-]*$/;
const MENU_NAME = /^[A-Za-z0-9 ()-]+$/;
/**
 * How long a file of flows waits for the shop. Files take it one after another and the file that lets go is often the
 * one that takes it again, so a file may wait for a whole run of the others: the wait is longer than that run.
 */
const LOCK_WAIT_MS = 2_400_000;

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** A text as a PHP single-quoted string, whatever it holds. */
const phpString = (text: string): string => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

function isAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);

        return true;
    } catch {
        return false;
    }
}

function tablesOf(value: unknown): Record<string, number> | undefined {
    if (!isRecord(value)) {
        return undefined;
    }
    const tables: Record<string, number> = {};

    for (const [name, rows] of Object.entries(value)) {
        if (typeof rows === 'number') {
            tables[name] = rows;
        }
    }

    return tables;
}

function readChanges(): Changes | null {
    let text: string;

    try {
        text = fs.readFileSync(CHANGES_FILE, 'utf8');
    } catch {
        return null;
    }
    const parsed: unknown = JSON.parse(text);

    if (!isRecord(parsed) || typeof parsed['pid'] !== 'number') {
        throw new Error(`${CHANGES_FILE} does not hold what a run of the menu's browser tests writes; remove it.`);
    }
    const settings: Record<string, string | null> = {};
    const stored = parsed['settings'];

    if (isRecord(stored)) {
        for (const [name, value] of Object.entries(stored)) {
            if (SETTING_PATH.test(name) && (value === null || (typeof value === 'string' && SETTING_VALUE.test(value)))) {
                settings[name] = value;
            }
        }
    }
    const owner = parsed['owner'];
    const tables = tablesOf(parsed['tables']);

    return {
        pid: parsed['pid'],
        settings,
        customers: [],
        ...(typeof owner === 'string' ? { owner } : {}),
        ...(tables === undefined ? {} : { tables }),
        headers: headersIn(parsed['headers']),
    };
}

/** The script that gives each setting the value it had: its own value again, or none of its own. */
function restoring(settings: Readonly<Record<string, string | null>>): string {
    const lines = Object.entries(settings).map(([name, value]) => (value === null
        ? `$writer->delete(${JSON.stringify(name)});`
        : `$writer->save(${JSON.stringify(name)}, ${JSON.stringify(value)});`));

    return lines.length === 0 ? '' : php([
        '$writer = $objects->get(\\Magento\\Framework\\App\\Config\\Storage\\WriterInterface::class);',
        ...lines,
        READ_SETTINGS_AGAIN,
    ].join('\n'));
}

/**
 * The shop as the admin's browser flows use it: the module's menus and settings, which the flows make and change
 * through the admin's own pages. One run at a time holds it — a lock file on this machine, released when the tests
 * of a file are done — and whatever a run made or changed is undone when it lets go, or by the next run when it died
 * holding it. Letting go also checks that every menu table holds the rows it held before.
 */
export class MenusShop {
    private readonly magentoRoot: string;
    private changes: Changes | null = null;
    /** Every row of the module's settings in the configuration before the flows ran, as lines of text. */
    private settingRows: string[] | null = null;

    /** @param magentoRoot The directory of the installation, which holds `app/etc` */
    constructor(magentoRoot: string) {
        this.magentoRoot = magentoRoot;
    }

    /**
     * Waits until no other run holds the shop, then notes what the flows will change and clears what an earlier run left.
     * The shop's own menus leave the headers for as long as the flows run, so a flow starts from the theme's own menu.
     */
    async open(): Promise<void> {
        await this.lock();
        await this.removeMade();
        const held = this.held();

        held.tables = await this.tableRows();
        this.settingRows = await this.storedSettings();
        Object.assign(held.settings, await this.storedValues(SECTION_FIELDS));
        held.headers = await shopHeaders(this.magentoRoot);
        this.save();
        await runInShop(this.magentoRoot, [freeing(held.headers), CLEAN_CACHES].join('\n'));
    }

    /** Undoes every change of this run, proves the menu tables are as they were, and lets the next run in. */
    async close(): Promise<void> {
        const changes = this.changes;

        if (changes === null) {
            return;
        }
        try {
            await this.undo(changes);
            const now = await this.tableRows();

            for (const [table, rows] of Object.entries(changes.tables ?? {})) {
                if (now[table] !== rows) {
                    throw new Error(`The table ${table} holds ${String(now[table])} rows after the flows, and held ${String(rows)} before.`);
                }
            }
            const settings = await this.storedSettings();

            if (JSON.stringify(settings) !== JSON.stringify(this.settingRows)) {
                throw new Error(
                    `The module's settings are not as they were: ${JSON.stringify(settings)} instead of ${JSON.stringify(this.settingRows)}.`,
                );
            }
        } finally {
            this.changes = null;
            this.settingRows = null;
            fs.rmSync(CHANGES_FILE, { force: true });
        }
    }

    /** Makes a menu through the engine's own contracts, so a flow that needs one starts from it. */
    async makeMenu(spec: MenuToMake): Promise<MadeMenu> {
        this.held();
        if (!spec.name.startsWith(FLOW_NAME) || !MENU_NAME.test(spec.name)) {
            throw new Error(`A flow's menu is named "${FLOW_NAME} …" in letters, digits, spaces and brackets: ${spec.name}`);
        }
        const printed = await runInShop(this.magentoRoot, [
            php([
                '$store = $objects->get(\\Magento\\Store\\Model\\StoreManagerInterface::class)->getDefaultStoreView();',
                `$stores = ${spec.place === 'header' ? '[(int) $store->getId()]' : '[]'};`,
                '$new = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\NewMenuFactoryInterface::class)',
                `    ->create(${JSON.stringify(spec.name)}, ${JSON.stringify(spec.place)}, $stores, ${JSON.stringify(spec.seed)});`,
                '$menu = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\MenuManagementInterface::class)->create($new, \'browser tests\');',
                spec.live
                    ? '$objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\PublishingInterface::class)->publish((int) $menu->getId(), \'browser tests\');'
                    : '',
                'echo json_encode([\'id\' => (int) $menu->getId(), \'code\' => $menu->getCode()]);',
            ].join('\n')),
            CLEAN_CACHES,
        ].join('\n'));
        const parsed: unknown = JSON.parse(printed.trim());

        if (!isRecord(parsed) || typeof parsed['id'] !== 'number' || typeof parsed['code'] !== 'string') {
            throw new Error(`The shop answered no menu: ${printed}`);
        }

        return { id: parsed['id'], code: parsed['code'] };
    }

    /**
     * Gives a menu's draft the tree of the document, through the engine's own contract, the way an admin who saved it in
     * another editor would have. Without a revision the save never counts as stale.
     */
    async setDraft(menuId: number, tree: DraftDocument): Promise<void> {
        this.held();
        await runInShop(this.magentoRoot, php([
            '$tree = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\TreeParserInterface::class)',
            `    ->parse(${phpString(JSON.stringify(tree))});`,
            `$menuId = ${String(menuId)};`,
            '$draft = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Version\\MenuVersionsInterface::class)->draftOf($menuId);',
            '$content = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Version\\DraftContentFactoryInterface::class)',
            '    ->create($tree, $draft->getDesign(), $draft->getPlacement());',
            `$objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Version\\VersionEditingInterface::class)->saveDraft($menuId, $content, 'another admin');`,
        ].join('\n')));
    }

    /** The tree a menu's draft holds now, as the document the engine stores. */
    async draftOf(menuId: number): Promise<DraftDocument> {
        this.held();
        const printed = await runInShop(this.magentoRoot, php([
            '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
            '$select = $connection->select()->from($connection->getTableName(\'hryvinskyi_mega_menu_version\'), [\'tree\'])',
            `    ->where('menu_id = ?', ${String(menuId)})->where('kind = ?', 'draft');`,
            'echo (string) $connection->fetchOne($select);',
        ].join('\n')));
        const parsed: unknown = JSON.parse(printed.trim());

        if (!isRecord(parsed) || !Array.isArray(parsed['kids'])) {
            throw new Error(`The shop answered no draft: ${printed}`);
        }

        return { v: 1, kids: parsed['kids'].filter(isRecord) };
    }

    /** Publishes a menu's draft with the console command, as an operator does. */
    async publish(code: string): Promise<void> {
        this.held();
        await runInShop(this.magentoRoot, [
            `bin/magento hryvinskyi:mega-menu:publish ${shellWord(code)} < /dev/null > /dev/null`,
            CLEAN_CACHES,
        ].join('\n'));
    }

    /** Places a menu in the header of the default store view with the console command. */
    async placeInHeader(code: string): Promise<void> {
        this.held();
        await runInShop(this.magentoRoot, [
            `bin/magento hryvinskyi:mega-menu:place ${shellWord(code)} --store=default < /dev/null > /dev/null`,
            CLEAN_CACHES,
        ].join('\n'));
    }

    /** Gives the settings the flows change the values they had when the shop was opened, and cleans the caches that held the changed ones. */
    async restoreSettings(): Promise<void> {
        await runInShop(this.magentoRoot, [restoring(this.held().settings), CLEAN_CACHES].join('\n'));
    }

    /** The identifiers of the menus the shop holds now, in the order the engine lists them. */
    async identifiers(): Promise<string[]> {
        const printed = await runInShop(this.magentoRoot, php([
            '$codes = [];',
            'foreach ($objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\MenuRepositoryInterface::class)->getList() as $menu) {',
            '    $codes[] = $menu->getCode();',
            '}',
            'echo json_encode($codes);',
        ].join('\n')));
        const parsed: unknown = JSON.parse(printed.trim());

        if (!Array.isArray(parsed) || parsed.some(code => typeof code !== 'string')) {
            throw new Error(`The shop answered no list of identifiers: ${printed}`);
        }

        return parsed.map(String);
    }

    /**
     * Deletes every menu of the flows, whoever made it, and lets the engine's own pass clear the mark a change of a
     * setting leaves on the written menus, as the shop's scheduler would.
     */
    async removeMade(): Promise<void> {
        await runInShop(this.magentoRoot, [
            php([
                '$menus = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\MenuManagementInterface::class);',
                'foreach ($objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\MenuRepositoryInterface::class)->getList() as $menu) {',
                `    if (str_starts_with($menu->getCode(), ${JSON.stringify(FLOW_IDENTIFIER)})) {`,
                '        $menus->delete($menu->getId(), \'browser tests\');',
                '    }',
                '}',
                '$objects->get(\\Hryvinskyi\\MegaMenu\\Cron\\FollowChanges::class)->execute();',
            ].join('\n')),
            CLEAN_CACHES,
        ].join('\n'));
    }

    private held(): Changes {
        if (this.changes === null) {
            throw new Error('The shop is not open: a file of flows opens it before its first test.');
        }

        return this.changes;
    }

    private save(): void {
        fs.writeFileSync(CHANGES_FILE, JSON.stringify(this.held()));
    }

    private async lock(): Promise<void> {
        const until = Date.now() + LOCK_WAIT_MS;
        const mine: Changes = { pid: process.pid, settings: {}, customers: [], owner: OWNER };

        for (;;) {
            try {
                fs.writeFileSync(CHANGES_FILE, JSON.stringify(mine), { flag: 'wx' });
                this.changes = mine;

                return;
            } catch (error) {
                if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) {
                    throw error;
                }
            }
            const other = readChanges();

            if (other !== null && !isAlive(other.pid)) {
                if (other.owner !== OWNER) {
                    throw new Error(
                        `A run of the storefront menu's browser tests (process ${String(other.pid)}) died holding the shop: `
                        + 'run those tests once, which undo what it left, or remove '
                        + `${CHANGES_FILE} when its sample menus are gone.`,
                    );
                }
                // A run of these flows died holding the shop: give back its settings and its menus, then take its place.
                await this.undo(other);
                fs.rmSync(CHANGES_FILE, { force: true });
                continue;
            }
            if (Date.now() > until) {
                throw new Error(`Another run (process ${String(other?.pid)}) has held the shop for forty minutes.`);
            }
            await sleep(1_000);
        }
    }

    private async undo(changes: Changes): Promise<void> {
        await runInShop(this.magentoRoot, [restoring(changes.settings), CLEAN_CACHES].join('\n'));
        await this.removeMade();
        await runInShop(this.magentoRoot, [givingBack(changes.headers ?? {}), CLEAN_CACHES].join('\n'));
    }

    private async tableRows(): Promise<Record<string, number>> {
        const printed = await runInShop(this.magentoRoot, php([
            '$resource = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class);',
            '$connection = $resource->getConnection();',
            '$rows = [];',
            `foreach (${JSON.stringify(MENU_TABLES)} as $table) {`,
            '    $rows[$table] = (int) $connection->fetchOne(\'SELECT COUNT(*) FROM \' . $resource->getTableName($table));',
            '}',
            'echo json_encode($rows);',
        ].join('\n')));
        const rows = tablesOf(JSON.parse(printed.trim()));

        if (rows === undefined || Object.keys(rows).length !== MENU_TABLES.length) {
            throw new Error(`The shop answered no row counts: ${printed}`);
        }

        return rows;
    }

    /** Every row of the module's settings, whatever its scope, as `scope/scope id/path = value` lines in a fixed order. */
    private async storedSettings(): Promise<string[]> {
        const printed = await runInShop(this.magentoRoot, php([
            '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
            '$select = $connection->select()->from($connection->getTableName(\'core_config_data\'), [\'scope\', \'scope_id\', \'path\', \'value\'])',
            '    ->where(\'path LIKE ?\', \'hryvinskyi_mega_menu/%\')->order([\'scope\', \'scope_id\', \'path\']);',
            '$lines = [];',
            'foreach ($connection->fetchAll($select) as $row) {',
            '    $lines[] = $row[\'scope\'] . \'/\' . $row[\'scope_id\'] . \'/\' . $row[\'path\'] . \' = \' . (string) $row[\'value\'];',
            '}',
            'echo json_encode($lines);',
        ].join('\n')));
        const parsed: unknown = JSON.parse(printed.trim());

        if (!Array.isArray(parsed) || parsed.some(line => typeof line !== 'string')) {
            throw new Error(`The shop answered no settings: ${printed}`);
        }

        return parsed.map(String);
    }

    /** The value each setting has in the default scope, `null` for one the shop holds no row of. */
    private async storedValues(names: readonly string[]): Promise<Record<string, string | null>> {
        const printed = await runInShop(this.magentoRoot, php([
            '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
            '$select = $connection->select()->from($connection->getTableName(\'core_config_data\'), [\'path\', \'value\'])',
            `    ->where('path IN (?)', ${JSON.stringify(names)})->where('scope = ?', 'default')->where('scope_id = ?', 0);`,
            '$stored = $connection->fetchPairs($select);',
            '$values = [];',
            `foreach (${JSON.stringify(names)} as $name) {`,
            '    $values[$name] = array_key_exists($name, $stored) ? $stored[$name] : null;',
            '}',
            'echo json_encode($values);',
        ].join('\n')));
        const parsed: unknown = JSON.parse(printed.trim());

        if (!isRecord(parsed)) {
            throw new Error(`The shop answered no stored values: ${printed}`);
        }
        const values: Record<string, string | null> = {};

        for (const name of names) {
            const value = parsed[name];

            if (value !== null && !(typeof value === 'string' && SETTING_VALUE.test(value))) {
                throw new Error(`${name} holds a value a flow cannot give back: ${String(value)}`);
            }
            values[name] = value;
        }

        return values;
    }
}
