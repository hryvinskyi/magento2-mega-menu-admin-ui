import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { previewSelection } from './preview-selection';
import { plainItem, threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'the tree and preview select each other’s parts, the preview shows an unsaved title and the tree marks the open submenu',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow clicked', place: 'manual', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow clicked');

        await editor.turnConsentAway();
        expect(await editor.page.locator('[role="treeitem"][aria-selected="true"]').count(), 'nothing is chosen to begin with').toBe(0);

        await editor.expand('i_beta', 'c_beta');
        await previewSelection(editor.page);

        // The part's settings take the tree's place, so what says which part was chosen is the pane's own head.
        await expect(editor.chosen('i_gamma'), 'the part pressed in the preview is the one whose settings open').toBeAttached();
        await expect(editor.paneTitle).toHaveText('Gamma');
        await expect(editor.paneKind).toHaveText('Item');
        const title = editor.form.getByLabel('Title', { exact: true }).first();
        await expect(title).toHaveValue('Gamma');
        await expect(editor.frame, 'the frame stays on the menu: a press on a link chooses a part and leaves nowhere').toBeVisible();
        await editor.previewReady();
        await editor.expectInView(editor.back, 'the way out of the chosen part’s pane');

        const link = editor.printed('i_gamma').locator(':scope > .mm__link');
        await expect(link).toContainText('Gamma');
        let saveBlocked = false;
        let release: (() => void) | undefined;
        const hold = new Promise<void>(resolve => { release = resolve; });
        await editor.page.route('**/hryvinskyi_mega_menu/editor/save/**', async route => {
            saveBlocked = true;
            await hold;
            await route.abort('blockedbyclient');
        });
        try {
            await title.fill('New arrivals');
            await expect.poll(() => saveBlocked, 'the draft save is held in the browser').toBe(true);
            await expect(link, 'the storefront draws the new title before the draft is saved').toContainText('New arrivals', { timeout: 15_000 });
            await expect(editor.page.getByText('Unsaved changes', { exact: true })).toBeVisible();
            expect((await shop.draftOf(menu.id)).kids.find(part => part['id'] === 'i_gamma')?.['t']).toEqual({ '*': 'Gamma' });
        } finally {
            release?.();
        }

        await editor.showTree();
        await expect(editor.row('i_beta'), 'no submenu is open, so no row is marked as the one the preview shows').not.toHaveAttribute('aria-current', 'true');
        // Edit keeps the selected part open. Try it lets the pointer open a submenu without picking a part.
        await editor.page.getByRole('button', { name: 'Try it', exact: true }).click();
        await editor.preview.locator('nav[data-mm-try] [data-mm-part="i_beta"] > .mm__link').hover();

        await expect(editor.row('i_beta'), 'the item whose submenu the preview shows is marked').toHaveAttribute('aria-current', 'true');
        await expect(editor.row('i_gamma'), 'and only that one').not.toHaveAttribute('aria-current', 'true');
    },
);

test(
    'Write it opens the banner named by the check and focuses its alternative text',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const name = 'Admin flow banner checks';
        const menu = await shop.makeMenu({ name, place: 'manual', seed: 'empty', live: false });
        const banner = (id: string, title: string) => ({
            id, k: 'banner', t: { '*': title }, img: { file: `mega_menu/${id}.jpg`, w: 280, h: 350 },
        });
        await shop.setDraft(menu.id, {
            v: 1,
            kids: [{
                ...plainItem('i_bags', 'Bags', '/bags'),
                sub: 'mega',
                kids: [{
                    id: 'c_bags', k: 'col', w: 3,
                    kids: [banner('b_tote', 'Tote'), banner('b_weekender', 'Weekender')],
                }],
            }],
        });

        await menusPage.openFromMenu();
        const origin = new URL(menusPage.page.url()).origin;
        await menusPage.page.route(url => url.origin !== origin, route => route.abort());
        const editor = await EditorPage.pressRow(menusPage, name);
        await editor.previewReady();

        // A manual menu starts without a store view for the picture check.
        await editor.column.getByText('Placement', { exact: true }).click();
        await editor.column.getByRole('group', { name: 'Store views' }).getByRole('switch').first().click();

        const finding = editor.page.locator('[data-mm-check]').filter({ hasText: 'The banner “Weekender” has no alternative text' });
        await finding.getByRole('button', { name: 'Write it' }).click({ timeout: 20_000 });
        await expect(editor.paneTitle).toHaveText('Weekender');
        await expect(editor.form.getByRole('textbox', { name: 'Alternative text', exact: true })).toBeFocused();
    },
);
