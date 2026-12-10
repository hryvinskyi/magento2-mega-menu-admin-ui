<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Magento\Framework\Phrase;

/**
 * The editor island's own wording, translated when read
 *
 * The module's name and the page's name above it come with the module's frame, not from here.
 *
 * - `editor.loading`: the line shown while the menu is read;
 * - `editor.failed.*`: the menu that could not be read, and what that means for visitors;
 * - `editor.readOnly`: what an admin who may see the module but not change menus is told, so a screen that offers
 *   nothing to change says why;
 * - `editor.pane.back`: the name of the way out of a pane that has taken the menu's place in its column, which shows
 *   only an arrow, so whoever cannot see it is still told where it leads;
 * - `editor.tree.*`, `editor.form.*`, `editor.preview.*`: the three regions of the screen — the menu's tree, the
 *   selected part, and the storefront drawing the saved draft — and what each says while it holds nothing. The
 *   preview also says how it stands beside the screen (`behind`, and `frozen.*` for each reason the saving has
 *   stopped) and why it cannot be shown (`unavailable` in a shop with no preview, `off` for a store view that shows no
 *   mega menu, `refused` when the browser keeps the storefront out of the frame);
 * - `editor.form.*` also words the selected part's form: its controls, a field the screen shows without editing,
 *   why a typed value is not written yet (`editor.form.problem.*`), and what an empty title falls back to;
 * - `editor.save.*`: where the saving of the draft stands. The draft saves itself as a person works, so each of the
 *   three answers a save can give has its own line: it saved, the engine will not read the tree and names the place
 *   of the fault, or someone else has saved the menu — the one line that offers a way on, since reading the menu
 *   again is then the only one and loses what is on the screen. It also words the badge that says the draft holds
 *   a change the shop has not got and the way to save it at once, which is how a person makes the menu publishable;
 * - `editor.publish.*`: making the menu live — the way in, what the drawer says will happen before it happens
 *   (which store views will show this menu, and which menu loses the header of one), and where the publishing
 *   stands afterwards, including the engine's own reason for refusing a draft that is already live;
 * - `editor.refused.*`: why the kinds refused a change, one line per reason they give;
 * - `editor.place.*`: what each place a part can stand in is called, which the refusals above name.
 * - `editor.blocks.*`: the lists of a panel — the columns it holds and the blocks a column holds — what each is called,
 *   what adding to it and moving a block say, and why a column that still holds blocks is not taken out.
 * - `editor.group.*`: the screen of one category group — the subcategories it considers in the store view the
 *   screen is looking at, what each is left out by, leaving one out by hand, and turning the group into links of
 *   its own, which asks first and says what is lost;
 * - `editor.add.*`: the drawer a person adds to the menu with — how the search reads while it waits, finds nothing
 *   or cannot be run, what a result already in the menu says, what each way of adding a result is called, where the
 *   thing will land, and the heading over the things no search of the shop can find. What each of those things is
 *   called comes from the kind itself, not from here.
 */
