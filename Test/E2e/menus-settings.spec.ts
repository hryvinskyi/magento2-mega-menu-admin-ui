import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

const SECTION_ROUTE = 'admin/system_config/edit/section/hryvinskyi_mega_menu';

test(
    'the Settings tab opens the section with its fields, and its read-only rows show what the shop runs with and hold nothing to change',
    { tag: ADMIN_TAG },
    async ({ menusPage, settingsPage, admin }) => {
        await menusPage.openFromMenu();
        await admin.follow(menusPage.tabs.getByRole('link', { name: 'Settings', exact: true }));
        await admin.settled();
        expect(admin.route()).toBe(SECTION_ROUTE);

        for (const group of ['general', 'loading', 'versions'] as const) {
            await settingsPage.open(group);
        }

        for (const label of ['Enabled', 'Open and Close With', 'Pictures in a Panel', 'Submenus', 'Hover Opens After', 'Keep Published Versions']) {
            await expect(settingsPage.row(label), `${label} is a field`).toBeVisible();
            await expect(settingsPage.row(label).locator('input, select')).toHaveCount(1);
        }
        const readOnly = {
            Theme: /a Luma-based theme, opened with RequireJS \(Luma\)\./,
            Breakpoints: /xs 480 · s 640 · m 768 · l 1024 · xl 1440; a bar from m\./,
            'Page Cache': /The built-in page cache\./,
            Schedule: /Cron (has not run yet\.|ran )/,
        };

        for (const [label, line] of Object.entries(readOnly)) {
            const row = settingsPage.row(label);

            await expect(row, `${label} is shown`).toContainText(line);
            await expect(row.locator('input, select, textarea'), `${label} cannot be changed`).toHaveCount(0);
        }
    },
);

test(
    'a hover delay that is not a whole number of milliseconds is refused with its message and keeps the stored value; 200 is saved',
    { tag: ADMIN_TAG },
    async ({ menusPage, settingsPage, admin }) => {
        await menusPage.openFromMenu();
        await admin.follow(menusPage.tabs.getByRole('link', { name: 'Settings', exact: true }));
        await admin.settled();
        await settingsPage.open('loading');

        await settingsPage.hoverDelay.fill('0.15s');
        await settingsPage.saveConfig();

        await expect(admin.messages('error')).toContainText(SENTENCES.settings.hoverDelayRefused);
        await expect(admin.messages('success'), 'a refused value is not reported as saved').toHaveCount(0);
        await expect(settingsPage.hoverDelay, 'the stored value is shown again').not.toHaveValue('0.15s');

        await settingsPage.hoverDelay.fill('200');
        await settingsPage.saveConfig();

        await expect(admin.messages('success')).toContainText('You saved the configuration.');
        await expect(settingsPage.hoverDelay, 'the value is kept').toHaveValue('200');
    },
);

test(
    'switching Enabled to No and saving shows the reminder that the storefront has its theme’s own menu again',
    { tag: ADMIN_TAG },
    async ({ menusPage, settingsPage, admin }) => {
        await menusPage.openFromMenu();
        await admin.follow(menusPage.tabs.getByRole('link', { name: 'Settings', exact: true }));
        await admin.settled();
        await settingsPage.open('general');
        await expect(admin.page.getByText(SENTENCES.settings.switchedOff), 'no reminder while the module is on').toHaveCount(0);

        await settingsPage.enabled.selectOption({ label: 'No' });
        await settingsPage.saveConfig();

        await expect(admin.messages('success')).toContainText('You saved the configuration.');
        await expect(admin.page.getByText(SENTENCES.settings.switchedOff)).toBeVisible();
    },
);
