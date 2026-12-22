import { expect } from '@hryvinskyi/magento2-e2e';
import type { Admin, Locator, Page } from '@hryvinskyi/magento2-e2e';
import { ImportDrawer } from './import-drawer';
import { NewMenuDrawer } from './new-menu-drawer';

/** The admin menu's "Content" entry, as its `data-ui-id` names it. */
const CONTENT_MENU = 'menu-magento-backend-content';

/** The admin menu's "Mega Menu" entry under Content › Elements. */
const MEGA_MENU_ENTRY = 'menu-hryvinskyi-megamenuadminui-mega-menu';

/** The entries of a row's menu. */
export type RowEntry = 'Versions' | 'Duplicate' | 'Rename' | 'Export' | 'Delete';

/** One entry of an open row menu, as a person finds it on the screen. */
export interface OpenEntry {
    /** The words of the entry. */
    readonly label: string;
    /** Where the entry is, in the window's coordinates. */
    readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
    /** Whether a press in the middle of the entry reaches the entry, so nothing cuts it away or covers it there. */
    readonly reached: boolean;
}

/** What a test reads of a file the browser downloaded. */
export interface DownloadedFile {
    suggestedFilename(): string;
    saveAs(path: string): Promise<void>;
}

/** A text as a pattern that matches the whole of an element's text and nothing else. */
export function exactly(text: string): RegExp {
    return new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
}

/** The module's Menus page: the list, its rows and what an action says on the message strip. */
export class MenusAdminPage {
    readonly admin: Admin;
    readonly newMenu: NewMenuDrawer;
    readonly importDrawer: ImportDrawer;
    private readonly asked: string[] = [];

    constructor(admin: Admin) {
        this.admin = admin;
        this.newMenu = new NewMenuDrawer(admin.page);
        this.importDrawer = new ImportDrawer(admin.page);
        admin.page.on('request', request => {
            if (request.method() === 'POST') {
                this.asked.push(new URL(request.url()).pathname);
            }
        });
    }

    get page(): Page {
        return this.admin.page;
    }

    /** The module's navigation. */
    get tabs(): Locator {
        return this.page.getByRole('navigation', { name: 'Mega Menu' });
    }

    /** The page's title. */
    get title(): Locator {
        return this.page.getByRole('heading', { name: 'Menus', level: 1 });
    }

    /** The card of menus, with its title, its count and its rows. */
    get card(): Locator {
        return this.page.locator('.mega-menu-menus__card');
    }

    /** What the last action says, on the page's message strip. */
    get strip(): Locator {
        return this.page.locator('.mega-menu-menus__message .hui-strip__text');
    }

    /** The side column's list of store views with the menu each shows in its header. */
    get headers(): Locator {
        return this.page.locator('.mega-menu-menus__views');
    }

    /** The header's "Import" and "New menu", and the side panel's "Export all". */
    get importButton(): Locator {
        return this.page.getByRole('button', { name: 'Import', exact: true });
    }

    get newMenuButton(): Locator {
        return this.page.getByRole('button', { name: 'New menu', exact: true });
    }

    get exportAllButton(): Locator {
        return this.page.getByRole('button', { name: 'Export all', exact: true });
    }

    /** Open the module from Content and follow the Menus tab from its overview. */
    async openFromMenu(): Promise<void> {
        await this.admin.open();
        await this.admin.settled();
        await this.page.locator(`[data-ui-id="${CONTENT_MENU}"] > a`).click();
        await this.page.locator(`[data-ui-id="${MEGA_MENU_ENTRY}"] > a, a[data-ui-id="${MEGA_MENU_ENTRY}"]`).first().click();
        await this.admin.settled();
        await this.tabs.getByRole('link', { name: 'Menus', exact: true }).click();
        await this.admin.settled();
        await expect(this.title).toBeVisible();
        await this.expectListed();
    }

    /** Waits until the list has been read: the buttons that need it can be pressed. */
    async expectListed(): Promise<void> {
        await expect(this.newMenuButton).toBeEnabled();
    }

    /** The row of the menu called `name`. */
    row(name: string): Locator {
        return this.card.locator('li.mega-menu-menus__item').filter({
            has: this.page.locator('.mega-menu-menus__name').filter({ hasText: exactly(name) }),
        });
    }

    /** The names of the menus the list shows, in its order. */
    async names(): Promise<string[]> {
        return this.card.locator('.mega-menu-menus__name').allInnerTexts();
    }

    /** How many menus the list shows and how many of them it marks as live, whoever made them. */
    async listed(): Promise<{ readonly menus: number; readonly live: number }> {
        return {
            menus: await this.card.locator('li.mega-menu-menus__item').count(),
            live: await this.card.locator('li.mega-menu-menus__item').getByText('Live', { exact: true }).count(),
        };
    }

    /** The button that opens a row's menu. */
    moreButton(name: string): Locator {
        return this.row(name).getByRole('button', { name: `More for ${name}` });
    }

    /** The open row menu; there is never more than one. */
    get openMenu(): Locator {
        return this.page.getByRole('menu');
    }

    /**
     * The entries of the open row menu, in their order: the words of each, where it is in the window, and whether a
     * press in its middle reaches it rather than whatever is drawn over or in front of it there.
     */
    async openEntries(): Promise<readonly OpenEntry[]> {
        return this.openMenu.getByRole('menuitem').evaluateAll(items => items.map(item => {
            const box = item.getBoundingClientRect();
            const middle = item.ownerDocument.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);

            return {
                label: (item.textContent ?? '').trim(),
                box: { x: box.x, y: box.y, width: box.width, height: box.height },
                reached: middle !== null && (middle === item || item.contains(middle)),
            };
        }));
    }

    /** Chooses an entry of a row's menu. */
    async choose(name: string, entry: RowEntry): Promise<void> {
        await this.moreButton(name).click();
        await this.page.getByRole('menuitem', { name: entry, exact: true }).click();
    }

    /** Renames a menu in its row and waits until the list holds the new name. */
    async rename(name: string, newName: string): Promise<void> {
        await this.choose(name, 'Rename');
        const row = this.row(name);

        await row.getByRole('textbox', { name: 'Name' }).fill(newName);
        await row.getByRole('button', { name: 'Rename', exact: true }).click();
        await expect(this.row(newName)).toBeVisible();
    }

    /** Exports one menu through its row and answers the file the browser downloaded. */
    async exportMenu(name: string): Promise<DownloadedFile> {
        const download = this.page.waitForEvent('download');

        await this.choose(name, 'Export');

        return download;
    }

    /** Exports every menu through the side panel and answers the file the browser downloaded. */
    async exportAll(): Promise<DownloadedFile> {
        const download = this.page.waitForEvent('download');

        await this.exportAllButton.click();

        return download;
    }

    /** How many requests that write something the page made since it was opened, to the endpoint whose path ends in `ending`. */
    postsTo(ending: string): number {
        return this.asked.filter(path => path.includes(ending)).length;
    }
}
