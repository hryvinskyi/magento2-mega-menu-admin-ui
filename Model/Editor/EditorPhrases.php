<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\MeasuredBarPhrases;
use Magento\Framework\Phrase;

/**
 * The editor island's own wording, translated when read
 *
 * The module's name and the page's name above it come with the module's frame, not from here.
 *
 * - `editor.loading`: what the screen is named while the menu is read;
 * - `editor.header.versions`: the way from the header to the menu's versions;
 * - `editor.failed.*`: the menu that could not be read, and what that means for visitors;
 * - `editor.readOnly`: what an admin who may see the module but not change menus is told, so a screen that offers
 *   nothing to change says why;
 * - `editor.pane.back`: the name of the way out of a pane that has taken the menu's place in its column, which shows
 *   only an arrow, so whoever cannot see it is still told where it leads;
 * - `editor.tree.*`, `editor.form.*`, `editor.preview.*`: the three regions of the screen — the menu's tree, the
 *   selected part, and the storefront drawing the saved draft — and what each says while it holds nothing. The tree
 *   also says what a part shows in a store view with no title of its own (`untranslated`) and what a tab of tabs that
 *   follow the catalogue stands for (`tabs.*`); the form says which store view a title is typed for (`titles.inView`).
 *   The preview also says how it stands beside the screen (`behind`, and `frozen.*` for each reason the saving has
 *   stopped), that a new drawing is on its way (`updating`) or did not come (`notUpdated`), how wide the storefront is
 *   drawn and at what scale (`size`), and why it cannot be shown (`unavailable` in a shop with no preview, `off` for
 *   a store view that shows no mega menu, `refused` when the browser keeps the storefront out of the frame);
 * - `editor.form.*` also words the selected part's form: its controls, a field the screen shows without editing,
 *   why a typed value is not written yet (`editor.form.problem.*`), and what an empty title falls back to;
 * - `editor.save.*`: where the saving of the draft stands. The draft saves itself as a person works, and the badge
 *   that says the draft holds a change the shop has not got is what says it saved; a save the person asked for says
 *   it landed (`saved`), and each answer that stops the saving has its own line: the engine will not read the tree
 *   and names the place of the fault, someone else has saved the menu — the line that offers to read the menu again,
 *   which loses what is on the screen — or the request failed, which may be sent again. It also words the way to save
 *   at once, which is how a person makes the menu publishable, and what saving a campaign is called (`campaign`);
 * - `editor.publish.*`: making the menu live — the way in (`schedule` for a campaign), what the drawer says will
 *   happen before it happens (which menu goes live in which store views, whether its Design and its placement change,
 *   which store views will show this menu, and which menu loses the header of one), and where the publishing stands
 *   afterwards, including the engine's own reason for refusing a draft that is already live;
 * - `editor.refused.*`: why the kinds refused a change, one line per reason they give;
 * - `editor.place.*`: what each place a part can stand in is called, which the refusals above name.
 * - `editor.blocks.*`: what adding a column to a panel and a block to a column is called;
 * - `editor.group.*`: the screen of one category group — the subcategories it considers in the store view the
 *   screen is looking at, what each is left out by, leaving one out by hand, and turning the group into links of
 *   its own;
 * - `editor.undo.*`: what the last change took apart — a deleted part, the parts a new submenu could not hold, a group
 *   that became links or items or was given another category — beside the button that takes it back;
 * - `editor.add.*`, `editor.addBlock.*`: the panes a person adds to the menu with — the groups the shop's things are
 *   listed under before anything is typed, what each thing of the menu's own is, what a row says at its end, how the
 *   search reads while it waits, finds nothing or cannot be run, and what each kind of block is for. What a kind of
 *   block is called comes from the kind itself, not from here.
 * - `editor.tabs.*`: the three tabs of the left column — the items, the Design and the placement — the way back from
 *   each pane, and the notes under the preview (`editor.preview.note.*`) that say what a click in it does;
 * - `editor.design.*`: the menu's own Design — the bar, its panels, its colours and accent, how it opens and how it
 *   loads — with the help of each field and the contrast its accent has on the bar;
 * - `editor.partDesign.*`: a part's own design — the mark that says a part has one, what its controls offer, and
 *   the way back to the menu's Design. The names of its fields and groups come with the part's form;
 * - `editor.icons.*`: the drawer that finds an icon for a part in every icon set the shop offers — its search, how many
 *   icons fit, and what it says while it reads, when nothing fits and when the icons could not be read. The names of
 *   the sets come with the part's form;
 * - `editor.placement.*`: where the menu is shown, the widget that places it by hand, and each store view with the
 *   menu that holds its header; `editor.save.refusedDesign` and `editor.save.refusedPlacement` say why a save of
 *   either was refused;
 * - `editor.rule.*`: display rules — the inspector's row, the marks of the tree, the drawer that edits a rule, who
 *   sees a part with it (`editor.rule.who.*`) and the note about screens (`editor.rule.screen.*`);
 * - `editor.viewAs.*`: the row above the preview that chooses the visit the preview is of — the customer group, the
 *   page and the day.
 * - `editor.version.*`: the row under the header that chooses the version being edited and the store view it is
 *   seen in — each version as the choice names it, the badge that says how it stands against what is live, and the
 *   line that says what is live now or when a campaign takes over. The counted ones come in each plural form the
 *   admin's language has.
 */
class EditorPhrases implements PagePhrasesInterface
{
    /**
     * @param PluralPhrasesInterface $plurals
     * @param MeasuredBarPhrases $measuredBar
     */
    public function __construct(
        private readonly PluralPhrasesInterface $plurals,
        private readonly MeasuredBarPhrases $measuredBar
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return $this->counted() + $this->countedInTree() + $this->countedByChecks() + $this->versionPhrases() + $this->rendered(
            array_merge(
                $this->page(),
                $this->inspectors(),
                $this->blocks(),
                $this->saving(),
                $this->refusals(),
                $this->group(),
                $this->adding(),
                $this->tabs(),
                $this->menuDesign(),
                $this->partDesign(),
                $this->placement(),
                $this->rules(),
                $this->viewAs(),
                $this->checks(),
                $this->version()
            )
        ) + $this->measuredBar->getPhrases();
    }

