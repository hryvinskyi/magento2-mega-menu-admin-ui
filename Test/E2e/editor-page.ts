import { expect } from '@hryvinskyi/magento2-e2e';
import type { Locator, Page } from '@hryvinskyi/magento2-e2e';
import { exactly } from './menus-admin-page';
import type { MenusAdminPage } from './menus-admin-page';

/** The storefront's page inside the preview's frame. */
export type PreviewFrame = ReturnType<Page['frameLocator']>;

/** A place a part can be put down in: the part that holds it (none for the bar) and the place among its siblings. */
export interface SlotAt {
    readonly parentId: string | null;
    readonly index: number;
}

/** Where a part is on the screen and whether a press in its middle reaches it rather than whatever covers it there. */
export interface Reach {
    readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
    readonly reached: boolean;
}

/** What a scrolled-to edge may be off by: a window scrolls in whole pixels and a row stands at a fraction of one. */
const SUBPIXEL = 1;

/** The kinds of block a column holds, as the form's list words them. */
export const BLOCK_KINDS = {
    categories: 'Category group',
    links: 'Links',
    banner: 'Banner',
    page: 'CMS block',
    filter: 'Filter links',
    products: 'Products',
} as const;

/** The editor of one menu: its tree, the selected part's form, the preview and what the screen says about saving. */
export class EditorPage {
    readonly page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    /** Opens the editor the way a person does: the Menus page, then a press on the menu's row. */
    static async openFromRow(menusPage: MenusAdminPage, name: string): Promise<EditorPage> {
        await menusPage.openFromMenu();

        return EditorPage.pressRow(menusPage, name);
    }

