<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\MeasuredBarPhrases;
use Magento\Framework\Phrase;

/**
 * The Menus island's own wording, translated when read
 *
 * Exactly the keys the island asks for (`Test/_contract/admin-pages/menus-phrases.json`). The module's name and the
 * page's name above it come with the module's frame, not from here. `%1` … `%n` are filled by the island from the
 * page's document; a count sentence is one key per plural form of the admin's language (`.one`, `.other`, `.few` …),
 * `%1` being the count.
 *
 * - `menus.card.*`, `menus.empty.*`, `menus.failed.*`: the card of menus — its title and the line under it, the shop
 *   with no menu and its ways to start, the list that could not be loaded;
 * - `menus.row.*`: a menu's row — its state, how far its draft is ahead, what its checks found, where it is placed, a
 *   bar with nothing in it or that could not be read, a draft AI Models is asked for, and the row's menu of actions;
 * - `menus.line.*`: the row's line of facts, one key per code of what is live and what comes next (MenuLine);
 * - `menus.note.*`: what a store view shows in place of a published menu, one key per code (MenuStanding);
 * - `menus.headers.*`, `menus.upcoming.*`, `menus.transfer.*`: the side column. A switch under one of the same menu
 *   has a sentence of its own (`.follows`), since the entry above names the menu (ComingUp);
 * - `menus.action.*`: the header's buttons, and an action that could not be completed;
 * - `menus.create.*`, `menus.fault.*`: the drawer "New menu", its fields and their faults (the island works out the
 *   identifier for `menus.create.nameHelp`; `menus.create.seed.*` describe the seeds by their code);
 * - `menus.rename.*`, `menus.delete.*`: renaming in the row, and the question before a delete;
 * - `menus.result.*`: what an action did, shown on the page's message strip;
 * - `menus.import.*`: the drawer "Import a menu", what a file holds, each link this shop does not have with its two
 *   choices and what the chosen one does, and why a file cannot be imported;
 * - `bar.estimated`: beside a bar that was measured without its theme's font (MeasuredBarPhrases).
 */