    /**
     * @return array<string,Phrase>
     */
    private function checks(): array
    {
        return [
            'editor.checks.title' => __('Checks'),
            'editor.checks.waiting' => __('Waiting for the preview…'),
            'editor.checks.busy' => __('Checking the draft…'),
            'editor.checks.failed' => __(
                'The checks could not be completed. Try again after the next preview update.'
            ),
            'editor.checks.foot' => __(
                'Worked out from the draft as you edit, for every store view and customer group. A failed check does '
                    . 'not stop you from publishing; the Publish step repeats what fails.'
            ),
            'editor.checks.open' => __('Open it'),
            'editor.checks.write' => __('Write it'),
            'editor.checks.show' => __('Show them'),
            'editor.checks.design' => __('Open Design'),
            'editor.checks.ownDesign' => __('Open its design'),
            'editor.checks.view' => __('View as %1 in %2'),
            'editor.checks.inView' => __('%1 in %2'),
            'editor.checks.links' => __('Every link leads somewhere'),
            'editor.checks.linksNote' => __(
                'Categories and CMS pages are checked as you edit, addresses outside the shop once a night.'
            ),
            'editor.checks.offPage' => __('“%1” leads to a CMS page that is switched off'),
            'editor.checks.offCat' => __('“%1” leads to a category that is switched off'),
            'editor.checks.offNote' => __(
                'It is left out of the menu until the page is back, so no visitor lands on “not found”. Point it somewhere else or take it out.'
            ),
            'editor.checks.withoutProducts' => __('“%1” leads to a category without products'),
            'editor.checks.withoutProductsNote' => __(
                'It is left out of the menu until something can be bought there. '
                . 'To keep such links, change “A Link to a Category Without Products” in the settings.'
            ),
            'editor.checks.off' => __('“%1” is not checked'),
            'editor.checks.unchecked' => __('“%1” has not been checked yet'),
            'editor.checks.dead' => __('“%1” answered %2 on %3 at %4'),
            'editor.checks.unreachable' => __('“%1” did not answer'),
            'editor.checks.refused' => __('“%1” could not be checked'),
            'editor.checks.address' => __(
                'An address outside the shop is checked once a night and is never hidden by itself. A visitor who clicks it gets an error page.'
            ),
            'editor.checks.path' => __(
                'No page of the shop answers %1. The link is never hidden by itself: a visitor who clicks it gets an '
                    . 'error page.'
            ),
            'editor.checks.disabled' => __('Nightly checks of addresses outside the shop are switched off.'),
            'editor.checks.unverified' => __('Check the address before publishing.'),
            'editor.checks.unfinished' => __('The address of “%1” is not typed yet'),
            'editor.checks.unfinishedNote' => __('Visitors see the title, and it leads nowhere until you type its address.'),
            'editor.checks.wrap' => __('The bar wraps to a second line in %1'),
            'editor.checks.fit' => __('The bar fits on one line'),
            'editor.checks.room' => __(
                'On a %1 px screen, the narrowest on which the menu is a bar, it has %2 px.'
            ),
            'editor.checks.need' => __('%1 needs about %2 px'),
            'editor.checks.fitOnly' => __(
                'On a %1 px screen, the narrowest on which the menu is a bar, it has %2 px; it needs about %3 px.'
            ),
            'editor.checks.fitLongest' => __(
                'On a %1 px screen, the narrowest on which the menu is a bar, it has %2 px; the longest, %3, needs '
                    . 'about %4 px.'
            ),
            'editor.checks.shorten' => __('%1. Shorten a title or move an item into a dropdown.'),
            'editor.checks.alt' => __('The banner “%1” has no alternative text'),
            'editor.checks.altNote' => __(
                'A screen reader has nothing to read for the picture, and the link around it has no name.'
            ),
            'editor.checks.trNote' => __(
                'They show in %1 there. Category and page names are not counted: those come from the catalogue in each language.'
            ),
            'editor.checks.lazy' => __(
                'Pictures are asked for when the panel first opens, so a visitor who never opens it loads none.'
            ),
            'editor.checks.lazyTabs' => __(
                'Pictures are asked for when the panel first opens, one tab at a time, so a visitor who never opens '
                    . 'it loads none.'
            ),
            'editor.checks.eager' => __(
                'They are loaded with every page, whether the panel is opened or not.'
            ),
            'editor.checks.eagerNeeded' => __(
                'They are loaded when a visitor first heads for the menu, whether the panel is opened or not.'
            ),
            'editor.checks.never' => __('No visitor can ever see “%1”'),
            'editor.checks.neverNote' => __('Its rule cannot be met: %1.'),
            'editor.checks.paged' => __(
                'One for each set of customer groups that sees the same items, and a rule that looks at the page makes the menu differ from page to page. Customer groups already have their own cached pages.'
            ),
            'editor.checks.shared' => __(
                'One for each set of customer groups that sees the same items; no rule looks at the page, so every '
                    . 'page shares them. Customer groups already have their own cached pages.'
            ),
            'editor.checks.accent' => __('Highlighted titles have a contrast of %1 : 1'),
            'editor.checks.low' => __('%1, below the 4.5 : 1 that text of this size needs'),
            'editor.checks.accentFail' => __(
                'The highlight colour is too light on the bar’s background. Pick a darker one.'
            ),
            'editor.checks.accentPass' => __('On the bar’s background; 4.5 : 1 is what text of this size needs.'),
            'editor.checks.own' => __('“%1” has its own colours with a contrast of %2 : 1'),
            'editor.checks.ownFail' => __(
                'Text of this size needs 4.5 : 1 against what is behind it. Its own colours are checked the same way as the menu’s accent.'
            ),
            'editor.checks.ownPass' => __(
                'Each is measured against what is behind it; the lowest is %1 : 1, and 4.5 : 1 is needed.'
            ),
            'editor.checks.keys' => __('Every submenu opens from the keyboard and by touch'),
            'editor.checks.keysFail' => __('“%1” has no submenu button'),
            'editor.checks.keysHelp' => __('Check that visitors can open this submenu by keyboard and touch.'),
            'editor.checks.other' => __('Additional menu check'),
            'editor.checks.otherNote' => __('Review this result before publishing.'),
        ];
    }

    /**
     * @return array<string,Phrase>
     */
    private function blocks(): array
    {
        return [
            'editor.block.subcategories' => __('Subcategories of'),
            'editor.block.top' => __('The catalogue’s top level'),
            'editor.block.tab' => __('The open tab’s category'),
            'editor.block.previewTab' => __('Open tab'),
            'editor.block.inPreview' => __('In the preview that is %1.'),
            'editor.block.tabs' => __('One tab for each subcategory of'),
            'editor.block.tabsNow' => __('%1 tabs now: %2. A new subcategory gets its tab by itself.'),
            'editor.block.dropdown' => __('The dropdown is empty, so the item shows as a plain link.'),
            'editor.block.under' => __('Add an item under it'),
            'editor.block.order' => __('As in the catalogue'),
            'editor.block.name' => __('A to Z'),
            'editor.block.most' => __('Most products'),
            'editor.block.counts' => __('With counts'),
            'editor.block.tiles' => __('Picture tiles'),
            'editor.block.tileHelp' => __('Each tile uses the category’s own picture from the catalogue.'),
            'editor.block.one' => __('One'),
            'editor.block.two' => __('Two'),
            'editor.block.levels' => __('Each category brings its own subcategories as a dropdown.'),
            'editor.block.hideEmpty' => __('Leave out categories without products'),
            'editor.block.viewAll' => __('End with a link to the whole category'),
            'editor.block.all' => __('“%1”'),
            'editor.block.now' => __('In it now'),
            'editor.block.follows' => __('follows the catalogue'),
            'editor.block.original' => __('in the catalogue: %1'),
            'editor.block.rename' => __('Rename %1 in this menu'),
            'editor.block.edit' => __('Name of %1 in this menu'),
            'editor.block.keep' => __('Keep this name'),
            'editor.block.show' => __('Show %1'),
            'editor.block.omit' => __('Leave out %1'),
            'editor.block.empty' => __('This category has no subcategories.'),
            'editor.block.emptyRest' => __('None right now. A top-level category added to the catalogue lands here, in the bar, without anyone opening this editor.'),
            'editor.block.added' => __('A category added to %1 later appears here by itself, in its place in the catalogue. A name changed here is changed in this menu only.'),
            'editor.block.addedTop' => __('A category added at the top level later appears here by itself, in its place in the catalogue. A name changed here is changed in this menu only.'),
            'editor.block.turn' => __('Turn into items of my own'),
            'editor.block.ownLinks' => __('They keep their names from the catalogue, but a category added later is no longer added here.'),
            'editor.block.ownItems' => __('Each category becomes an item you can give a panel, a badge or a rule.'),
            'editor.block.remain' => __('The group stays in the bar for categories added later.'),
            'editor.block.undo' => __('Undo'),
            'editor.undo.deleted' => __('“%1” is deleted.'),
            'editor.undo.name' => __('“%1”'),
            'editor.undo.more' => __('%1 more'),
            'editor.block.more' => __('More settings'),
            'editor.block.badge' => __('Badge for %1'),
            'editor.block.addBadge' => __('Add a badge'),
            'editor.block.which' => __('Which'),
            'editor.block.new' => __('Products marked as new come first.'),
            'editor.block.sale' => __('Products with a special price that is in effect.'),
            'editor.block.best' => __('By quantity ordered in the last 30 days.'),
            'editor.block.from' => __('From the category'),
            'editor.block.rightNow' => __('Right now'),
            'editor.block.none' => __('No product matches'),
            'editor.block.fewer' => __('Fewer than %1 match, so the block shows %2.'),
            'editor.block.worked' => __('Worked out when the menu is written, so it changes with the catalogue.'),
            'editor.block.failed' => __('The list could not be read. Try again.'),
            'editor.block.loading' => __('Loading…'),
            'editor.block.alt' => __('Alternative text'),
            'editor.block.describe' => __('What is in the picture, in a few words'),
            'editor.block.missing' => __('Say what the picture shows. A screen reader reads this in place of the picture.'),
            'editor.block.small' => __('Small heading'),
            'editor.block.button' => __('Button'),
            'editor.block.height' => __('Height'),
            'editor.block.block' => __('Block'),
            'editor.block.cms' => __('Written into the panel as it is. Links inside it are not checked here, and what it weighs counts for the panel.'),
            'editor.block.attribute' => __('Attribute'),
            'editor.block.inCategory' => __('In the category'),
            'editor.block.values' => __('Values now'),
            'editor.block.valueHelp' => __('Only values that products in %1 have. Each link opens the category with that filter set: %2'),
            'editor.block.addLink' => __('Add a link to'),
            'editor.block.noLinks' => __('No links yet.'),
            'editor.block.remove' => __('Remove %1'),
            'editor.block.page' => __('Page: %1'),
            'editor.block.choose' => __('Choose…'),
            'editor.block.pageLabel' => __('CMS page'),
            'editor.block.address' => __('An address'),
            'editor.block.off' => __('switched off'),
        ];
    }