    /** Presses what the row of a menu says on the Menus page that is open, and answers the editor it opens. */
    static async pressRow(menusPage: MenusAdminPage, name: string): Promise<EditorPage> {
        await menusPage.row(name).locator('.mega-menu-menus__lead').click();
        const editor = new EditorPage(menusPage.page);

        await menusPage.page.waitForURL(/\/hryvinskyi_mega_menu\/editor\/index\//);
        await editor.expectLoaded();

        return editor;
    }

    /** Waits until the draft is read and the tree is drawn. */
    async expectLoaded(): Promise<void> {
        await expect(this.tree).toBeVisible();
    }

    /** The tree of the menu: its bar and everything that stands under it. */
    get tree(): Locator {
        return this.page.getByRole('tree', { name: 'Items of the menu' });
    }

    /** What the screen says about the saving, above its regions. */
    get strips(): Locator {
        return this.page.locator('.mega-menu-editor__strips');
    }

    /** What the preview region says about how it stands beside the screen. */
    get previewNotes(): Locator {
        return this.page.locator('.mega-menu-editor__preview-notes');
    }

    get updating(): Locator {
        return this.page.locator('.mega-menu-editor__updating');
    }

    /** The column the menu stands in, which holds one of its three panes at a time. */
    get column(): Locator {
        return this.page.locator('.mega-menu-editor__column');
    }

    /** The head of the pane the column holds; nothing at all while it holds the tree. */
    get paneHead(): Locator {
        return this.column.locator('[data-pane-head]');
    }

    /** What the open pane says it is about. */
    get paneTitle(): Locator {
        return this.paneHead.locator('.hui-pane__title');
    }

    /** What kind of thing the open pane is about. */
    get paneKind(): Locator {
        return this.paneHead.locator('.hui-pane__badge');
    }

    /** The trail to what the open pane is about. */
    get paneTrail(): Locator {
        return this.paneHead.locator('.hui-pane__path');
    }

    /** The way out of the open pane, back to the menu's tree. */
    get back(): Locator {
        return this.paneHead.getByRole('button', { name: /^Back to the (menu|items)$/ });
    }

    /** Shows the tree again, whatever pane the column holds now. */
    async showTree(): Promise<void> {
        while (await this.back.count() > 0) {
            await this.back.click();
        }
        await expect(this.tree).toBeVisible();
    }

    /**
     * The body of the pane the column holds: the fields of the chosen part with the lists of what it holds, or what
     * may be added to the menu. The column holds one pane at a time, so this is one box whichever it holds.
     */
    get form(): Locator {
        return this.column.locator('.hui-card__body');
    }

    /** The button in the tree's head that opens what may be added at the end of the bar. */
    get addButton(): Locator {
        return this.page.getByRole('button', { name: 'Add', exact: true });
    }

    /** The row of a part, by the identifier the draft gives it. */
    row(partId: string): Locator {
        return this.tree.locator(`[data-part-id="${partId}"]`);
    }

    /** The row of the part called `name`; a title, else the name of its kind. */
    rowNamed(name: string): Locator {
        return this.tree.getByRole('treeitem').filter({
            has: this.page.locator('.mega-menu-tree__name').filter({ hasText: exactly(name) }),
        });
    }

    /** The names of the parts that stand in the bar, in their order. */
    async barNames(): Promise<string[]> {
        return this.tree.locator('[role="treeitem"][aria-level="1"] .mega-menu-tree__name').allInnerTexts();
    }

    /** The identifiers of the parts of the tree, in the order the tree draws them. */
    async partIds(): Promise<string[]> {
        return this.tree.locator('[role="treeitem"][data-part-id]').evaluateAll(rows => rows.map(row => row.getAttribute('data-part-id') ?? ''));
    }

    /** The identifier of the row called `name`. */
    async idOf(name: string): Promise<string> {
        const id = await this.rowNamed(name).getAttribute('data-part-id');

        if (id === null) {
            throw new Error(`The tree has no part called ${name}.`);
        }

        return id;
    }

    /** Opens the ancestors of a nested row, leaving open branches alone. */
    async expand(...ancestors: string[]): Promise<void> {
        for (const id of ancestors) {
            const row = this.row(id);
            if (await row.getAttribute('aria-expanded') === 'false') {
                await row.locator('.mega-menu-tree__expand').click();
            }
        }
    }

    /** Adds one block through the column's pane and leaves its inspector open. */
    async addBlock(holderId: string, kind: string, choosePicture?: () => Promise<void>): Promise<string> {
        const added = await this.idAdded(async () => {
            await this.choose(holderId);
            await this.form.getByRole('button', { name: 'Add a block', exact: true }).click();
            await this.result(kind).click();
            await choosePicture?.();
            await expect(this.paneKind).toHaveText(kind);
        });
        await this.choose(added);

        return added;
    }

    /** Opens the settings an inspector keeps closed; leaves them open when they already are. */
    async openMore(): Promise<void> {
        const more = this.form.locator('details.mega-menu-form__more');
        if (await more.getAttribute('open') === null) {
            await more.locator('summary').click();
        }
    }

    /** A heading one character beyond the shop's limit keeps the block on screen but prevents saving. */
    async addRefusedCmsBlock(holderId: string, identifier: string): Promise<string> {
        const id = await this.addBlock(holderId, BLOCK_KINDS.page);
        await this.form.getByRole('combobox', { name: 'Block', exact: true }).selectOption(identifier);
        await this.openMore();
        const heading = 'Too long '.padEnd(256, 'x');
        await this.form.getByRole('textbox', { name: 'Heading', exact: true }).fill(heading);
        await expect(this.strips).toContainText(
            `Not saved: the menu is not complete at ${heading} › Heading.`,
            { timeout: 15_000 },
        );
        return id;
    }

    /**
     * Chooses a part by pressing its row, which opens that part's settings in place of the tree. What proves the
     * right part is open is the pane's own controls: every control of a part's form carries that part's identifier.
     */
    async choose(partId: string): Promise<void> {
        await this.showTree();
        await this.row(partId).locator('.mega-menu-tree__name').click();
        await expect(this.chosen(partId), 'the chosen part\u2019s settings are the pane the column holds').toBeAttached();
    }

    /** A control of the pane that belongs to the part named: how the screen says which part is open. */
    chosen(partId: string): Locator {
        return this.column.locator(`[id^="mega-menu-part-${partId}-"]`).first();
    }

    /** Compare the entire draft, including children hidden by a collapsed row. */
    async treeIds(): Promise<string[]> {
        await this.showTree();
        const collapsed = this.tree.locator('[aria-expanded="false"] .mega-menu-tree__expand');
        while (await collapsed.count() > 0) {
            await collapsed.first().click();
        }

        return this.partIds();
    }

    /** The button of a row that opens that row's own menu of everything that may be done with its part. */
    rowMenuButton(partId: string): Locator {
        return this.row(partId).locator('.hui-menu__button');
    }

    /** The open menu of a row. */
    get rowMenu(): Locator {
        return this.page.getByRole('menu');
    }

    /** Opens the menu of a part's row, with the tree shown first. */
    async openRowMenu(partId: string): Promise<void> {
        await this.showTree();
        await this.rowMenuButton(partId).click();
        await expect(this.rowMenu).toBeVisible();
    }

    /** One offer of the open row menu. */
    offer(name: string | RegExp): Locator {
        return this.rowMenu.getByRole('menuitem', { name, exact: typeof name === 'string' });
    }

    /** Takes one offer of a part's row menu. */
    async takeOffer(partId: string, name: string | RegExp): Promise<void> {
        await this.openRowMenu(partId);
        await this.offer(name).click();
    }

    /** The identifier the tree gained after `act` ran. */
    async idAdded(act: () => Promise<void>): Promise<string> {
        const before = await this.treeIds();

        await act();
        await expect.poll(async () => (await this.treeIds()).length, 'the tree holds one part more').toBe(before.length + 1);
        const added = (await this.treeIds()).find(id => !before.includes(id));

        if (added === undefined) {
            throw new Error('The tree gained no part.');
        }

        return added;
    }

    /** Waits until the autosave has kept what was changed: the header no longer says the screen holds unsaved changes. */
    async expectSaved(): Promise<void> {
        await expect(this.page.getByText('Unsaved changes', { exact: true })).toBeHidden({ timeout: 15_000 });
    }

    /**
     * Drags a part to a place with the mouse, as a person does: a press on the row, a few moves until the places are
     * drawn, a move over the one asked for, a release. The row and the place are scrolled into the window first, since
     * a press outside it reaches the page and nothing else.
     */
    async drag(partId: string, to: SlotAt): Promise<void> {
        const source = this.row(partId);

        await source.scrollIntoViewIfNeeded();
        const from = await source.boundingBox();

        if (from === null) {
            throw new Error(`The row of ${partId} is not drawn.`);
        }
        const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };

        await this.page.mouse.move(start.x, start.y);
        await this.page.mouse.down();
        await this.page.mouse.move(start.x + 6, start.y - 6, { steps: 4 });
        const slot = this.slot(to);

        await slot.waitFor({ state: 'attached' });
        await slot.scrollIntoViewIfNeeded();
        const over = await slot.boundingBox();

        if (over === null) {
            throw new Error('The place to put the part down in is not drawn.');
        }
        await this.page.mouse.move(over.x + over.width / 2, over.y + over.height / 2, { steps: 12 });
        await this.page.mouse.up();
    }

