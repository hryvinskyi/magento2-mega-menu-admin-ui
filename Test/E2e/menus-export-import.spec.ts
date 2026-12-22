import fs from 'node:fs';
import path from 'node:path';
import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

const DAY = String.raw`\d{1,2} [A-Z][a-z]{2}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

test(
    'a menu exported from its row downloads as a file named after its identifier and the shop, and choosing that file in Import shows what it holds and imports it as a draft',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }, testInfo) => {
        await shop.makeMenu({ name: 'Admin flow export', place: 'header', seed: 'catalogue', live: true });
        await menusPage.openFromMenu();
        const host = new URL(menusPage.page.url()).host;
        // The shop's part of a file's name is its host with the dots made dashes.
        const fileName = `admin-flow-export-${host.replace(/\./g, '-')}.json`;

        const download = await menusPage.exportMenu('Admin flow export');

        expect(download.suggestedFilename()).toBe(fileName);
        await expect(menusPage.strip).toHaveText(SENTENCES.result.exported('Admin flow export', fileName));
        const saved = testInfo.outputPath(fileName);

        await download.saveAs(saved);
        const parsed: unknown = JSON.parse(fs.readFileSync(saved, 'utf8'));

        expect(isRecord(parsed) ? Object.keys(parsed)[0] : undefined, 'the file starts with the member that marks an export').toBe('mega_menu_export');

        await menusPage.importDrawer.open(menusPage.importButton);
        await expect(menusPage.importDrawer.file).toContainText(SENTENCES.import.noFile);
        await menusPage.importDrawer.choose(saved);

        await expect(menusPage.importDrawer.file).toContainText(fileName);
        await expect(menusPage.importDrawer.file).toContainText(new RegExp(`\\d+ KB · exported ${DAY} \\d{4} from ${host.replace('.', '\\.')}`));
        await expect(menusPage.importDrawer.facts).toContainText('Admin flow export (admin-flow-export)');
        await expect(menusPage.importDrawer.run).toBeEnabled();

        await menusPage.importDrawer.run.click();

        await expect(menusPage.importDrawer.root).toBeHidden();
        await expect(menusPage.strip).toHaveText(
            SENTENCES.result.imported('Admin flow export (imported)', '1 version', '0 links'),
        );
        await expect(menusPage.row('Admin flow export (imported)').getByText('Draft', { exact: true })).toBeVisible();
        await expect(menusPage.row('Admin flow export')).toBeVisible();
    },
);

test(
    'Export all downloads every menu in one file named after the shop, and says how many',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        await shop.makeMenu({ name: 'Admin flow first', place: 'manual', seed: 'empty', live: false });
        await shop.makeMenu({ name: 'Admin flow second', place: 'manual', seed: 'empty', live: false });
        await menusPage.openFromMenu();
        const fileName = `mega-menu-${new URL(menusPage.page.url()).host.replace(/\./g, '-')}.json`;

        const download = await menusPage.exportAll();

        expect(download.suggestedFilename()).toBe(fileName);
        await expect(menusPage.strip).toHaveText(SENTENCES.result.exportedAll((await shop.identifiers()).length, fileName));
    },
);

test(
    'a file with a link to something this shop does not have offers to leave the link out or keep its address, says what each does, and imports the menu with the choice made',
    { tag: ADMIN_TAG },
    async ({ menusPage }) => {
        await menusPage.openFromMenu();
        await menusPage.importDrawer.open(menusPage.importButton);

        await menusPage.importDrawer.choose(path.join(__dirname, 'fixtures', 'menu-with-missing-link.json'));

        await expect(menusPage.importDrawer.file).toContainText(/exported 16 Nov 2026 from staging\.example\.test/);
        await expect(menusPage.importDrawer.facts).toContainText('Admin flow from staging (admin-flow-from-staging)');
        await expect(menusPage.importDrawer.root).toContainText(SENTENCES.import.missingLinks(1));
        const missing = menusPage.importDrawer.missingLinks;

        await expect(missing).toHaveCount(1);
        await expect(missing).toContainText(SENTENCES.import.category('admin-flow-no-such-category'));
        await expect(missing, 'the first choice leaves the link out').toContainText(SENTENCES.import.leaveOutEffect);

        await menusPage.importDrawer.choice(missing, SENTENCES.import.keepAddress).click();
        await expect(missing).toContainText(SENTENCES.import.keepAddressEffect('/admin-flow-no-such-category.html'));

        await menusPage.importDrawer.run.click();

        await expect(menusPage.importDrawer.root).toBeHidden();
        await expect(menusPage.strip).toHaveText(
            SENTENCES.result.imported('Admin flow from staging (imported)', '1 version', '1 link'),
        );
        await expect(menusPage.row('Admin flow from staging (imported)').getByText('Draft', { exact: true })).toBeVisible();
    },
);

test(
    'a JSON file that is not an export is refused in words, names how it starts, and cannot be imported',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }, testInfo) => {
        const notExport = testInfo.outputPath('not-an-export.json');

        const before = await shop.identifiers();
        fs.writeFileSync(notExport, '{"hello": "world"}');
        await menusPage.openFromMenu();
        await menusPage.importDrawer.open(menusPage.importButton);

        await menusPage.importDrawer.choose(notExport);

        await expect(menusPage.importDrawer.refusal).toContainText(SENTENCES.import.notAMenuExportTitle);
        await expect(menusPage.importDrawer.refusal).toContainText(SENTENCES.import.notAMenuExportText('hello'));
        await expect(menusPage.importDrawer.run).toBeDisabled();
        expect(await shop.identifiers(), 'nothing was imported').toEqual(before);
    },
);