    /**
     * @return array<string,Phrase>
     */
    private function inspectors(): array
    {
        return [
            'editor.form.kind' => __('Kind'),
            'editor.form.none' => __('None'),
            'editor.form.sub.none' => __('A plain link.'),
            'editor.form.sub.drop' => __('A short list under the item.'),
            'editor.form.sub.mega' => __('Columns of blocks across the page: links, products, a banner.'),
            'editor.form.sub.tabs' => __('One tab for each subcategory, each with its own content.'),
            'editor.form.highlight' => __('Highlight'),
            'editor.form.accent' => __('Set in the accent colour.'),
            'editor.form.badge' => __(
                'A few characters beside the title, such as New or −20%. Twelve at most.'
            ),
            'editor.form.follow.cat' => __('The title follows the category'),
            'editor.form.follow.cms' => __('The title follows the page'),
            'editor.form.rename.cat' => __('Rename the category and the menu follows, in every store view.'),
            'editor.form.rename.cms' => __('Rename the page and the menu follows, in every store view.'),
            'editor.form.category' => __('Category'),
            'editor.form.page' => __('Page'),
            'editor.form.nowhere' => __('Nowhere: it only opens its submenu'),
            'editor.form.address' => __('Address'),
            'editor.form.nightly' => __('An address outside the shop is checked once a night.'),
            'editor.form.answered' => __('This address answered %1 on %2 at %3.'),
            'editor.form.unreachable' => __('This address did not answer on %1 at %2.'),
            'editor.form.refused' => __('This address could not be checked on %1 at %2.'),
            'editor.form.invalidAddress' => __('Start with https:// or with / for an address in the shop.'),
            'editor.form.inactive' => __(
                'This page is switched off, so the link is left out of the menu until it is back.'
            ),
            'editor.form.shownOn' => __('Shown on'),
            'editor.form.screens' => __(
                'The screens are the %1 theme’s own breakpoints; each holds from its width up to the next. '
                . 'Switched off, the part stays in the page and is hidden with CSS on that screen.'
            ),
            'editor.form.table' => __('Width and visibility, by screen'),
            'editor.form.widths' => __(
                'The screens are the %1 theme’s own breakpoints. '
                . 'A width holds from its screen up, until a wider screen sets another. Pick a screen above the preview to see it.'
            ),
            'editor.form.screen' => __('Screen'),
            'editor.form.width' => __('Width'),
            'editor.form.drawer' => __('in the drawer'),
            'editor.form.full' => __('Full width, one block under another'),
            'editor.form.phone' => __('Shown on phones'),
            'editor.form.shownAt' => __('Shown on %1'),
            'editor.form.widthAt' => __('Width on %1'),
            'editor.form.from' => __('from %1 px'),
            'editor.form.inherit' => __('As %1: %2 of 12'),
            'editor.form.bar' => __('Bar'),
            'editor.form.columnNumber' => __('column %1'),
            'editor.form.column' => __('Column, %1 of 12'),
            'editor.form.columns' => __('Columns on %1'),
            'editor.form.panel' => __('This panel on %1'),
            'editor.form.used' => __('%1 of 12 used.'),
            'editor.form.overflow' => __('%1 of 12 used: the last column wraps to a second row.'),
            'editor.form.left' => __('%1 of 12 used: %2 left empty at the end.'),
            'editor.form.empty' => __('Nothing in this column yet.'),
            'editor.form.open' => __('Open %1'),
            'editor.form.noTheme' => __('No theme breakpoints are available for this store view.'),
            'editor.form.cms' => __('A CMS page'),
        ];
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
            'editor.tree.title' => __('Items'),
            'editor.tree.summaryAll' => __('%1 in the bar. All of them follow the catalogue.'),
            'editor.tree.foot' => __(
                'Drag a row to move it among its neighbours, or use the menu at the end of the row. A row in grey is '
                . 'filled from the catalogue and cannot be moved here.'
            ),
            'editor.tree.footSeed' => __(
                'This is the menu the theme shows today, written by the module. Open a category group to turn one '
                . 'category into an item of its own; the rest keep following the catalogue.'
            ),
            'editor.tree.group.rest' => __('Top-level categories added later'),
            'editor.tree.group.empty' => __('No categories right now'),
            'editor.tree.group.emptyRest' => __('None right now: every top-level category has an item of its own'),
            'editor.tree.group.below' => __('%1 below'),
            'editor.tree.group.of' => __('Subcategories of %1'),
            'editor.tree.group.top' => __('The catalogue’s top level'),
            'editor.tree.group.tab' => __('Subcategories of each tab'),
            'editor.tree.tabs.of' => __('One tab for each subcategory of %1'),
            'editor.tree.tabs.top' => __('One tab for each top-level category'),
            'editor.tree.tabs.now' => __('%1 now'),
            'editor.tree.untranslated' => __('No title in %1: the %2 one shows'),
            'editor.tree.column.empty' => __('Empty column'),
            'editor.tree.column.width' => __('%1 of 12'),
            'editor.tree.sub.drop' => __('Dropdown'),
            'editor.tree.sub.mega' => __('Panel'),
            'editor.tree.sub.tabs' => __('Tabs'),
            'editor.tree.products' => __('Products, %1'),
            'editor.tree.source.new' => __('newest first'),
            'editor.tree.source.sale' => __('on sale'),
            'editor.tree.source.best' => __('best sellers'),
            'editor.tree.label' => __('Items of the menu'),
            'editor.tree.hint' => __(
                'The arrow keys move between parts and Enter chooses one. Space picks a part up; the arrow keys '
                . 'then choose a place, Space puts it down and Escape puts it back.'
            ),
            'editor.tree.empty' => __('The bar has no items yet.'),
            'editor.tree.carry.picked' => __('Picked up %1. Place %2 of %3 in %4.'),
            'editor.tree.carry.over' => __('Place %1 of %2 in %3.'),
            'editor.tree.carry.dropped' => __('%1 moved to place %2 of %3 in %4.'),
            'editor.tree.carry.kept' => __('%1 stays where it was.'),
            'editor.tree.expand' => __('Expand %1'),
            'editor.tree.collapse' => __('Collapse %1'),
            'editor.tree.grip' => __('Drag to reorder'),
            'editor.tree.copyTitle' => __('%1 (copy)'),
            'editor.tree.mark.dead' => __('This address answers with an error'),
            'editor.tree.mark.silent' => __('This address does not answer'),
            'editor.tree.mark.unfinished' => __('Its address is not typed yet'),
            'editor.tree.mark.offPage' => __('Its page is switched off: left out of the menu until it is back'),
            'editor.tree.mark.offCategory' => __('Its category is switched off: left out of the menu until it is back'),
            'editor.tree.mark.withoutProducts' => __(
                'Its category has no products: left out of the menu until something can be bought there'
            ),
            'editor.tree.mark.alt' => __('No alternative text'),
            'editor.tree.menu.open' => __('Actions for %1'),
            'editor.tree.menu.moveUp' => __('Move up'),
            'editor.tree.menu.moveDown' => __('Move down'),
            'editor.tree.menu.duplicate' => __('Duplicate'),
            'editor.tree.menu.addColumn' => __('Add a column'),
            'editor.tree.menu.addItem' => __('Add an item under it'),
            'editor.tree.menu.addBlock' => __('Add a block'),
            'editor.tree.menu.addInto' => __('Add inside it'),
            'editor.tree.menu.delete' => __('Delete'),
            'editor.form.undescribed' => __('This screen has nothing to edit for this part. It stays as it is.'),
            'editor.form.required' => __('Required'),
            'editor.form.unset' => __('Not set'),
            'editor.form.untitled' => __('Untitled'),
            'editor.form.restGroup' => __('Categories added later'),
            'editor.form.linkItem' => __('Link'),
            'editor.form.yes' => __('Yes'),
            'editor.form.no' => __('No'),
            'editor.form.catalogue.failed' => __(
                'The categories and pages of this shop could not be listed. Reload the page to try again.'
            ),
            'editor.form.titles.needed' => __('An item needs a title.'),
            'editor.form.titles.empty' => __(
                'Left empty, the name of whatever this leads to is shown, where it leads anywhere.'
            ),
            'editor.form.titles.emptyNamed' => __('Left empty, "%1" is shown.'),
            'editor.form.titles.inView' => __('In %1. %2: “%3”. Left empty, the %2 one shows.'),
            'editor.form.picture.size' => __('%1 × %2 · %3 KB'),
            'editor.form.picture.shown' => __(
                'Shown at about %1 × %2 px here; the shop serves a version of that size.'
            ),
            'editor.form.picture.unreadable' => __('This file is no picture the shop can show. Choose another.'),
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
            'editor.preview.phone' => __('Phone'),
            'editor.preview.below' => __('below %1'),
            'editor.preview.drawer' => __('Phone, and every screen below %1 px: the menu is a drawer'),
            'editor.preview.from' => __('%1, from %2 px'),
            'editor.preview.screens' => __(
                'The %1 theme’s own breakpoints. A column’s width and what is shown are set for each.'
            ),
            'editor.preview.hidden' => __('Not shown on this screen (%1)'),
            'editor.preview.phones' => __('phones'),
            'editor.mark.group' => __('Category group · follows the catalogue'),
            'editor.mark.filter' => __('Filter links · follow the catalogue'),
            'editor.preview.invalid' => __('The preview could not be updated. Check %1.'),
            'editor.preview.unavailable' => __('The preview is not available in this shop.'),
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
            'editor.preview.updating' => __('Updating the preview…'),
            'editor.preview.visitFailed' => __(
                'The preview could not show this visit. Any menu still visible is from an earlier visit. Try again or reset the visit.'
            ),
            'editor.preview.campaignFailed' => __('The campaign preview is unavailable. Reopen the campaign to try again.'),
            'editor.preview.retry' => __('Try again'),
            'editor.preview.notUpdated' => __(
                'The preview could not be updated, so it still shows an earlier version of your changes. It updates '
                . 'again with your next change.'
            ),
            'editor.preview.size' => __('%1 px wide, shown at %2%'),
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
            'editor.save.refusedTree' => __(
                'Not saved: the menu is not complete at %1. It saves again as soon as you mend that part.'
            ),
            'editor.save.stale' => __(
                'Someone else has saved this menu, so nothing you change here is saved any more. Read the menu '
                . 'again to see their version; everything you changed on this screen is lost.'
            ),
            'editor.save.reload' => __('Read the menu again'),
            'editor.comparison.reading' => __('Comparing changes…'),
            'editor.comparison.failed' => __(
                'Could not compare this version with the regular menu. Your edits are still here.'
            ),
            'editor.save.failed' => __(
                'The draft could not be saved: the server did not answer. Your changes are still here; nothing '
                . 'changed on the storefront.'
            ),
            'editor.save.saved' => __('The draft is saved. The storefront is unchanged until you publish.'),
            'editor.save.unsaved' => __('Unsaved changes'),
            'editor.save.draft' => __('Save draft'),
            'editor.save.campaign' => __('Save'),
            'editor.header.versions' => __('Versions'),
        ];
    }

    /**
     * Making the menu live: the way in, what it will change, and where it stands afterwards
     *
     * @return array<string, string>
     */
    public function versionPhrases(): array
    {
        return $this->countedInDrawer() + $this->rendered($this->designChoices() + [
            'editor.rule.and' => __('and'),
            'editor.rule.or' => __('or'),
            'change.added' => __('Added %1 to the bar'),
            'change.inside' => __('Added %1 in %2'),
            'change.removed' => __('Removed %1 from the bar'),
            'change.removedIn' => __('Removed %1 from %2'),
            'change.front' => __('Moved %1 to the front of the bar'),
            'change.moved' => __('Moved %1 to place %2 in the bar'),
            'change.movedIn' => __('Moved %1 to place %2 in %3'),
            'change.changed' => __('Changed %1'),
            'change.changedIn' => __('Changed %1 in %2'),
            'change.shown' => __('Shown only when %1.'),
            'change.more' => __('and %1 more'),
            'change.gone' => __('removed'),
            'change.noLink' => __('no link'),
            'change.always' => __('always shown'),
            'change.on' => __('on'),
            'change.off' => __('off'),
            'change.themeOwn' => __('the theme’s own'),
            'change.storeSetting' => __('the store’s setting'),
            'change.newest' => __('newest first'),
            'change.sale' => __('on sale'),
            'change.best' => __('best sellers'),
            'change.none' => __('none'),
            'change.dropdown' => __('dropdown'),
            'change.panel' => __('panel'),
            'change.tabs' => __('tabs'),
            'change.col' => __('a column'),
            'change.banner' => __('the banner'),
            'change.cats' => __('the subcategories of %1'),
            'change.catalogue' => __('the catalogue'),
            'change.links' => __('a list of links'),
            'change.filter' => __('filter links'),
            'change.products' => __('the products'),
            'change.cms' => __('a CMS block'),
            'change.title' => __('title'),
            'change.badge' => __('badge'),
            'change.highlight' => __('highlight'),
            'change.link' => __('link'),
            'change.submenu' => __('submenu'),
            'change.rule' => __('display rule'),
            'change.productsShown' => __('products shown'),
            'change.number' => __('number of products'),
            'change.image' => __('image'),
            'change.icon' => __('icon'),
            'change.iconOfSet' => __('%1 (%2)'),
            'change.ownDesign' => __('its own design'),
            'change.alt' => __('alternative text'),
            'change.kicker' => __('small heading'),
            'change.button' => __('button'),
            'change.width' => __('width'),
            'change.category' => __('category'),
            'change.levels' => __('levels'),
            'change.order' => __('order'),
            'change.overrides' => __('renamed or hidden categories'),
            'change.attribute' => __('attribute'),
            'change.look' => __('look'),
            'change.all' => __('the “all” link'),
            'change.counts' => __('product counts'),
            'change.devices' => __('devices'),
            'change.empty' => __('empty categories'),
            'change.limit' => __('limit'),
            'change.block' => __('block'),
            'change.css' => __('CSS class'),
            'change.design' => __('Design'),
            'change.linkList' => __('links'),
            'schedule.title' => __('Schedule “%1”'),
            'schedule.own' => __('Its own changes, laid over the regular menu'),
            'schedule.empty' => __('Nothing differs from the live version.'),
            'schedule.emptyOwn' => __('Nothing differs from the regular menu yet.'),
            'schedule.takes' => __('Takes over on'),
            'schedule.hands' => __('Hands back on'),
            'schedule.time' => __('Time'),
            'schedule.zone' => __(
                'Times are the shop’s own: %1. The switch happens when cron next runs, which is within a minute.'
            ),
            'schedule.both' => __('Both dates are needed.'),
            'schedule.order' => __('It has to hand back after it takes over.'),
            'schedule.over' => __('That is already over: it is %1, %2.'),
            'schedule.ahead' => __('Pick a time after now: it is %1, %2.'),
            'schedule.invalid' => __(
                'Pick an available half hour in the shop’s time zone. The time must still be ahead.'
            ),
            'schedule.overlaps' => __(
                'Overlaps %1 (%2 to %3). Where two campaigns overlap, the one that started later is shown.'
            ),
            'schedule.follows' => __(
                '%1 takes over at the moment this one hands back, so the regular menu does not show in between.'
            ),
            'schedule.precedes' => __('%1 hands over to this one at that moment.'),
            'schedule.waits' => __(
                'The regular menu is not published yet. A campaign is laid over it, so this one shows nowhere until '
                . 'you publish the regular menu.'
            ),
            'schedule.back' => __(
                'When it ends, the regular menu is back as it is '
                . 'published at that moment. Nothing has to be undone by hand.'
            ),
            'schedule.cache' => __(
                'Going live clears one cache tag, the menu’s own. Where the menu is its own cached fragment only '
                . 'that is rebuilt; where it is part of each cached '
                . 'page, those pages are rebuilt as visitors ask for them.'
            ),
            'schedule.when' => __('When'),
            'schedule.now' => __('Now'),
            'schedule.nowHelp' => __('Visitors get it with their next page.'),
            'schedule.later' => __('At a set time'),
            'schedule.laterHelp' => __('For a change that should go live when nobody is at the desk.'),
            'schedule.goes' => __('Goes live on'),
            'schedule.laterButton' => __('Publish on %1 at %2'),
            'schedule.first' => __('What goes live'),
            'schedule.since' => __('Changes since the live version'),
            'schedule.initialUncounted' => __('The current draft. From then on the module writes the menu.'),
            'schedule.note' => __('Note'),
            'schedule.noteHelp' => __('For the list of versions: what changed and why.'),
            'schedule.manual' => __('Where I put it'),
            'schedule.from' => __('%1 (from %2)'),
            'schedule.single' => __(
                '%1 is this menu with its own changes on top, so it takes '
                . 'these changes too. What it changed itself stays its own.'
            ),
            'schedule.multiple' => __(
                '%1 are this menu with their own changes on top, so they take these '
                . 'changes too. What they changed themselves stays theirs.'
            ),
            'schedule.replace' => __('This replaces the publish scheduled for %1 at %2.'),
            'editor.publish.regular' => __('Publish the regular menu'),
            'editor.publish.pending' => __(
                'Scheduled: the regular menu changes on %1 at %2. Until then the storefront is unchanged.'
            ),
            'editor.publish.stop' => __('Cancel scheduled publish'),
            'editor.publish.stopTitle' => __('Cancel the scheduled publish?'),
            'editor.publish.stopText' => __('The regular menu stays as it is. The draft keeps your changes.'),
            'editor.publish.stopConfirm' => __('Cancel publish'),
            'editor.campaign.regular.design' => __('The design of the menu belongs to the regular menu; a campaign '
                . 'changes the items and their own design.'),
            'editor.campaign.regular.place' => __('Where the menu is shown belongs to the regular menu; a campaign '
                . 'changes the items.'),
            'editor.campaign.regular.open' => __('Open the regular menu'),
            'editor.campaign.new' => __('New campaign…'),
            'editor.campaign.title' => __('New campaign'),
            'editor.campaign.name' => __('Name'),
            'editor.campaign.start' => __(
                'Start from the current draft with no dates. The regular menu stays as it is.'
            ),
            'editor.campaign.limit' => __('Use at most 255 characters.'),
            'editor.campaign.create' => __('Create campaign'),
            'editor.campaign.blocked' => __(
                'The campaign has to be saved first. The message above says what stops it.'
            ),
            'editor.campaign.failed' => __('The change could not be saved. Check the version and try again.'),
            'editor.campaign.saved' => __('Saved. This campaign has no dates yet.'),
            'editor.campaign.unchanged' => __('Saved. The schedule is unchanged: %1 takes over on %2 at %3.'),
            'editor.campaign.scheduled' => __('%1 takes over on %2 at %3 and hands back on %4 at %5.'),
            'editor.campaign.scheduledWaits' => __(
                '%1 has its dates: %2 at %3 to %4 at %5. It shows only once the regular menu is published.'
            ),
            'editor.campaign.discardTitle' => __('Leave this campaign?'),
            'editor.campaign.discardText' => __(
                'Your unsaved campaign changes will be lost. Cancel to stay here and save them.'
            ),
            'editor.campaign.discardConfirm' => __('Discard changes'),
            'editor.publish.open' => __('Publish'),
            'editor.publish.reload' => __('Reload versions'),
            'editor.publish.schedule' => __('Schedule'),
            'editor.publish.title' => __('Publish this menu'),
            'editor.publish.subtitle' => __('%1 · %2'),
            'editor.publish.design' => __('The Design'),
            'editor.publish.placement' => __('Placement'),
            'editor.publish.headers' => __('Headers that change hands'),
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
            'editor.publish.published' => __('Published. The regular menu is live in %1.'),
            'editor.publish.publishedNowhere' => __('Published. The regular menu is live.'),
            'editor.publish.publishedWithOne' => __(
                'Published. The regular menu is live in %1, and the campaign version %2 carries the changes.'
            ),
            'editor.publish.publishedWithBoth' => __(
                'Published. The regular menu is live in %1, and both campaign versions carry the changes.'
            ),
            'editor.publish.publishedWithAll' => __(
                'Published. The regular menu is live in %1, and all %2 campaign versions carry the changes.'
            ),
            'editor.publish.stopped' => __(
                'The scheduled publish is cancelled. The regular menu stays as it is, and the draft keeps your '
                . 'changes.'
            ),
            'editor.publish.blocked' => __('The draft has to be saved first. The message above says what stops it.'),
            'editor.publish.ask' => __('Ask for publishing'),
            'editor.publish.asked' => __('%1 asked for publishing on %2.'),
            'editor.publish.askedNow' => __(
                'Asked. Whoever may publish sees it here and on the Versions page. Your draft stays as it is.'
            ),
            'editor.publish.askedAlready' => __('Publishing was already asked for: by %1, on %2.'),
            'editor.publish.askFailed' => __('The request could not be left. Try again.'),
            'editor.publish.takeBack' => __('Take the request back'),
            'editor.publish.takenBack' => __('The request to publish is taken back.'),
            'editor.publish.takeBackFailed' => __('The request could not be taken back. Try again.'),
            'editor.publish.nothingToPublish' => __(
                'Nothing to publish: this draft is already what visitors see.'
            ),
            'editor.publish.failed' => __('The menu could not be published.'),
        ]);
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
            'editor.blocks.add.panel' => __('Add a column'),
            'editor.blocks.add.column' => __('Add a block'),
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
            'editor.add.open' => __('Add'),
            'editor.add.title' => __('Add to the bar'),
            'editor.add.under' => __('Add under %1'),
            'editor.add.search.label' => __('Find a category or a page'),
            'editor.add.search.searching' => __('Searching…'),
            'editor.add.search.failed' => __('The search could not be run. Try again.'),
            'editor.add.search.more' => __('Show more'),
            'editor.add.none' => __('Nothing is called “%1”. Categories and CMS pages are searched by name.'),
            'editor.add.nowhere' => __('There is nowhere here for that.'),
            'editor.add.group.own' => __('Of your own'),
            'editor.add.group.categories' => __('Categories'),
            'editor.add.group.pages' => __('CMS pages'),
            'editor.add.row.address' => __('An address'),
            'editor.add.row.address.about' => __('A link to anywhere, in the shop or outside it.'),
            'editor.add.row.address.start' => __('New link'),
            'editor.add.row.title' => __('A title without a link'),
            'editor.add.row.title.about' => __('It opens its submenu and leads nowhere itself.'),
            'editor.add.row.title.start' => __('New item'),
            'editor.add.row.group' => __('A category group'),
            'editor.add.row.group.about' => __('All subcategories of a category, kept in step with the catalogue.'),
            'editor.add.tag.inBar' => __('in the bar'),
            'editor.add.tag.off' => __('switched off'),
            'editor.add.catalogue.loading' => __('Listing the categories and pages of this shop…'),
            'editor.add.catalogue.failed' => __(
                'The categories and pages of this shop could not be listed. Search by name instead.'
            ),
            'editor.addBlock.title' => __('Add a block'),
            'editor.addBlock.group' => __('Blocks'),
            'editor.addBlock.about.cats' => __('All subcategories of a category. A new one appears by itself.'),
            'editor.addBlock.about.links' => __('A heading and links you choose: categories, pages, addresses.'),
            'editor.addBlock.about.filter' => __(
                'One link for each value of an attribute, such as material, that products in a category have.'
            ),
            'editor.addBlock.about.products' => __(
                'The newest, the reduced or the best-selling products of a category.'
            ),
            'editor.addBlock.about.banner' => __('A picture with a heading and a button.'),
            'editor.addBlock.about.cms' => __('Anything built in Content › Blocks, written into the panel as it is.'),
        ];
    }

    /**
     * The three tabs of the left column, the way back from each pane, and what the preview says under it
     *
     * @return array<string, Phrase>
     */
    private function tabs(): array
    {
        return [
            'editor.tabs.label' => __('What to edit'),
            'editor.tabs.items' => __('Items'),
            'editor.tabs.design' => __('Design'),
            'editor.tabs.place' => __('Placement'),
            'editor.tabs.backToItems' => __('Back to the items'),
            'editor.tabs.backToDesign' => __('Back to the design of the menu'),
            'editor.tabs.backToPart' => __('Back to “%1”'),
            'editor.preview.note.designMenu' => __(
                'These are the menu’s defaults. Click a part in the preview to design it by itself.'
            ),
            'editor.preview.note.designPart' => __(
                'The part you are designing is outlined. Click another part to design that one.'
            ),
            'editor.preview.note.itemsPart' => __(
                'The part you are editing is outlined. Click anything else in the preview to edit that.'
            ),
            'editor.preview.note.itemsNone' => __(
                'Click anything in the preview to edit it. The submenu stays open while you work in it.'
            ),
            'editor.preview.note.tryIt' => __('Behaves as on the storefront: hover, click, Tab and Escape.'),
        ];
    }

    /**
     * The fields of the menu's Design and their choices, as its card and every list of changes name them
     *
     * @return array<string, Phrase>
     */
    private function designChoices(): array
    {
        return [
            'editor.design.barFrom' => __('The menu is a bar from'),
            'editor.design.align' => __('Alignment'),
            'editor.design.alignCenter' => __('Centred'),
            'editor.design.alignLeft' => __('Left'),
            'editor.design.letters' => __('Letters'),
            'editor.design.capitals' => __('Capitals'),
            'editor.design.asTyped' => __('As typed'),
            'editor.design.accentField' => __('Colour of highlighted titles and badges'),
            'editor.design.themeAccent' => __('The theme’s accent'),
            'editor.design.trigger' => __('A submenu opens on'),
            'editor.design.hover' => __('Hover'),
            'editor.design.click' => __('Click'),
            'editor.design.animation' => __('It appears with'),
            'editor.design.fade' => __('A fade'),
            'editor.design.shift' => __('A short rise'),
            'editor.design.noAnimation' => __('No animation'),
            'editor.design.mobile' => __('A submenu'),
            'editor.design.drill' => __('Slides to its own screen'),
            'editor.design.accordion' => __('Opens in place'),
            'editor.design.bottom' => __('Bottom bar'),
            'editor.design.pictures' => __('Pictures in a panel are loaded'),
            'editor.design.picturesOpen' => __('When it first opens'),
            'editor.design.picturesPage' => __('With the page'),
            'editor.design.submenus' => __('Submenus are loaded'),
            'editor.design.submenusPage' => __('With the page'),
            'editor.design.submenusNeeded' => __('When first needed'),
        ];
    }

    /**
     * The card of the menu's own Design: its title, its groups, each field's help and the contrast of its accent
     *
     * @return array<string, Phrase>
     */
    private function menuDesign(): array
    {
        return [
            'editor.design.title' => __('Design of the menu'),
            'editor.design.subtitle' => __(
                'What every part starts from. Pick a part in the preview to design it by itself.'
            ),
            'editor.design.bar' => __('The bar'),
            'editor.design.barFromFamily' => __('On the %1 theme, the menu is a bar from'),
            'editor.design.barFromHelp' => __(
                'Below that screen it is the drawer. %1 is where the %2 theme’s own header switches; the bar '
                . 'check measures on the screen picked here.'
            ),
            'editor.design.breakpoint' => __('%1 %2'),
            'editor.design.lettersHelp' => __(
                'Capitals take about a fifth more room. The bar check counts with what is chosen here.'
            ),
            'editor.design.accent' => __('Accent'),
            'editor.design.accentHex' => __('Colour as a hex value'),
            'editor.design.accentInvalid' => __('Six hex digits after the #, such as #7a4b1f.'),
            'editor.design.accentEmpty' => __('Empty: the theme’s own accent.'),
            'editor.design.contrastOk' => __('Contrast on the bar is %1 : 1. Text of this size needs 4.5 : 1.'),
            'editor.design.contrastLow' => __(
                'Contrast on the bar is %1 : 1. Text of this size needs 4.5 : 1, so many visitors will not be '
                . 'able to read it.'
            ),
            'editor.design.opening' => __('Opening'),
            'editor.design.hoverHelp' => __(
                'Hover waits 150 ms, so a pointer on its way across the bar opens nothing. Keyboard and touch '
                . 'use the small arrow button either way.'
            ),
            'editor.design.clickHelp' => __('The title itself opens the submenu; its link moves to “All …” inside.'),
            'editor.design.animationHelp' => __('Left out for visitors whose device asks for less motion.'),
            'editor.design.phones' => __('Phones'),
            'editor.design.bottomHelp' => __(
                'Home, Menu, Search, Account and Bag at the foot of the screen, where a thumb reaches.'
            ),
            'editor.design.weight' => __('Weight'),
            'editor.design.picturesHelp' => __(
                'The links are in the page either way, so search engines and screen readers get the whole menu.'
            ),
            'editor.design.submenusNeededHelp' => __(
                'The page carries the bar and stays lighter. The submenus come in one cached request when a visitor '
                . 'first heads for the menu.'
            ),
        ];
    }

    /**
     * A part's own design
     *
     * The mark and the row that say it has one, its groups, its shared controls and the note that ends it.
     *
     * @return array<string, Phrase>
     */
    private function partDesign(): array
    {
        return [
            'editor.partDesign.mark' => __('Has its own design: %1'),
            'editor.partDesign.word.colour' => __('colour'),
            'editor.partDesign.word.background' => __('background'),
            'editor.partDesign.word.type' => __('type'),
            'editor.partDesign.word.spacing' => __('spacing'),
            'editor.partDesign.word.shape' => __('shape'),
            'editor.partDesign.word.icon' => __('icon'),
            'editor.partDesign.word.picture' => __('picture'),
            'editor.partDesign.word.heading' => __('heading'),
            'editor.partDesign.word.links' => __('links'),
            'editor.partDesign.word.panel' => __('panel'),
            'editor.partDesign.row.group' => __('Design'),
            'editor.partDesign.row.field' => __('Its own design'),
            'editor.partDesign.row.none' => __('None: as the menu and the theme say'),
            'editor.partDesign.row.open' => __('Design'),
            'editor.partDesign.title' => __('Title'),
            'editor.partDesign.menus' => __('The menu’s'),
            'editor.partDesign.menusLower' => __('the menu’s'),
            'editor.partDesign.accent' => __('Accent'),
            'editor.partDesign.own' => __('Its own'),
            'editor.partDesign.asTitle' => __('as the title'),
            'editor.partDesign.none' => __('none'),
            'editor.partDesign.asItIs' => __('as it is'),
            'editor.partDesign.pickColour' => __('%1, pick a colour'),
            'editor.partDesign.backTo' => __('Back to %1'),
            'editor.partDesign.hexInvalid' => __('Six hex digits after the #.'),
            'editor.partDesign.menusPixels' => __('The menu’s (%1 px)'),
            'editor.partDesign.pixels' => __('%1 px'),
            'editor.partDesign.padding' => __('Padding'),
            'editor.partDesign.square' => __('Square'),
            'editor.partDesign.soft' => __('Soft'),
            'editor.partDesign.round' => __('Round'),
            'editor.partDesign.boxNote' => __(
                'With a background the title sits in a box of its own; the bar keeps its height.'
            ),
            'editor.partDesign.cornersNote' => __('Corners show once the item has a background.'),
            'editor.partDesign.beside' => __('Beside the title'),
            'editor.partDesign.nothing' => __('Nothing'),
            'editor.partDesign.anIcon' => __('An icon'),
            'editor.partDesign.aPicture' => __('A picture'),
            'editor.partDesign.icon' => __('Icon'),
            'editor.partDesign.picture' => __('Picture, from the media gallery'),
            'editor.partDesign.pictureHelp' => __(
                'Shown at 22 px beside the title, 44 px above it. The shop serves a version of that size.'
            ),
            'editor.partDesign.pictureNotHere' => __(
                'A picture cannot be chosen here: your role may not use the media gallery.'
            ),
            'editor.partDesign.choosePicture' => __('Choose a picture'),
            'editor.partDesign.changePicture' => __('Choose another'),
            'editor.partDesign.noPicture' => __('No picture chosen'),
            'editor.partDesign.pictureFailed' => __('The media gallery did not open.'),
            'editor.partDesign.allIcons' => __('All icons'),
            'editor.partDesign.iconOfSet' => __('%1 from %2'),
            'editor.icons.title' => __('Choose an icon'),
            'editor.icons.search' => __('Find an icon'),
            'editor.icons.sets' => __('Icon sets'),
            'editor.icons.loading' => __('Finding icons…'),
            'editor.icons.none' => __('No icon here fits “%1”.'),
            'editor.icons.noneNote' => __('Try another word or another set. Icons are named in English.'),
            'editor.icons.failed' => __('The icons could not be read.'),
            'editor.icons.more' => __('Show more'),
            'editor.partDesign.where' => __('Where'),
            'editor.partDesign.beforeTitle' => __('Before the title'),
            'editor.partDesign.aboveIt' => __('Above it'),
            'editor.partDesign.whereHelp' => __('Decoration only: a screen reader reads the title, not the icon.'),
            'editor.partDesign.lineBeforeHelp' => __(
                'A thin rule at its left edge, to set it apart from the column before.'
            ),
            'editor.partDesign.asLink' => __('as the link'),
            'editor.partDesign.bannerNote' => __(
                'A banner takes its colours from its picture; here it only gets its corners.'
            ),
            'editor.partDesign.ownEnd' => __('Its own: %1. Everything else is the menu’s and the theme’s.'),
            'editor.partDesign.remove' => __('Remove its own design'),
            'editor.partDesign.nothingOwn' => __('Nothing of its own yet: it looks as the menu and the theme say.'),
        ];
    }

    /**
     * The Placement card: where the menu is shown, the widget that places it by hand, and each store view, taken or not
     *
     * @return array<string, Phrase>
     */
    private function placement(): array
    {
        return [
            'editor.placement.title' => __('Placement'),
            'editor.placement.subtitle' => __('Where this menu is shown and in which store views.'),
            'editor.placement.where' => __('Where'),
            'editor.placement.header' => __('The header'),
            'editor.placement.headerText' => __(
                'In place of the theme’s own category menu, on wide screens and in the phone drawer.'
            ),
            'editor.placement.manual' => __('Where I put it'),
            'editor.placement.manualText' => __(
                'Nothing is replaced. A widget or a line of layout XML places the menu.'
            ),
            'editor.placement.widget' => __('Widget'),
            'editor.placement.widgetValue' => __('Mega Menu, menu “%1”'),
            'editor.placement.widgetHelp' => __(
                'Content › Widgets › Add Widget, or in layout XML a block with the argument menu_code = %1.'
            ),
            'editor.placement.storeViews' => __('Store views'),
            'editor.placement.inHeader' => __('%1 theme · its menu is found and replaced'),
            'editor.placement.byHand' => __('%1 theme'),
            'editor.placement.off' => __('%1 theme · shows the theme’s own menu'),
            'editor.placement.taken' => __('%1 theme · shows “%2”. One menu per place in a store view.'),
            'editor.placement.takes' => __('%1 theme · shows “%2” now. Publishing this menu takes its place here.'),
            'editor.placement.note' => __(
                'Category and page names come from each store view’s catalogue. Titles of your own are typed per '
                . 'store view: pick it at the top right.'
            ),
            'editor.save.refusedDesign' => __(
                'The design is not saved: the value marked is not one it can take. Correct it and the menu saves '
                . 'again.'
            ),
            'editor.save.refusedPlacement' => __(
                'The placement is not saved: the value marked is not one it can take. Correct it and the menu '
                . 'saves again.'
            ),
        ];
    }

    /**
     * Display rules: the inspector's row, the marks of the tree, the drawer, who sees it, and the note about screens
     *
     * @return array<string, Phrase>
     */
    private function rules(): array
    {
        return [
            'editor.rule.shown' => __('Shown'),
            'editor.rule.onlyWhen' => __('Only when %1'),
            'editor.rule.always' => __('Always, to everyone'),
            'editor.rule.change' => __('Change the rule'),
            'editor.rule.add' => __('Add a rule'),
            'editor.rule.hiddenToday' => __('Not in the preview: its rule is not met for %1 today.'),
            'editor.rule.hiddenOn' => __('Not in the preview: its rule is not met for %1 on %2.'),
            'editor.rule.viewAs' => __('View as %1'),
            'editor.rule.viewAsOn' => __('View as %1, %2'),
            'editor.rule.markShown' => __('Shown only when %1'),
            'editor.rule.markHidden' => __('Not shown for this “View as”'),
            'editor.rule.drawerTitle' => __('When “%1” is shown'),
            'editor.rule.showOnlyWhen' => __('Show only when'),
            'editor.rule.builder.preview' => __('Preview'),
            'editor.rule.builder.loading' => __('Loading the rule editor…'),
            'editor.rule.builder.failed' => __(
                'The rule editor could not be loaded, so the rule cannot be changed now. Close the drawer and open it '
                . 'again, or reload the page.'
            ),
            'editor.rule.remove' => __('Remove the rule'),
            'editor.rule.cancel' => __('Cancel'),
            'editor.rule.apply' => __('Apply'),
            'editor.rule.who.title' => __('Who sees it'),
            'editor.rule.who.page' => __('On which page'),
            'editor.rule.who.group' => __('Customer group'),
            'editor.rule.who.guests' => __('Guests (%1)'),
            'editor.rule.who.anyDay' => __('Any day'),
            'editor.rule.who.until' => __('Until %1'),
            'editor.rule.who.from' => __('From %1'),
            'editor.rule.who.between' => __('%1 – %2'),
            'editor.rule.who.day' => __('%1'),
            'editor.rule.who.shownCell' => __('%1, %2: shown'),
            'editor.rule.who.hiddenCell' => __('%1, %2: hidden'),
            'editor.rule.who.loading' => __('Asking who sees it…'),
            'editor.rule.who.failed' => __(
                'Who sees it could not be worked out. Change the rule or the page to ask again.'
            ),
            'editor.rule.who.noRule' => __('No rule: everyone sees it.'),
            'editor.rule.who.nobody' => __('Nobody matches. Check that two conditions do not rule each other out.'),
            'editor.rule.who.nobodyOnPage' => __(
                'Nobody matches on this page. Check that two conditions do not rule each other out.'
            ),
            'editor.rule.who.seen' => __('Seen by %1 of %2 customer groups.'),
            'editor.rule.who.today' => __('Today, %1, is the shaded column.'),
            'editor.rule.who.choosePage' => __('The rule looks at the page: choose one above.'),
            'editor.rule.who.known' => __(
                'A customer group is known as soon as someone signs in; a guest is in %1.',
                __('Not logged in')
            ),
            'editor.rule.screen.title' => __('The screen is not part of the rule.'),
            'editor.rule.screen.text' => __(
                'A page is cached once for every screen, so the server cannot know the device when it writes the '
                . 'menu. To show something on phones only, use “Shown on” on the item: it has a switch for each of '
                . 'the theme’s screens and hides the item with CSS.'
            ),
        ];
    }

    /**
     * The "View as" row above the preview: the customer group, the page and the day the preview is a visit of
     *
     * @return array<string, Phrase>
     */
    private function viewAs(): array
    {
        return [
            'editor.viewAs.label' => __('View as'),
            'editor.viewAs.group' => __('Customer group'),
            'editor.viewAs.page' => __('Page'),
            'editor.viewAs.day' => __('Day'),
            'editor.viewAs.reset' => __('Reset'),
            'editor.preview.mode' => __('Preview behaves as'),
            'editor.preview.edit' => __('Edit'),
            'editor.preview.try' => __('Try it'),
        ];
    }

    /**
     * The version row: the version chosen, the store view, how the version stands and what is live
     *
     * @return array<string, Phrase>
     */
    private function version(): array
    {
        return [
            'editor.version.label' => __('Version'),
            'editor.version.storeView' => __('Store view'),
            'editor.version.draft' => __('Regular menu: draft'),
            'editor.version.regular' => __('Regular menu'),
            'editor.version.campaignFrom' => __('%1: from %2'),
            'editor.version.campaignUndated' => __('%1: no dates yet'),
            'editor.version.fresh' => __('First draft'),
            'editor.version.badge.fresh' => __('Not published yet'),
            'editor.version.badge.scheduled' => __('Scheduled · %1 to %2'),
            'editor.version.badge.undated' => __('No dates yet'),
            'editor.version.badge.same' => __('Same as live'),
            'editor.version.line.fresh' => __('Nothing is published yet: the storefront shows the theme’s own menu.'),
            'editor.version.line.freshHeld' => __('Nothing is published yet: the storefront shows “%1”.'),
            'editor.version.line.freshManual' => __(
                'Nothing is published yet: the place you put it in stays empty.'
            ),
            'editor.version.line.campaignWaits' => __(
                'This campaign shows nowhere yet: the regular menu it is laid over is not published.'
            ),
            'editor.version.line.campaign.none' => __(
                'The regular menu with no changes of its own yet. Takes over on %2 at %3, hands back on %4 at %5.'
            ),
            'editor.version.line.campaignUndated.none' => __(
                'The regular menu with no changes of its own yet. It has no dates either, so it never takes over.'
            ),
            'editor.version.line.live' => __('Live now: %1, published %2 at %3.'),
            'editor.version.line.liveToday' => __('Live now: %1, published today at %2.'),
            'editor.version.line.liveThis' => __('Live now: this version, published %1 at %2.'),
            'editor.version.line.liveThisToday' => __('Live now: this version, published today at %1.'),
            'editor.version.line.noCampaigns' => __(
                'Live now: this version, published %1 at %2. No campaign versions.'
            ),
        ];
    }

    /**
     * The phrases that count something, in each plural form of the admin's language
     *
     * @return array<string, string>
     */
    private function counted(): array
    {
        return $this->plurals->forms(
            'editor.version.badge.changes',
            __('%1 change not published'),
            __('%1 changes not published')
        )
            + $this->plurals->forms(
                'editor.form.hidden',
                __('%1 column is not shown on this screen.'),
                __('%1 columns are not shown on this screen.')
            )
            + $this->plurals->forms('editor.form.blocks', __('%1 block'), __('%1 blocks'))
            + $this->plurals->forms('editor.icons.found', __('%1 icon'), __('%1 icons'))
            + $this->plurals->forms(
                'editor.undo.takenOut',
                __('Taken out, because the item can no longer hold it: %2.'),
                __('Taken out, because the item can no longer hold them: %2.')
            )
            + $this->plurals->forms(
                'editor.undo.links',
                __('The group is now a link of your own.'),
                __('The group is now %1 links of your own.')
            )
            + $this->plurals->forms(
                'editor.undo.items',
                __('The group is now an item of your own.'),
                __('The group is now %1 items of your own.')
            )
            + $this->plurals->forms(
                'editor.undo.settings',
                __('Taken out with the old category: what was set for %1 subcategory.'),
                __('Taken out with the old category: what was set for %1 subcategories.')
            )
            + $this->plurals->forms(
                'editor.version.line.campaign',
                __('The regular menu with %1 change of its own. Takes over on %2 at %3, hands back on %4 at %5.'),
                __('The regular menu with %1 changes of its own. Takes over on %2 at %3, hands back on %4 at %5.')
            )
            + $this->plurals->forms(
                'editor.version.line.campaignUndated',
                __('The regular menu with %1 change of its own. It has no dates yet, so it never takes over.'),
                __('The regular menu with %1 changes of its own. It has no dates yet, so it never takes over.')
            );
    }

    /**
     * What the publish drawer counts: the entries a first publish makes live and the checks that fail
     *
     * @return array<string, string>
     */
    private function countedInDrawer(): array
    {
        return $this->plurals->forms(
            'schedule.initial',
            __(
                'The %1 top-level category with its subcategories, as the theme shows it now. From then on the '
                . 'module writes the menu.'
            ),
            __(
                'The %1 top-level categories with their subcategories, as the theme shows them now. From then on '
                . 'the module writes the menu.'
            )
        )
            + $this->plurals->forms(
                'schedule.initialOwn',
                __('The draft, with %1 entry in its bar. From then on the module writes the menu.'),
                __('The draft, with %1 entries in its bar. From then on the module writes the menu.')
            )
            + $this->plurals->forms(
                'schedule.checks',
                __('%1 check fails. You can publish anyway; the list is under the preview.'),
                __('%1 checks fail. You can publish anyway; the list is under the preview.')
            );
    }

    /**
     * What the tree and the panes beside it count
     *
     * @return array<string, string>
     */
    private function countedInTree(): array
    {
        return $this->plurals->forms('editor.form.reference.products', __('%1 product'), __('%1 products'))
            + $this->plurals->forms(
                'editor.tree.summary',
                __('%2 in the bar. %1 takes its name from the catalogue.'),
                __('%2 in the bar. %1 take their name from the catalogue.')
            );
    }

    /**
     * What the checks count
     *
     * @return array<string, string>
     */
    private function countedByChecks(): array
    {
        return $this->plurals->forms(
            'editor.checks.needGroup',
            __('%2 needs about %3 px, for %4 customers, who get one item more'),
            __('%2 needs about %3 px, for %4 customers, who get %1 items more')
        )
            + $this->plurals->forms(
                'editor.checks.untranslated',
                __('%1 title is not translated for %2'),
                __('%1 titles are not translated for %2')
            )
            + $this->plurals->forms(
                'editor.checks.weight',
                __('The heaviest panel, %2, asks for %1 picture, about %3 KB'),
                __('The heaviest panel, %2, asks for %1 pictures, about %3 KB')
            )
            + $this->plurals->forms(
                'editor.checks.weightTab',
                __('The heaviest panel, %2, asks for %1 picture, about %3 KB for each tab'),
                __('The heaviest panel, %2, asks for %1 pictures, about %3 KB for each tab')
            )
            + $this->plurals->forms(
                'editor.checks.weightPage',
                __('The heaviest panel, %2, asks for %1 picture, about %3 KB, with every page'),
                __('The heaviest panel, %2, asks for %1 pictures, about %3 KB, with every page')
            )
            + $this->plurals->forms(
                'editor.checks.linksStart',
                __('Its %1 link is in the page from the start either way.'),
                __('Its %1 links are in the page from the start either way.')
            )
            + $this->plurals->forms(
                'editor.checks.linksNeeded',
                __('Its %1 link comes when a visitor first heads for the menu.'),
                __('Its %1 links come when a visitor first heads for the menu.')
            )
            + $this->plurals->forms(
                'editor.checks.parts',
                __('%1 part has a display rule'),
                __('%1 parts have a display rule')
            )
            + $this->plurals->forms(
                'editor.checks.variants',
                __('%2: the menu is written in %1 variant'),
                __('%2: the menu is written in %1 variants')
            )
            + $this->plurals->forms(
                'editor.checks.passes',
                __('%1 colour set on a part passes the contrast check'),
                __('%1 colours set on parts pass the contrast check')
            )
            + $this->plurals->forms(
                'editor.checks.keysNote',
                __('%1 item carries a small button that opens and closes its submenu; Escape closes it. Tab alone '
                    . 'never opens one.'),
                __('%1 items carry a small button that opens and closes their submenu; Escape closes it. Tab alone '
                    . 'never opens one.')
            );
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
