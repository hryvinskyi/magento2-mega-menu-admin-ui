/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Moving a menu between shops on the Menus page, drawn from the document the server prints through the real
 * components and found the way a person finds it: the drawer "Import a menu" from the header, with a file the server
 * reads as an export and one it refuses; a row's Export and "Export all" of the side column, each saving the file the
 * server gave and saying so on the page's message strip.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { drawMenus, type DrawnMenus } from '../../test/menus-harness.tsx';
import { EXPORT_TEXT, invalidExport, menusData, missingLink, notExport, previewAnswer } from '../../test/menus-fixtures.ts';

afterEach(cleanup);

const IMPORT = 'menus.action.import %1 %2 %3';
const RUN = 'menus.import.run %1 %2 %3';

const dialog = (): HTMLElement => screen.getByRole('dialog');

/** Opens the drawer from the header and chooses a file in it. */
async function chosen(page: DrawnMenus, text: string, name: string): Promise<void> {
    const opener = screen.getByRole('button', { name: IMPORT });
    opener.focus();
    fireEvent.click(opener);
    const input = dialog().querySelector('input[type="file"]');
    assert.ok(input instanceof HTMLInputElement, 'the drawer offers a file to choose');
    fireEvent.change(input, { target: { files: [new File([text], name, { type: 'application/json' })] } });
    await waitFor(() => assert.equal(page.script.requests.length, 1, 'the file is sent for what it holds'));
}

const texts = (root: HTMLElement, selector: string): readonly string[] =>
    [...root.querySelectorAll(selector)].map((element) => element.textContent ?? '');

