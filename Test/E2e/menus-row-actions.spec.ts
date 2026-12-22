import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

const DAY = String.raw`\d{1,2} [A-Z][a-z]{2}`;

test(
    'the list words a live menu and a draft: their state, where each is placed, what is live and when each last changed',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        await shop.makeMenu({ name: 'Admin flow live', place: 'header', seed: 'catalogue', live: true });
        await shop.makeMenu({ name: 'Admin flow draft', place: 'manual', seed: 'empty', live: false });

        await menusPage.openFromMenu();

        const live = menusPage.row('Admin flow live');
        const draft = menusPage.row('Admin flow draft');

        const listed = await menusPage.listed();
        await expect(menusPage.card).toContainText(SENTENCES.cardCount(listed.menus, listed.live));
        await expect(live.getByText('Live', { exact: true })).toBeVisible();
        await expect(live.locator('.mega-menu-menus__where')).toHaveText(/^Header · .+ · .+ theme$/);
        await expect(live.locator('.mega-menu-menus__bar'), 'a menu started from the catalogue has items in its bar').not.toHaveText('Empty');
        await expect(live.locator('.mega-menu-menus__meta')).toHaveText(
            new RegExp(`^Live since ${DAY} · Nothing scheduled · changed ${DAY} by \\S+`),
        );
        await expect(menusPage.headers, 'the side column names the live menu in the header of its store view').toContainText('Admin flow live');

        await expect(draft.getByText('Draft', { exact: true })).toBeVisible();
        await expect(draft.locator('.mega-menu-menus__where')).toHaveText('Placed by a widget · no store view yet');
        await expect(draft.locator('.mega-menu-menus__bar')).toHaveText('Empty');
        await expect(draft.locator('.mega-menu-menus__meta')).toHaveText(
            new RegExp(`^Never published · Not placed yet · changed ${DAY} by \\S+`),
        );
    },
);

test(
    'renaming in the row keeps the identifier; duplicating a live menu and a draft adds a copy of each, and each says what the copy is',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        await shop.makeMenu({ name: 'Admin flow live', place: 'header', seed: 'catalogue', live: true });
        await shop.makeMenu({ name: 'Admin flow draft', place: 'manual', seed: 'empty', live: false });
        await menusPage.openFromMenu();

        await menusPage.rename('Admin flow draft', 'Admin flow renamed');

        await expect(menusPage.strip).toHaveText(SENTENCES.result.renamed('Admin flow renamed', 'admin-flow-draft'));
        await expect(menusPage.row('Admin flow renamed').locator('.hui-badge', { hasText: 'admin-flow-draft' })).toBeVisible();
        await expect(menusPage.row('Admin flow draft')).toHaveCount(0);

        await menusPage.choose('Admin flow live', 'Duplicate');

        await expect(menusPage.strip).toHaveText(SENTENCES.result.copied('Admin flow live'));
        await expect(menusPage.row('Admin flow live (copy)').getByText('Draft', { exact: true })).toBeVisible();

        await menusPage.choose('Admin flow renamed', 'Duplicate');

        await expect(menusPage.strip).toHaveText(SENTENCES.result.copiedDraft('Admin flow renamed'));
        await expect(menusPage.row('Admin flow renamed (copy)')).toBeVisible();
    },
);

test(
    'the menu of the last row opens whole, every action of it within reach; deleting asks first, in words that fit the menu: live in a header, live without one, never published; Keep it removes nothing and Delete removes the row',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const others = await shop.identifiers();
        await shop.makeMenu({ name: 'Admin flow header', place: 'header', seed: 'catalogue', live: true });
        await shop.makeMenu({ name: 'Admin flow by hand', place: 'manual', seed: 'catalogue', live: true });
        await shop.makeMenu({ name: 'Admin flow draft', place: 'manual', seed: 'empty', live: false });
        await menusPage.openFromMenu();
        const storeView = (await menusPage.headers.locator('.mega-menu-menus__view-name').first().innerText()).trim();

        // The row at the end of the card is the row whose menu has the card's own edge under it.
        const last = (await menusPage.names()).at(-1) ?? '';
        const view = menusPage.page.viewportSize();
        expect(last, 'the card ends in a row').not.toBe('');
        await menusPage.moreButton(last).click();

        const entries = await menusPage.openEntries();
        const list = await menusPage.openMenu.boundingBox();
        const more = await menusPage.moreButton(last).boundingBox();
        expect(entries.map(entry => entry.label), 'the last row offers every action').toEqual([
            'Versions', 'Duplicate', 'Rename', 'Export', 'Delete',
        ]);
        expect(list, 'the open list is drawn').not.toBeNull();
        expect(more, 'the button that opened it is drawn').not.toBeNull();
        expect(
            Math.abs((list?.x ?? 0) + (list?.width ?? 0) - ((more?.x ?? 0) + (more?.width ?? 0))),
            'the list hangs at the right edge of the button that opened it',
        ).toBeLessThanOrEqual(1);
        for (const entry of entries) {
            expect(
                view !== null
                    && entry.box.width > 0 && entry.box.height > 0
                    && entry.box.x >= 0 && entry.box.x + entry.box.width <= view.width
                    && entry.box.y >= 0 && entry.box.y + entry.box.height <= view.height,
                `${entry.label} stands whole inside the window`,
            ).toBe(true);
            expect(entry.reached, `a press in the middle of ${entry.label} reaches it`).toBe(true);
        }

        await menusPage.openMenu.getByRole('menuitem').last().click();

        await expect(menusPage.row(last).getByRole('alert'), 'the last action of the list can be chosen').toBeVisible();
        await menusPage.row(last).getByRole('button', { name: 'Keep it' }).click();
        await expect(menusPage.row(last).getByRole('alert')).toHaveCount(0);

        await menusPage.choose('Admin flow draft', 'Delete');
        await expect(menusPage.row('Admin flow draft').getByRole('alert')).toContainText(SENTENCES.question.never);
        await menusPage.row('Admin flow draft').getByRole('button', { name: 'Keep it' }).click();
        await expect(menusPage.row('Admin flow draft').getByRole('alert'), 'Keep it closes the question').toHaveCount(0);
        await expect(menusPage.row('Admin flow draft'), 'and removes nothing').toBeVisible();

        await menusPage.choose('Admin flow by hand', 'Delete');
        await expect(menusPage.row('Admin flow by hand').getByRole('alert')).toContainText(SENTENCES.question.unplaced);
        await menusPage.row('Admin flow by hand').getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(menusPage.row('Admin flow by hand')).toHaveCount(0);
        await expect(menusPage.strip).toHaveText(SENTENCES.result.deleted('Admin flow by hand'));

        await menusPage.choose('Admin flow header', 'Delete');
        await expect(menusPage.row('Admin flow header').getByRole('alert')).toContainText(SENTENCES.question.live(storeView));
        await menusPage.row('Admin flow header').getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(menusPage.row('Admin flow header')).toHaveCount(0);
        await expect(menusPage.strip).toHaveText(SENTENCES.result.deletedFromOne('Admin flow header', storeView));
        await expect(
            menusPage.headers.locator('.mega-menu-menus__view').filter({ hasText: storeView }),
            'the side column gives the header back to the theme',
        ).toContainText('The theme’s own menu');

        expect((await shop.identifiers()).sort(), 'the shop deleted exactly the two menus asked for')
            .toEqual([...others, 'admin-flow-draft'].sort());
    },
);