class MenusPhrases implements PagePhrasesInterface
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
        return $this->card()
            + $this->row()
            + $this->line()
            + $this->notes()
            + $this->sideColumn()
            + $this->newMenu()
            + $this->rowActions()
            + $this->results()
            + $this->importedFile()
            + $this->importedLinks()
            + $this->measuredBar->getPhrases();
    }

    /**
     * The header's buttons and the card of menus around its rows
     *
     * @return array<string,string>
     */
    private function card(): array
    {
        return $this->rendered([
            'menus.action.new' => __('New menu'),
            'menus.action.import' => __('Import'),
            'menus.action.failed' => __(
                'The change could not be completed. Reload the page to see where the menus stand, then try again.'
            ),
            'menus.loading' => __('Loading the menus…'),
            'menus.card.title' => __('Menus'),
            'menus.card.none' => __('The storefront shows the theme’s own menu.'),
            'menus.card.loading' => __('Loading…'),
            'menus.card.unavailable' => __('Not available'),
            'menus.empty.title' => __('No menu yet'),
            'menus.empty.text' => __(
                'The storefront shows the theme’s own category menu. The module changes nothing until a menu is '
                . 'published. The quickest start is the menu the theme shows today, written by the module: nothing '
                . 'looks different, and from there you change it one item at a time.'
            ),
            'menus.empty.catalogue' => __('Start from the catalogue'),
            'menus.empty.other' => __('Other ways to start'),
            'menus.failed.title' => __('The menus could not be loaded'),
            'menus.failed.text' => __(
                'The storefront is not affected: it keeps showing each menu as it was last published.'
            ),
        ]) + $this->plurals->forms('menus.card.count', __('%1 menu. %2 live.'), __('%1 menus. %2 live.'));
    }

    /**
     * What a menu's row says above its line of facts
     *
     * @return array<string,string>
     */
    private function row(): array
    {
        return $this->rendered([
            'menus.row.live' => __('Live'),
            'menus.row.draft' => __('Draft'),
            'menus.row.scheduled' => __('Scheduled'),
            'menus.row.notShown' => __('Not shown'),
            'menus.row.unchecked' => __('Could not be checked'),
            'menus.row.header' => __('Header'),
            'menus.row.manual' => __('Placed by a widget'),
            'menus.row.noStoreView' => __('no store view yet'),
            'menus.row.theme' => __('%1 theme'),
            'menus.row.emptyBar' => __('Empty'),
            'menus.row.unreadBar' => __('The bar could not be read.'),
            'menus.row.proposal.asked' => __('Being drafted…'),
            'menus.row.proposal.ready' => __('The draft by AI Models waits in Suggestions.'),
            'menus.row.proposal.failed' => __('AI Models could not draft it.'),
            'menus.row.proposal.retry' => __('Ask again'),
        ])
            + $this->plurals->forms(
                'menus.row.changes',
                __('%1 change not published'),
                __('%1 changes not published')
            )
            + $this->plurals->forms('menus.row.checks', __('%1 check to look at'), __('%1 checks to look at'))
            + $this->plurals->forms('menus.row.links', __('%1 link fails the check'), __('%1 links fail the check'));
    }

    /**
     * The row's line of facts: what is live, what comes next, who changed the menu last
     *
     * @return array<string,string>
     */
    private function line(): array
    {
        return $this->rendered([
            'menus.line.never' => __('Never published'),
            'menus.line.since' => __('Live since %1'),
            'menus.line.regular' => __('Live: Regular menu, published %1'),
            'menus.line.campaign' => __('Live: %1, since %2'),
            'menus.line.takesOver' => __('Next: %1 takes over on %2 at %3'),
            'menus.line.ends' => __('Next: %1 ends on %2 at %3'),
            'menus.line.resumes' => __('Next: %1 resumes on %2 at %3'),
            'menus.line.back' => __('Next: the regular menu is back on %1 at %2'),
            'menus.line.version' => __('Next: the regular menu changes on %1 at %2'),
            'menus.line.base' => __('Next: the regular menu changes on %2 at %3, while %1 goes on'),
            'menus.line.first' => __('Will be published on %1 at %2'),
            'menus.line.nothing' => __('Nothing scheduled'),
            'menus.line.willTakeOver' => __('Will take over the header in %1 when published'),
            'menus.line.notPlacedYet' => __('Not placed yet'),
            'menus.line.notPlaced' => __('Not placed in any store view'),
            'menus.line.changed' => __('changed %1 by %2'),
        ]);
    }

    /**
     * What a published menu's store views show in its place, each a sentence of its own
     *
     * @return array<string,string>
     */
    private function notes(): array
    {
        return $this->rendered([
            'menus.note.published' => __('Published %1.'),
            'menus.note.campaign' => __('%1 started on %2.'),
            'menus.note.nowhere' => __('It is placed in no store view.'),
            'menus.note.off' => __('Mega Menu is switched off in %1.'),
            'menus.note.waitingCampaign' => __('%1 took over on %2. The page does not show it yet.'),
            'menus.note.waitingRegular' => __('The menu published on %1 is not on the page yet.'),
            'menus.note.changed' => __('Changed %1 by %2.'),
        ])
            + $this->plurals->forms(
                'menus.note.shown',
                __('The header of %2 shows %3 now.'),
                __('The headers of %2 show %3 now.')
            )
            + $this->plurals->forms(
                'menus.note.theme',
                __('The header of %2 shows the theme’s own menu now.'),
                __('The headers of %2 show the theme’s own menu now.')
            )
            + $this->plurals->forms(
                'menus.note.closed',
                __('The store view %2 is disabled.'),
                __('The store views %2 are disabled.')
            );
    }

    /**
     * The side column: each store view's header, the switches coming up, moving a menu between shops
     *
     * @return array<string,string>
     */
    private function sideColumn(): array
    {
        return $this->rendered([
            'menus.headers.title' => __('In the header of each store view'),
            'menus.headers.own' => __('The theme’s own menu'),
            'menus.headers.closed' => __('This store view is disabled'),
            'menus.headers.disabled' => __('The theme’s own menu: Mega Menu is switched off here'),
            'menus.headers.note' => __(
                'One menu per place in a store view. Publishing a second one for the same header takes the first '
                . 'one’s place there.'
            ),
            'menus.upcoming.title' => __('Coming up'),
            'menus.upcoming.takesOver' => __('%1 takes over in %2, at %3.'),
            'menus.upcoming.takesOver.follows' => __('%1 takes over from it, at %2.'),
            'menus.upcoming.ends' => __('%1 ends in %2, at %3.'),
            'menus.upcoming.resumes' => __('%1 resumes in %2, at %3.'),
            'menus.upcoming.back' => __('The regular menu is back in %1, at %2.'),
            'menus.upcoming.back.follows' => __('The regular menu is back, at %1.'),
            'menus.upcoming.version' => __('The regular menu changes in %1, at %2.'),
            'menus.upcoming.base' => __('The regular menu changes in %2, at %3. %1 goes on.'),
            'menus.upcoming.first' => __('%1 is published, at %2.'),
            'menus.upcoming.nothing' => __('Nothing is scheduled.'),
            'menus.upcoming.all' => __('All versions'),
            'menus.transfer.title' => __('Move a menu between shops'),
            'menus.transfer.text' => __(
                'Export writes a menu with its versions into one file. A link is written as the URL key of its '
                . 'category or the identifier of its page, so the file fits a staging copy and the live shop alike.'
            ),
            'menus.transfer.exportAll' => __('Export all'),
        ]);
    }

    /**
     * The drawer "New menu" and the faults of its fields
     *
     * @return array<string,string>
     */
    private function newMenu(): array
    {
        return $this->rendered([
            'menus.create.title' => __('New menu'),
            'menus.create.text' => __('It starts as a draft. Nothing changes on the storefront until you publish it.'),
            'menus.create.firstName' => __('New menu'),
            'menus.create.name' => __('Name'),
            'menus.create.nameHelp' => __(
                'For you. Visitors never see it. The identifier, %1, is what a widget or layout XML refers to.'
            ),
            'menus.create.where' => __('Where'),
            'menus.create.place.header' => __('The header'),
            'menus.create.place.headerText' => __(
                'In place of the theme’s own category menu, on wide screens and in the phone drawer.'
            ),
            'menus.create.place.manual' => __('Where I put it'),
            'menus.create.place.manualText' => __(
                'Nothing is replaced. A widget or a line of layout XML places the menu, for example in the footer.'
            ),
            'menus.create.stores' => __('Store views'),
            'menus.create.store.takesPlace' => __('Shows “%1” now. Publishing this menu takes its place here.'),
            'menus.create.store.shows' => __('Shows “%1”.'),
            'menus.create.store.own' => __('Shows the theme’s own menu.'),
            'menus.create.store.closed' => __('This store view is disabled, so nobody sees its header.'),
            'menus.create.store.closedReassign' => __(
                'This store view is disabled, so nobody sees its header. Once this menu is published, it takes the '
                . 'place of “%1” for when the store view is enabled.'
            ),
            'menus.create.store.disabled' => __('Mega Menu is switched off here, so the theme shows its own menu.'),
            'menus.create.store.reassign' => __(
                'Mega Menu is switched off here. Once this menu is published, it takes the place of “%1” for when '
                . 'Mega Menu is switched on.'
            ),
            'menus.create.start' => __('Start from'),
            'menus.create.recommended' => __('Recommended'),
            'menus.create.seed.catalogue' => __(
                'One group that follows the catalogue, each category with its subcategories. Nothing looks '
                . 'different until you change it.'
            ),
            'menus.create.seed.copy' => __('Its live version, without its campaign versions and its schedule.'),
            'menus.create.seed.draft' => __('Its draft, without its campaign versions and its schedule.'),
            'menus.create.seed.empty' => __('An empty bar.'),
            'menus.create.copy' => __('A copy of %1'),
            'menus.create.copyOf' => __('Menu to copy'),
            'menus.create.ai' => __('A draft by AI Models'),
            'menus.create.aiText' => __(
                'A structure proposed from the catalogue, 30 days of search terms and what was clicked. You get it '
                . 'as a draft with the reasons beside it.'
            ),
            'menus.create.unavailable' => __('An enabled model and permission to request suggestions are required.'),
            'menus.create.note' => __('A menu can be moved to other store views later, in its Placement.'),
            'menus.create.disclosure' => __(
                'AI Models is sent category names, product counts, search terms and click counts. No customer data. '
                . 'The request is counted against Mega Menu’s budget there, and the draft waits in Suggestions until '
                . 'you open it.'
            ),
            'menus.create.saved' => __(
                '“%1” was saved as a catalogue draft. The proposal could not be queued. You can try again for this '
                . 'draft.'
            ),
            'menus.create.cancel' => __('Cancel'),
            'menus.create.submit' => __('Create'),
            'menus.create.submitOpen' => __('Create and open'),
            'menus.create.ask' => __('Ask for a draft'),
            'menus.create.retry' => __('Retry generation'),
            'menus.fault.nameMissing' => __('A menu needs a name.'),
            'menus.fault.nameTooLong' => __('The name is too long. Make it shorter.'),
            'menus.fault.identifierTaken' => __('There is a menu with the identifier %1 already. Pick another name.'),
            'menus.fault.noStoreView' => __('Pick at least one store view, or choose “Where I put it”.'),
        ])
            + $this->plurals->forms(
                'menus.create.categories',
                __(
                    'One group that follows the catalogue: %1 category today, with its subcategories. Nothing looks '
                    . 'different until you change it.'
                ),
                __(
                    'One group that follows the catalogue: %1 categories today, each with its subcategories. Nothing '
                    . 'looks different until you change it.'
                )
            )
            + $this->plurals->forms(
                'menus.create.following',
                __('One group that follows the catalogue: %1 category today, with its subcategories.'),
                __('One group that follows the catalogue: %1 categories today, each with its subcategories.')
            )
            + $this->plurals->forms(
                'menus.create.leftOut',
                __('%1 more category has nothing in stock and is left out until it has.'),
                __('%1 more categories have nothing in stock and are left out until they have.')
            );
    }

    /**
     * A row's menu of actions, renaming in the row, and the question before a delete
     *
     * @return array<string,string>
     */
    private function rowActions(): array
    {
        return $this->rendered([
            'menus.row.edit' => __('Edit'),
            'menus.row.more' => __('More for %1'),
            'menus.row.versions' => __('Versions'),
            'menus.row.duplicate' => __('Duplicate'),
            'menus.row.rename' => __('Rename'),
            'menus.row.export' => __('Export'),
            'menus.row.delete' => __('Delete'),
            'menus.rename.name' => __('Name'),
            'menus.rename.save' => __('Rename'),
            'menus.rename.cancel' => __('Cancel'),
            'menus.delete.live' => __(
                'It is live in %1. Deleting it puts the theme’s own menu back there with the next page, and removes '
                . 'its versions and its schedule. Export it first if you may want it back.'
            ),
            'menus.delete.disabled' => __(
                'Mega Menu is switched off in %1, so the theme keeps its own menu there. Deleting this one removes '
                . 'its versions and its schedule. Export it first if you may want it back.'
            ),
            'menus.delete.never' => __(
                'It was never published, so nothing changes on the storefront. Its versions are removed with it.'
            ),
            'menus.delete.unplaced' => __(
                'No header shows it, so no header changes. A widget that prints it will print nothing. Its versions '
                . 'and its schedule are removed with it.'
            ),
            'menus.delete.confirm' => __('Delete'),
            'menus.delete.keep' => __('Keep it'),
        ]);
    }

    /**
     * What an action did
     *
     * @return array<string,string>
     */
    private function results(): array
    {
        return $this->rendered([
            'menus.result.created' => __('“%1” was created as a draft. The storefront is unchanged.'),
            'menus.result.queued' => __(
                '“%1” is being drafted by AI Models. It will be in Suggestions in about a minute; the storefront is '
                . 'unchanged.'
            ),
            'menus.result.review' => __('Open Suggestions'),
            'menus.result.copied' => __(
                '“%1” was copied with its live version. The copy is a draft and is not placed in any store view.'
            ),
            'menus.result.copiedDraft' => __(
                '“%1” was copied. The copy is a draft and is not placed in any store view.'
            ),
            'menus.result.renamed' => __(
                'Renamed to “%1”. The identifier, %2, stays as it is, so nothing that refers to it breaks.'
            ),
            'menus.result.deleted' => __('“%1” was deleted.'),
            'menus.result.exported' => __('“%1” was exported with its versions as %2.'),
            'menus.result.imported' => __(
                '“%1” arrived with %2 and %3. It is a draft and is not placed in any store view.'
            ),
            'menus.result.importedMany' => __('%1 arrived as drafts. They are not placed in any store view.'),
        ])
            + $this->plurals->forms(
                'menus.result.deletedFrom',
                __('“%2” was deleted. %3 shows the theme’s own menu again.'),
                __('“%2” was deleted. %3 show the theme’s own menu again.')
            )
            + $this->plurals->forms(
                'menus.result.exportedAll',
                __('%1 menu was exported with its versions as %2.'),
                __('%1 menus were exported with their versions as %2.')
            )
            + $this->plurals->forms('menus.result.versions', __('%1 version'), __('%1 versions'))
            + $this->plurals->forms('menus.result.links', __('%1 link'), __('%1 links'));
    }

    /**
     * The drawer "Import a menu": the file, what it holds, and why it cannot be imported
     *
     * @return array<string,string>
     */
    private function importedFile(): array
    {
        return $this->rendered([
            'menus.import.title' => __('Import a menu'),
            'menus.import.text' => __('From a file that Export wrote, in this shop or another.'),
            'menus.import.choose' => __('Choose a file'),
            'menus.import.another' => __('Another file'),
            'menus.import.none' => __('No file chosen yet'),
            'menus.import.reading' => __('Reading the file…'),
            'menus.import.unread' => __('The file could not be read. Nothing was changed. Choose it again.'),
            'menus.import.size' => __('%1 KB'),
            'menus.import.sizeFrom' => __('%1 KB · exported %2 from %3'),
            'menus.import.inFile' => __('In the file'),
            'menus.import.fact.menu' => __('Menu'),
            'menus.import.fact.menuValue' => __('%1 (%2)'),
            'menus.import.fact.versions' => __('Versions'),
            'menus.import.fact.bar' => __('In the bar'),
            'menus.import.fact.links' => __('Links'),
            'menus.import.notExport.title' => __('This is not a menu export.'),
            'menus.import.notExport.text' => __(
                'Nothing was changed. A menu export is a JSON file that starts with "mega_menu_export" and a format '
                . 'number; this file starts with "%1". A menu from another module or another shop system has to be '
                . 'rebuilt here: “Start from the catalogue” gets most of the way.'
            ),
            'menus.import.notExport.unnamed' => __(
                'Nothing was changed. A menu export is a JSON file that starts with "mega_menu_export" and a format '
                . 'number; this file is not one. A menu from another module or another shop system has to be rebuilt '
                . 'here: “Start from the catalogue” gets most of the way.'
            ),
            'menus.import.invalid.title' => __('This export cannot be imported.'),
            'menus.import.invalid.text' => __('Nothing was changed. %1 The place in the file: %2.'),
            'menus.import.tooLarge.title' => __('This file is too large.'),
            'menus.import.tooLarge.text' => __('A menu export is at most %1 KB. Nothing was sent.'),
            'menus.import.note' => __(
                'It arrives as a new menu that is not published and not placed anywhere. Nothing on the storefront '
                . 'changes until you publish it.'
            ),
            'menus.import.cancel' => __('Cancel'),
            'menus.import.run' => __('Import as a draft'),
        ])
            + $this->plurals->forms(
                'menus.import.fact.barValue',
                __('%1 item, %2 of them with a submenu'),
                __('%1 items, %2 of them with a submenu')
            )
            + $this->plurals->forms(
                'menus.import.fact.linksValue',
                __('%2, of which %1 was found in this shop'),
                __('%2, of which %1 were found in this shop')
            )
            + $this->plurals->forms(
                'menus.import.undated',
                __(
                    'The campaign %2 arrives without its dates, because your role may not publish. A colleague who may '
                    . 'publish sets them.'
                ),
                __(
                    'The campaigns %2 arrive without their dates, because your role may not publish. A colleague who '
                    . 'may publish sets them.'
                )
            );
    }

    /**
     * The links of a file to things this shop does not have, their choices, and what the chosen one does
     *
     * @return array<string,string>
     */
    private function importedLinks(): array
    {
        return $this->rendered([
            'menus.import.link.cat' => __('Category “%1”'),
            'menus.import.link.cms' => __('CMS page “%1”'),
            'menus.import.link.other' => __('A link to “%1”'),
            'menus.import.where.cat' => __('Linked from %1. This shop has no category with that URL key.'),
            'menus.import.where.cms' => __('Linked from %1. This shop has no CMS page with that identifier.'),
            'menus.import.where.other' => __('Linked from %1. This shop does not have what it leads to.'),
            'menus.import.choice.leaveOut' => __('Leave the link out'),
            'menus.import.choice.keepAddress' => __('Keep as an address'),
            'menus.import.effect.leaveOut' => __('The link is not imported.'),
            'menus.import.effect.rest' => __('The rest of %1 arrives as it is.'),
            'menus.import.effect.submenu' => __('The submenu under it is left out too.'),
            'menus.import.effect.block' => __('A block that needs it is left out too.'),
            'menus.import.effect.keepAddress' => __(
                'Imported as the address %1. It will fail the link check until that page exists.'
            ),
        ])
            + $this->plurals->forms(
                'menus.import.missing',
                __('%1 link leads to a thing this shop does not have'),
                __('%1 links lead to things this shop does not have')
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