describe('the drawer "Import a menu"', () => {
    it('shows what a good file holds and, for each link this shop lacks, the two choices with what the chosen one does', async () => {
        const page = drawMenus(menusData());

        await chosen(page, EXPORT_TEXT, 'main-menu-staging.json');
        assert.ok(dialog().contains(document.activeElement), 'the drawer has the focus');
        page.script.answer(previewAnswer());

        await within(dialog()).findByText('menus.import.inFile %1 %2 %3');
        assert.ok(within(dialog()).getByText('menus.import.sizeFrom 1 16 Nov 2026 staging.linden-co.example'), 'the file says where and when it was exported');
        assert.deepEqual(
            [texts(dialog(), 'dt'), texts(dialog(), 'dd')],
            [
                ['menus.import.fact.menu %1 %2 %3', 'menus.import.fact.versions %1 %2 %3', 'menus.import.fact.bar %1 %2 %3', 'menus.import.fact.links %1 %2 %3'],
                [
                    'menus.import.fact.menuValue Main menu main-menu %3',
                    'Regular menu, Black Friday and Christmas gifting',
                    'menus.import.fact.barValue.other 10 3 %3',
                    'menus.import.fact.linksValue.other 39 41 %3',
                ],
            ],
        );
        assert.ok(within(dialog()).getByText('menus.import.missing.other 2 %2 %3'));
        assert.ok(within(dialog()).getByText('menus.import.where.cat Sale › “Outlet” %2 %3'));
        const lookbook = within(dialog()).getByRole('group', { name: 'menus.import.link.cms lookbook-ss27 %2 %3' });
        assert.deepEqual(
            within(lookbook).getAllByRole('button').map((button) => [button.textContent, button.getAttribute('aria-pressed')]),
            [['menus.import.choice.leaveOut %1 %2 %3', 'false'], ['menus.import.choice.keepAddress %1 %2 %3', 'true']],
        );
        const effects = (): readonly string[] =>
            within(dialog()).getAllByText(/^menus\.import\.effect\./).map((line) => line.textContent);
        assert.deepEqual(effects(), [
            'menus.import.effect.leaveOut %1 %2 %3 menus.import.effect.rest Sale %2 %3',
            'menus.import.effect.keepAddress /lookbook-ss27 %2 %3',
        ]);

        fireEvent.click(within(lookbook).getByRole('button', { name: 'menus.import.choice.leaveOut %1 %2 %3' }));

        assert.deepEqual(effects(), [
            'menus.import.effect.leaveOut %1 %2 %3 menus.import.effect.rest Sale %2 %3',
            'menus.import.effect.leaveOut %1 %2 %3',
        ]);
        assert.equal(within(dialog()).getByRole('button', { name: RUN }).hasAttribute('disabled'), false);

        fireEvent.keyDown(dialog(), { key: 'Escape' });

        assert.equal(screen.queryByRole('dialog'), null);
        await waitFor(() => assert.ok(document.activeElement === screen.getByRole('button', { name: IMPORT }), 'the focus is back on Import'));
        assert.deepEqual([[...page.missing], page.errors], [[], []]);
    });

    it('names the campaigns that arrive without their dates, before the import is run', async () => {
        const page = drawMenus(menusData());

        await chosen(page, EXPORT_TEXT, 'main-menu-staging.json');
        page.script.answer(previewAnswer(['Black Friday', 'Christmas gifting']));

        assert.ok(await within(dialog()).findByText('menus.import.undated.other 2 Black Friday and Christmas gifting %3'));
    });

    it('says a file it could not read changed nothing, rather than that a change failed', async () => {
        const page = drawMenus(menusData());
        await chosen(page, EXPORT_TEXT, 'main-menu-staging.json');

        page.script.refuse(new Error('The connection was lost'));

        assert.equal((await within(dialog()).findByRole('alert')).textContent, 'menus.import.unread %1 %2 %3');
    });

    it('names what is missing in general words for a kind of link it does not know, and what goes with it', async () => {
        const page = drawMenus(menusData());

        await chosen(page, EXPORT_TEXT, 'main-menu-staging.json');
        page.script.answer({ ...previewAnswer(), missing: [missingLink({ key: 'brand:linen', kind: 'brand', label: 'linen', submenu: true, block: true })] });

        assert.ok(await within(dialog()).findByText('menus.import.link.other linen %2 %3'));
        assert.ok(within(dialog()).getByText('menus.import.where.other Sale › “Outlet” %2 %3'));
        assert.ok(within(dialog()).getByText(
            'menus.import.effect.leaveOut %1 %2 %3 menus.import.effect.submenu %1 %2 %3 menus.import.effect.block %1 %2 %3',
        ));
        assert.deepEqual([[...page.missing], page.errors], [[], []]);
    });

    it('says what is wrong with an export that has a fault, before the place of the fault in the file', async () => {
        const page = drawMenus(menusData());

        await chosen(page, EXPORT_TEXT, 'main-menu-staging.json');
        page.script.answer(invalidExport('A campaign in the file ends before it starts.', 'menus[0].versions[1]'));

        assert.ok(await within(dialog()).findByText(
            'menus.import.invalid.text A campaign in the file ends before it starts. menus[0].versions[1] %3',
        ));
    });

    it('says a file is not a menu export, names the member it starts with as text, and cannot be run', async () => {
        const page = drawMenus(menusData());

        await chosen(page, '{"navigation":{}}', 'navigation-export.json');
        page.script.answer(notExport('<b>navigation</b>'));

        const notice = await within(dialog()).findByRole('alert');
        assert.ok(within(notice).getByText('menus.import.notExport.title %1 %2 %3'));
        assert.ok(within(notice).getByText('menus.import.notExport.text <b>navigation</b> %2 %3'));
        assert.equal(notice.querySelector('b'), null, 'the member is printed as text');
        assert.equal(within(dialog()).getByRole('button', { name: RUN }).hasAttribute('disabled'), true);
        assert.ok(within(dialog()).getByRole('button', { name: 'menus.import.another %1 %2 %3' }));
        assert.deepEqual([[...page.missing], page.errors], [[], []]);
    });
});

describe('exporting from the page', () => {
    it('saves a row\'s file from its menu and "Export all" from the side column, saying each time what was saved as what', async () => {
        const page = drawMenus(menusData());

        fireEvent.click(screen.getByRole('button', { name: 'menus.row.more Main menu %2 %3' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /menus\.row\.export/ }));

        await screen.findByText('menus.result.exported Main menu 1-shop-test.json %3');

        fireEvent.click(screen.getByRole('button', { name: 'menus.transfer.exportAll %1 %2 %3' }));

        await screen.findByText('menus.result.exportedAll.other 4 mega-menu-shop-test.json %3');
        assert.deepEqual(page.saved, [['1-shop-test.json', EXPORT_TEXT], ['mega-menu-shop-test.json', EXPORT_TEXT]]);
        assert.deepEqual(page.script.requests, []);
    });
});
