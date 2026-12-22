import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import type { MenusAdminPage } from './menus-admin-page';
import { onTheMenusShop, test } from './menus-admin-test';
import type { MenusShop } from './menus-shop';

onTheMenusShop();

async function openManualPublish(menusPage: MenusAdminPage, shop: MenusShop, name: string) {
    const menu = await shop.makeMenu({ name, place: 'manual', seed: 'empty', live: false });
    await shop.setDraft(menu.id, { v: 1, kids: [plainItem('i_bags', 'Bags', '/bags')] });
    const editor = await EditorPage.openFromRow(menusPage, name);
    const { column, page } = editor;
    await column.getByText('Placement', { exact: true }).click();
    const manual = column.getByRole('radio', { name: /^Where I put it/ });
    await expect(manual).toBeChecked();
    const store = column.getByRole('group', { name: 'Store views' }).getByRole('switch').first();
    await expect(store).not.toBeChecked();
    await store.click();
    await expect(store).toBeChecked();
    await editor.expectSaved();
    await expect(manual).toBeChecked();
    await column.getByText('Items', { exact: true }).click();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'Publish this menu' });
    await expect(drawer.getByText(/^No header of a store view changes/)).toBeVisible();
    return { editor, drawer, menu };
}

test(
    'a timed publish survives reopening and cancelling it keeps the unpublished draft',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const { editor, drawer } = await openManualPublish(menusPage, shop, 'Admin flow timed publish');
        const { page } = editor;
        await drawer.getByText('At a set time', { exact: true }).click();
        await drawer.getByLabel('Goes live on').fill('2099-02-01');
        await drawer.getByLabel('Time', { exact: true }).fill('09:30');
        await drawer.getByRole('button', { name: /^Publish on / }).click();

        const pending = page.getByText(/^Scheduled: the regular menu changes on/);
        await expect(pending).toContainText('1 Feb 2099 at 09:30');
        await page.reload();
        await editor.expectLoaded();
        await expect(pending).toContainText('1 Feb 2099 at 09:30');
        const cancel = page.getByRole('button', { name: 'Cancel scheduled publish' });
        await cancel.click();
        await page.getByRole('dialog', { name: 'Cancel the scheduled publish?' })
            .getByRole('button', { name: 'Cancel publish', exact: true }).click();
        await expect(cancel).toBeHidden();

        await page.reload();
        await expect(editor.rowNamed('Bags')).toBeVisible();
        await expect(page.getByText('Not published yet', { exact: true })).toBeVisible();
        await expect(pending).toHaveCount(0);
        await expect(cancel).toHaveCount(0);
    },
);

test(
    'Version saves and schedules a campaign with locked placement and design, keeping its edits out of the regular draft',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const { editor, drawer, menu } = await openManualPublish(menusPage, shop, 'Admin flow campaign');
        const { column, page } = editor;
        await drawer.getByRole('button', { name: 'Publish now' }).click();
        await expect(editor.strips).toContainText('Published. The regular menu is live in ');
        await page.reload();
        await editor.expectLoaded();

        const saves: string[] = [];
        page.on('request', request => {
            const action = new URL(request.url()).pathname.match(/\/hryvinskyi_mega_menu\/(editor\/save|versions\/saveCampaign)\//i);
            if (action?.[1] && request.method() === 'POST') saves.push(action[1].toLowerCase());
        });
        const version = page.getByRole('combobox', { name: 'Version', exact: true });
        const regular = { label: 'Regular menu: draft' };
        await version.selectOption({ label: 'New campaign…' });
        const create = page.getByRole('dialog', { name: 'New campaign' });
        await create.getByLabel('Name', { exact: true }).fill('Spring sale');
        await create.getByRole('button', { name: 'Create campaign' }).click();
        await expect(version.locator('option:checked')).toHaveText('Spring sale: no dates yet');
        await expect(editor.rowNamed('Bags')).toBeVisible();

        await column.getByText('Placement', { exact: true }).click();
        await expect(column.getByRole('radio', { name: /^Where I put it/ })).toBeChecked();
        await expect(column.getByRole('radio', { name: /^The header/ })).toBeDisabled();
        await expect(column.getByRole('group', { name: 'Store views' }).getByRole('switch').first()).toBeDisabled();
        await column.getByText('Design', { exact: true }).click();
        await expect(column.getByRole('textbox', { name: 'Colour as a hex value' })).toBeDisabled();
        await expect(column.getByRole('switch', { name: 'Bottom bar' })).toBeDisabled();
        await column.getByText('Items', { exact: true }).click();

        const save = page.getByRole('button', { name: 'Save', exact: true });
        const schedule = page.getByRole('button', { name: 'Schedule', exact: true });
        const title = editor.form.getByRole('textbox', { name: 'Title', exact: true });
        await editor.choose('i_bags');
        await title.fill('Sale bags');
        await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
        await version.selectOption(regular);
        const leave = page.getByRole('dialog', { name: 'Leave this campaign?' });
        await leave.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(title).toHaveValue('Sale bags');
        await expect(save).toBeEnabled();
        expect(saves, 'only creation wrote before Save').toEqual(['versions/savecampaign']);
        await save.click();
        await editor.expectSaved();
        await schedule.click();
        const dates = page.getByRole('dialog', { name: 'Schedule “Spring sale”' });
        await dates.getByLabel('Takes over on').fill('2099-03-01');
        await dates.getByLabel('Hands back on').fill('2099-03-03');
        const times = dates.getByLabel('Time', { exact: true });
        await times.first().fill('08:30');
        await times.last().fill('17:30');
        await dates.getByRole('button', { name: 'Schedule', exact: true }).click();
        await expect(page.getByText(/^Spring sale takes over on/)).toContainText('1 Mar 2099 at 08:30 and hands back on Tue 3 Mar 2099 at 17:30');

        await version.selectOption(regular);
        await expect(editor.rowNamed('Bags')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeVisible();
        await page.reload();
        await editor.expectLoaded();
        const campaign = { label: 'Spring sale: from Sun 1 Mar 2099' };
        await version.selectOption(campaign);
        await expect(editor.rowNamed('Sale bags')).toBeVisible();
        await expect(page.getByLabel('Day', { exact: true })).toHaveValue('2099-03-01');
        await expect(page.getByText(/Takes over on Sun 1 Mar 2099 at 08:30, hands back on Tue 3 Mar 2099 at 17:30/)).toBeVisible();

        await editor.choose('i_bags');
        await title.fill('Discard this');
        await version.selectOption(regular);
        await leave.getByRole('button', { name: 'Discard changes' }).click();
        await expect(editor.rowNamed('Bags')).toBeVisible();
        await version.selectOption(campaign);
        await expect(editor.rowNamed('Sale bags')).toBeVisible();
        expect(saves, 'neither switching nor discarding saves either version').toEqual(['versions/savecampaign', 'versions/savecampaign']);
        expect((await shop.draftOf(menu.id)).kids.map(part => part['t'])).toEqual([{ '*': 'Bags' }]);
    },
);