class EditorPhrases implements PagePhrasesInterface
{
    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return $this->rendered(
            array_merge(
                $this->page(),
                $this->saving(),
                $this->publishing(),
                $this->refusals(),
                $this->group(),
                $this->adding()
            )
        );
    }

    /**
     * The page itself and its three regions
     *
     * @return array<string,Phrase>
     */
    private function page(): array
    {
        return [
            'editor.loading' => __('Loading the menu…'),
            'editor.failed.title' => __('The menu could not be loaded'),
            'editor.failed.text' => __(
                'The storefront is not affected: it keeps showing the menu as it was last published.'
            ),
            'editor.readOnly' => __(
                'You may see this menu but not change it. Nothing on this screen is saved.'
            ),
            'editor.pane.back' => __('Back to the menu'),
            'editor.tree.title' => __('The menu'),
            'editor.tree.count.one' => __('%1 item in the bar'),
            'editor.tree.count.other' => __('%1 items in the bar'),
            'editor.tree.label' => __('The parts of the menu'),
            'editor.tree.hint' => __(
                'The arrow keys move between parts and Enter chooses one. Space picks a part up; the arrow keys '
                . 'then choose a place, Space puts it down and Escape puts it back.'
            ),
            'editor.tree.empty' => __('The bar has no items yet.'),
            'editor.tree.previewed' => __('Shown in the preview'),
            'editor.tree.carry.picked' => __('Picked up %1. Place %2 of %3 in %4.'),
            'editor.tree.carry.over' => __('Place %1 of %2 in %3.'),
            'editor.tree.carry.dropped' => __('%1 moved to place %2 of %3 in %4.'),
            'editor.tree.carry.kept' => __('%1 stays where it was.'),
            'editor.tree.expand' => __('Show what is inside %1'),
            'editor.tree.collapse' => __('Hide what is inside %1'),
            'editor.tree.menu.open' => __('Actions for %1'),
            'editor.tree.menu.moveUp' => __('Move up'),
            'editor.tree.menu.moveDown' => __('Move down'),
            'editor.tree.menu.duplicate' => __('Duplicate'),
            'editor.tree.menu.add' => __('Add %1'),
            'editor.tree.menu.addInto' => __('Add inside it'),
            'editor.tree.menu.delete' => __('Delete'),
            'editor.form.undescribed' => __('This screen has nothing to edit for this part. It stays as it is.'),
            'editor.form.required' => __('Required'),
            'editor.form.unset' => __('Not set'),
            'editor.form.pending' => __('To open %1, fill in what it needs first. Nothing changes until then.'),
            'editor.form.titles.storeView' => __('Store view'),
            'editor.form.titles.allStoreViews' => __('All store views'),
            'editor.form.titles.empty' => __(
                'Left empty, the name of whatever this leads to is shown, where it leads anywhere.'
            ),
            'editor.form.titles.other' => __('Code of another store view'),
            'editor.form.titles.add' => __('Add store view'),
            'editor.form.reference.incomplete' => __(
                'Fill in the rest to apply it. Until then the part keeps what it had.'
            ),
            'editor.form.fixed.notYet' => __('This screen does not edit this yet. It stays as it is.'),
            'editor.form.fixed.unknown' => __(
                'This screen does not know this kind of field. Its value stays as it is.'
            ),
            'editor.form.records.add' => __('Add an entry'),
            'editor.form.records.remove' => __('Remove'),
            'editor.form.records.empty' => __('Nothing here yet.'),
            'editor.form.problem.required' => __('This is required.'),
            'editor.form.problem.tooLong' => __('At most %1 characters.'),
            'editor.form.problem.notNumber' => __('Enter a whole number.'),
            'editor.form.problem.belowMinimum' => __('The number must be at least %1.'),
            'editor.form.problem.aboveMaximum' => __('The number must be at most %1.'),
            'editor.preview.title' => __('Preview'),
            'editor.preview.unavailable' => __('The preview is not available in this shop.'),
            'editor.preview.store' => __('Store view'),
            'editor.preview.behind' => __('The preview is a moment behind your changes.'),
            'editor.preview.frozen.stale' => __(
                'The preview is frozen at the last saved draft: someone else has saved this menu, so your changes '
                . 'are not saved any more.'
            ),
            'editor.preview.frozen.tree' => __(
                'The preview is frozen at the last saved draft: the menu is not complete at %1, so your latest '
                . 'changes are not saved yet.'
            ),
            'editor.preview.frozen.failed' => __(
                'The preview is frozen at the last saved draft: your latest changes could not be saved.'
            ),
            'editor.preview.off' => __(
                'The mega menu is switched off in this store view, so the preview has nothing to show.'
            ),
            'editor.preview.refused' => __(
                'The storefront did not show the preview here. This usually means the admin and the storefront are '
                . 'not on the same address, and the storefront only lets a page of its own address frame it. The '
                . 'rest of the editor works as before.'
            ),
        ];
    }

    /**
     * Where the saving of the draft stands
     *
     * @return array<string,Phrase>
     */
    private function saving(): array
    {
        return [
            'editor.save.sending' => __('Saving…'),
            'editor.save.saved' => __('Saved at %1.'),
            'editor.save.refusedTree' => __(
                'Not saved: the menu is not complete at %1. It saves again as soon as you mend that part.'
            ),
            'editor.save.stale' => __(
                'Someone else has saved this menu, so nothing you change here is saved any more. Read the menu '
                . 'again to see their version; everything you changed on this screen is lost.'
            ),
            'editor.save.reload' => __('Read the menu again'),
            'editor.save.failed' => __('The menu could not be saved.'),
            'editor.save.unsaved' => __('Unsaved changes'),
            'editor.save.draft' => __('Save draft'),
        ];
    }

    /**
     * Making the menu live: the way in, what it will change, and where it stands afterwards
     *
     * @return array<string, Phrase>
     */
    private function publishing(): array
    {
        return [
            'editor.publish.open' => __('Publish'),
            'editor.publish.title' => __('Publish this menu'),
            'editor.publish.text' => __(
                'The draft as it is saved now becomes what visitors see, and stays so until you publish again.'
            ),
            'editor.publish.headers' => __('What changes'),
            'editor.publish.header.takes' => __('%1: its header will show this menu.'),
            'editor.publish.header.takesFrom' => __(
                '%1: its header will show this menu instead of “%2”, which loses it.'
            ),
            'editor.publish.noHeaders' => __(
                'No header of a store view changes: this menu is shown where a widget or a layout names it.'
            ),
            'editor.publish.confirm' => __('Publish now'),
            'editor.publish.cancel' => __('Cancel'),
            'editor.publish.sending' => __('Publishing…'),
            'editor.publish.published' => __('Published as version %1 at %2.'),
            'editor.publish.nothingToPublish' => __(
                'Nothing to publish: this draft is already what visitors see.'
            ),
            'editor.publish.failed' => __('The menu could not be published.'),
        ];
    }

    /**
     * Why the kinds refused a change, and what each place a part stands in is called
     *
     * @return array<string,Phrase>
     */
    private function refusals(): array
    {
        return [
            'editor.refused.noSuchPart' => __('That part is no longer in the menu.'),
            'editor.refused.kindNotDescribed' => __(
                'This shop says nothing about %1, so the editor leaves such a part as it is.'
            ),
            'editor.refused.partInsideItself' => __('A part cannot be put inside itself.'),
            'editor.refused.placeHoldsNoParts' => __('Nothing stands inside %1.'),
            'editor.refused.kindMayNotStandHere' => __('%1 does not stand in %2.'),
            'editor.refused.submenuMayNotOpenHere' => __('%1 does not open in %2.'),
            'editor.refused.insideHasNowhereToStand' => __('What %1 holds would have nowhere to stand.'),
            'editor.refused.fieldNotDescribed' => __('%1 is no field of %2.'),
            'editor.place.top' => __('the bar'),
            'editor.place.dropdown' => __('a dropdown'),
            'editor.place.panel' => __('a panel'),
            'editor.place.column' => __('a column'),
            'editor.place.block' => __('a block'),
            'editor.blocks.title.panel' => __('Columns'),
            'editor.blocks.title.column' => __('Blocks'),
            'editor.blocks.note.panel' => __(
                'These columns are what this item opens. When it opens as tabs, every tab shows the same columns, '
                . 'repeated for each subcategory the tabs come from.'
            ),
            'editor.blocks.empty' => __('Nothing here yet.'),
            'editor.blocks.add.panel' => __('Add a column'),
            'editor.blocks.add.column' => __('Add a block'),
            'editor.blocks.choose' => __('Choose one'),
            'editor.blocks.numbered' => __('%1 %2'),
            'editor.blocks.moveTo' => __('Move to the end of'),
            'editor.blocks.remove' => __('Remove %1'),
            'editor.blocks.removeEmptyFirst' => __('Take out what it holds first, then it can be taken out.'),
        ];
    }

    /**
     * The screen of one category group
     *
     * @return array<string,Phrase>
     */
    private function group(): array
    {
        return [
            'editor.group.title' => __('The subcategories of this group'),
            'editor.group.inStore' => __('As %1 shows them. A group follows the catalogue by itself.'),
            'editor.group.reading' => __('Reading the subcategories…'),
            'editor.group.failed' => __('The subcategories could not be read. Choose the part again to try again.'),
            'editor.group.empty' => __('This store view does not have the category this group is over.'),
            'editor.group.ownTitle' => __('Has a title of its own'),
            'editor.group.hide' => __('Leave out'),
            'editor.group.show' => __('Put back'),
            'editor.group.leftOutSummary' => __('The menu leaves %1 of them out.'),
            'editor.group.leftOut.notInMenus' => __('Left out: the catalogue keeps it out of menus.'),
            'editor.group.leftOut.nothingToBuy' => __('Left out: nothing can be bought in it.'),
            'editor.group.leftOut.leftOutByHand' => __('Left out: you left it out of this group.'),
            'editor.group.leftOut.hasItemOfItsOwn' => __('Left out: it has an item of its own in the bar.'),
            'editor.group.leftOut.beyondTheLimit' => __('Left out: the group shows fewer subcategories than this.'),
            'editor.group.leftOut.other' => __('Left out by the rule "%1".'),
            'editor.group.convert.open' => __('Turn into links of my own'),
            'editor.group.convert.question' => __(
                'The subcategories this group shows in %2 — %1 of them — become links of their own, with the titles '
                . 'and badges typed here. The group then stops following the catalogue: a category added to it '
                . 'later will not appear by itself. Nothing is lost until the menu is saved.'
            ),
            'editor.group.convert.confirm' => __('Turn into links'),
            'editor.group.convert.keep' => __('Keep the group'),
            'editor.group.convert.failed' => __('The links could not be worked out. Try again.'),
            'editor.group.convert.onlyInColumn' => __(
                'A group becomes links of its own only inside a column, because a link stands in a block.'
            ),
        ];
    }

    /**
     * The drawer a person adds to the menu with
     *
     * @return array<string,Phrase>
     */
    private function adding(): array
    {
        return [
            'editor.add.open' => __('Add to the menu'),
            'editor.add.title' => __('Add to the bar'),
            'editor.add.under' => __('Add under %1'),
            'editor.add.text' => __(
                'Search the categories and the pages of this shop, or add an address of your own, a title that only '
                . 'opens its submenu, or the subcategories of a category.'
            ),
            'editor.add.search.label' => __('Search'),
            'editor.add.search.placeholder' => __('A name of a category or of a page'),
            'editor.add.search.prompt' => __('Type a name to see what this shop has.'),
            'editor.add.search.searching' => __('Searching…'),
            'editor.add.search.none' => __('Nothing of this shop is named like that.'),
            'editor.add.search.failed' => __('The search could not be run. Try again.'),
            'editor.add.search.more' => __('Show more'),
            'editor.add.inMenu' => __('Already in this menu'),
            'editor.add.way' => __('Add as %1'),
            'editor.add.added' => __('%1 was added to the menu.'),
            'editor.add.nowhere' => __('There is nowhere here for that.'),
            'editor.add.kinds.title' => __('What the menu holds of its own'),
            'editor.add.kinds.add' => __('Add %1'),
            'editor.add.own.title' => __('Anything else'),
            'editor.add.own.text' => __('An address of your own, or a title that only opens its submenu.'),
            'editor.add.own.add' => __('Add'),
        ];
    }

    /**
     * Render phrases, keeping their keys and order
     *
     * @param array<string,Phrase> $phrases
     * @return array<string,string>
     */
    private function rendered(array $phrases): array
    {
        return array_map(static fn (Phrase $phrase): string => $phrase->render(), $phrases);
    }
}