    /** A place a part can be put down in, drawn while a part is carried. */
    slot(at: SlotAt): Locator {
        return this.tree.locator(
            `.mega-menu-tree__slot[data-slot-parent="${at.parentId ?? ''}"][data-slot-index="${String(at.index)}"]`,
        );
    }

    /** The pane things are added to the menu with, which takes the tree's place in the column. */
    get adding(): Locator {
        return this.column.locator('.mega-menu-editor__add');
    }

    /** Opens what may be added at the end of the bar, and looks for what the shop has under `words`. */
    async search(words: string): Promise<void> {
        await this.showTree();
        await this.addButton.click();
        await expect(this.adding).toBeVisible();
        await this.adding.getByRole('searchbox', { name: 'Find a category or a page' }).fill(words);
    }

    /** The row of the pane that is about `name`: what the search found, or what the shop lists before anything is typed. */
    result(name: string): Locator {
        return this.adding.locator('.mega-menu-add-row').filter({
            has: this.page.locator('.mega-menu-add-row__label').filter({ hasText: exactly(name) }),
        });
    }

    /** The storefront inside the preview: the page on the stage, not one still loading out of sight. */
    get preview(): PreviewFrame {
        return this.page.frameLocator('iframe.mega-menu-editor__frame--shown');
    }

    /** The frame the preview is drawn in: the one on the stage. */
    get frame(): Locator {
        return this.page.locator('iframe.mega-menu-editor__frame--shown');
    }

    /** Waits until the preview shows the menu. */
    async previewReady(): Promise<void> {
        await expect(this.preview.locator('nav.mm')).toBeAttached({ timeout: 20_000 });
    }

    /** Dismisses a consent prompt if the store view has drawn one over the menu. */
    async turnConsentAway(): Promise<void> {
        await this.previewReady();
        const reject = this.preview.getByRole('button', { name: 'Reject all' });

        await expect(async () => {
            if (await reject.isVisible()) {
                await reject.click({ timeout: 2_000 });
            }
            await expect(reject).toBeHidden({ timeout: 2_000 });
        }).toPass({ timeout: 15_000 });
    }

    /** The part of the menu the preview prints for a part of the tree. */
    printed(partId: string): Locator {
        return this.preview.locator(`[data-mm-part="${partId}"]`);
    }

    /** Where a locator's element is, and whether a press in its middle reaches it. */
    async reach(target: Locator): Promise<Reach> {
        return target.evaluate(element => {
            const box = element.getBoundingClientRect();
            const middle = element.ownerDocument.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);

            return {
                box: { x: box.x, y: box.y, width: box.width, height: box.height },
                reached: middle !== null && (middle === element || element.contains(middle)),
            };
        });
    }

    /**
     * Proves a control is whole inside the window as it stands, and that a press in its middle reaches it: nothing clips,
     * covers or has scrolled it away. Nothing here scrolls, so what a screen brings into view by itself is what is measured.
     */
    async expectInView(target: Locator, what: string): Promise<void> {
        const view = this.page.viewportSize();
        const { box, reached } = await this.reach(target);

        expect(box.width > 0 && box.height > 0, `${what} is drawn`).toBe(true);
        expect(
            view !== null
                && box.x >= -SUBPIXEL && box.x + box.width <= view.width + SUBPIXEL
                && box.y >= -SUBPIXEL && box.y + box.height <= view.height + SUBPIXEL,
            `${what} stands whole inside the window`,
        ).toBe(true);
        expect(reached, `a press in the middle of ${what} reaches it`).toBe(true);
    }

    /** The same as {@link expectInView}, once the control is scrolled to: for a control the screen does not bring into view itself. */
    async expectReached(target: Locator, what: string): Promise<void> {
        await target.scrollIntoViewIfNeeded();
        await this.expectInView(target, what);
    }
}
