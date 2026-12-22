<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\MeasuredBarPhrases;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorPhrases;

/**
 * The overview's sentences, with the names the editor and the versions give the parts of a menu.
 */
class OverviewPhrases implements PagePhrasesInterface
{
    private const PARTS = 'change.';

    /**
     * @param EditorPhrases $editor
     * @param MeasuredBarPhrases $measuredBar
     */
    public function __construct(
        private readonly EditorPhrases $editor,
        private readonly MeasuredBarPhrases $measuredBar
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        $parts = array_filter(
            $this->editor->versionPhrases(),
            static fn (string $key): bool => str_starts_with($key, self::PARTS),
            ARRAY_FILTER_USE_KEY
        );

        return $this->page() + $this->now() + $this->desk() + $this->usage() + $this->status() + $this->side()
            + $this->firstVisit() + $this->brief() + $this->measuredBar->getPhrases() + $parts;
    }

    /**
     * The page and its header
     *
     * @return array<string, string>
     */
    private function page(): array
    {
        return [
            'overview.title' => (string)__('Overview'),
            'overview.shop' => (string)__('The menu in the shop'),
            'overview.edit' => (string)__('Open the editor'),
            'overview.store' => (string)__('Store view'),
            'overview.loading' => (string)__('Loading'),
            'overview.noStore' => (string)__('This menu or store view is unavailable.'),
        ];
    }

    /**
     * What visitors get now, and the numbers a sentence spells
     *
     * @return array<string, string>
     */
    private function now(): array
    {
        return [
            'overview.now' => (string)__('What visitors get now'),
            'overview.preview' => (string)__('Interactive menu preview'),
            'overview.previewBusy' => (string)__('Loading the menu…'),
            'overview.unavailable' => (string)__('The preview is unavailable.'),
            'overview.retry' => (string)__('Reload the overview'),
            'overview.noHeader' => (string)__(
                'This store view shows its theme’s own menu, drawn here from the catalogue.'
            ),
            'overview.now.regular' => (string)__('Regular menu, version %1, since %2.'),
            'overview.now.version' => (string)__('Regular menu, version %1.'),
            'overview.now.campaign' => (string)__('%1, until %2 at %3.'),
            'overview.now.open' => (string)__('%1 is live.'),
            'overview.now.other' => (string)__('%1, live since %2.'),
            'overview.now.hover' => (string)__('Hover it: this is the menu itself.'),
            'overview.foot.items.one' => (string)__('%1 item in the bar'),
            'overview.foot.items.other' => (string)__('%1 items in the bar'),
            'overview.foot.links.one' => (string)__('%1 link in all'),
            'overview.foot.links.other' => (string)__('%1 links in all'),
            'overview.foot.count' => (string)__('%1, %2.'),
            'overview.follow.names' => (string)__('Category names follow the catalogue.'),
            'overview.follow.under' => (string)__('The subcategories of %1 follow the catalogue.'),
            'overview.follow.products' => (string)__('The products follow the catalogue.'),
            'overview.follow.namesUnder' => (string)__(
                'Category names and the subcategories of %1 follow the catalogue.'
            ),
            'overview.follow.namesProducts' => (string)__('Category names and the products follow the catalogue.'),
            'overview.follow.underProducts' => (string)__(
                'The subcategories of %1, and the products follow the catalogue.'
            ),
            'overview.follow.namesUnderProducts' => (string)__(
                'Category names, the subcategories of %1, and the products follow the catalogue.'
            ),
            'overview.follow.some.one' => (string)__('One of the %2 items follows the catalogue.'),
            'overview.follow.some.other' => (string)__('%3 of the %2 items follow the catalogue.'),
            'overview.follow.all.one' => (string)__('The one item follows the catalogue.'),
            'overview.follow.all.other' => (string)__('All %2 items follow the catalogue.'),
            'overview.theme' => (string)__('%1 theme'),
            'overview.noTheme' => (string)__('Theme not recognized'),
            'overview.word.2' => (string)__('two'),
            'overview.word.3' => (string)__('three'),
            'overview.word.4' => (string)__('four'),
            'overview.word.5' => (string)__('five'),
            'overview.word.6' => (string)__('six'),
            'overview.word.7' => (string)__('seven'),
            'overview.word.8' => (string)__('eight'),
            'overview.word.9' => (string)__('nine'),
            'overview.and' => (string)__('%1 and %2'),
            'overview.more.one' => (string)__('%1 more'),
            'overview.more.other' => (string)__('%1 more'),
        ];
    }

    /**
     * The desk: everything that waits for the shop
     *
     * @return array<string, string>
     */
    private function desk(): array
    {
        return [
            'overview.needs' => (string)__('Needs a look'),
            'overview.desk' => (string)__('On your desk'),
            'overview.details' => (string)__('From the checks, the schedule, the draft and the suggestions.'),
            'overview.waiting' => (string)__('Nothing is waiting.'),
            'overview.calm' => (string)__(
                'Every check passes for the live menu and for what is scheduled, the draft is the same as what is live, and there are no suggestions to answer.'
            ),
            'overview.see.one' => (string)__('See it'),
            'overview.see.other' => (string)__('See them'),
            'overview.open' => (string)__('Open it'),
            'overview.review' => (string)__('Review'),
            'overview.suggestions.one' => (string)__('Answer it'),
            'overview.suggestions.other' => (string)__('Answer them'),
            'overview.ideasOpen' => (string)__('Suggestions'),
            'overview.late.title' => (string)__('%1: the header is not the one the schedule asks for'),
            'overview.late.detail' => (string)__(
                'The menu for these visitors is written again when the schedule switches. If this stays longer than a few minutes, check that the shop’s scheduled tasks run.'
            ),
            'overview.off.today' => (string)__('“%1” was switched off today at %2'),
            'overview.off.yesterday' => (string)__('“%1” was switched off yesterday at %2'),
            'overview.off.on' => (string)__('“%1” was switched off on %2 at %3'),
            'overview.off.unknown' => (string)__('“%1” is switched off'),
            'overview.off.absent' => (string)__('“%1” is not in %2'),
            'overview.off.gone.cms' => (string)__('A page the menu links to is no longer in the shop'),
            'overview.off.gone.cat' => (string)__('A category the menu links to is no longer in the shop'),
            'overview.off.left.one' => (string)__('One link to it is left out of the menu until it is back: %2.'),
            'overview.off.left.other' => (string)__('%3 links to it are left out of the menu until it is back: %2.'),
            'overview.off.there.one' => (string)__('One link to it is left out of the menu there: %2.'),
            'overview.off.there.other' => (string)__('%3 links to it are left out of the menu there: %2.'),
            'overview.off.removed.one' => (string)__('One link to it is left out of the menu: %2.'),
            'overview.off.removed.other' => (string)__('%3 links to it are left out of the menu: %2.'),
            'overview.off.kept.one' => (string)__('One link to it stays in the menu: %2.'),
            'overview.off.kept.other' => (string)__('%3 links to it stay in the menu: %2.'),
            'overview.off.under' => (string)__('in %1, under “%2”'),
            'overview.off.in' => (string)__('in %1'),
            'overview.off.bar' => (string)__('in the bar'),
            'overview.off.and' => (string)__('%1, and %2'),
            'overview.off.places.one' => (string)__('in %1 more place'),
            'overview.off.places.other' => (string)__('in %1 more places'),
            'overview.off.safe' => (string)__('No visitor lands on “not found”.'),
            'overview.off.lost' => (string)__('A visitor who follows it lands on “not found”.'),
            'overview.off.advice.cms.one' => (string)__('If the page is gone for good, take the link out.'),
            'overview.off.advice.cms.other' => (string)__('If the page is gone for good, take the links out.'),
            'overview.off.advice.cat.one' => (string)__('If the category is gone for good, take the link out.'),
            'overview.off.advice.cat.other' => (string)__('If the category is gone for good, take the links out.'),
            'overview.wrap.due' => (string)__('%1, due on %2, wraps the bar on a %3 px screen'),
            'overview.wrap.live' => (string)__('%1 wraps the bar on a %2 px screen'),
            'overview.wrap.now' => (string)__('It is live now.'),
            'overview.wrap.wider' => (string)__('“%1” is wider than “%2”: %3 of the %4 there are.'),
            'overview.wrap.added' => (string)__('“%1” is one item more: %2 of the %3 there are.'),
            'overview.wrap.all' => (string)__('%1 of the %2 there are.'),
            'overview.wrap.needs' => (string)__('%1 needs about %2 px'),
            'overview.wrap.also' => (string)__('%1 %2'),
            'overview.wrap.days.one' => (string)__('There is one day to shorten something.'),
            'overview.wrap.days.other' => (string)__('There are %1 days to shorten something.'),
            'overview.wrap.today' => (string)__('It starts today.'),
            'overview.wrap.laptops' => (string)__('On small laptops the bar takes two lines.'),
            'overview.wrap.tablets' => (string)__('On tablets the bar takes two lines.'),
            'overview.wrap.view' => (string)__('%1: the bar wraps on a %2 px screen'),
            'overview.wrap.views.one' => (string)__('In one store view the bar wraps on a %2 px screen'),
            'overview.wrap.views.other' => (string)__('In %1 store views the bar wraps on a %2 px screen'),
            'overview.wrap.need' => (string)__('It needs about %1 px and has %2.'),
            'overview.wrap.move' => (string)__('A suggestion would fix it: move “%1” under %2.'),
            'overview.wrap.title' => (string)__('A suggestion would fix it: shorten “%1” to “%2”.'),
            'overview.changes.one' => (string)__('The draft has one change that is not published'),
            'overview.changes.other' => (string)__('The draft has %1 changes that are not published'),
            'overview.draft.saved' => (string)__('Saved on %1: %2.'),
            'overview.draft.under.one' => (string)__('Published now, it shows at once, under %2’s own changes.'),
            'overview.draft.under.other' => (string)__('Published now, they show at once, under %2’s own changes.'),
            'overview.draft.underBoth.one' => (string)__(
                'Published now, it shows at once, under %2’s own changes, and in %3 after it.'
            ),
            'overview.draft.underBoth.other' => (string)__(
                'Published now, they show at once, under %2’s own changes, and in %3 after it.'
            ),
            'overview.draft.first' => (string)__('The menu has not been published yet'),
            'overview.draft.firstNote' => (string)__(
                'Its draft was saved on %1. Until it is published, visitors get the theme’s own menu.'
            ),
            'overview.suggest.one' => (string)__('One suggestion is waiting'),
            'overview.suggest.other' => (string)__('%1 suggestions are waiting'),
            'overview.ideas.own.one' => (string)__('one comes from the shop’s own numbers'),
            'overview.ideas.own.other' => (string)__('%2 come from the shop’s own numbers'),
            'overview.ideas.ai.one' => (string)__('one is drafted by AI Models: %3'),
            'overview.ideas.ai.other' => (string)__('%2 are drafted by AI Models: %3'),
            'overview.ideas.both' => (string)__('%1, %2.'),
            'overview.ideas.alone' => (string)__('%1.'),
            'overview.idea.title.one' => (string)__('a shorter %2 title'),
            'overview.idea.title.other' => (string)__('%3 shorter %2 titles'),
            'overview.idea.translation.one' => (string)__('one %2 translation'),
            'overview.idea.translation.other' => (string)__('%3 %2 translations'),
            'overview.idea.regroup.one' => (string)__('a regrouped %2 panel'),
            'overview.idea.regroup.other' => (string)__('%3 regrouped panels'),
            'overview.idea.structure.one' => (string)__('an idea for the menu’s order'),
            'overview.idea.structure.other' => (string)__('%2 ideas for the menu’s order'),
        ];
    }

    /**
     * The three figures of the last thirty days
     *
     * @return array<string, string>
     */
    private function usage(): array
    {
        return [
            'overview.clicks' => (string)__('Clicks in the menu, last 30 days'),
            'overview.most' => (string)__('Most used'),
            'overview.phones' => (string)__('On phones'),
            'overview.compare' => (string)__('Against the 30 days before.'),
            'overview.noComparison' => (string)__('There is no earlier period to compare with yet.'),
            'overview.hits.one' => (string)__('%1 click on it and under it, %2 of all.'),
            'overview.hits.other' => (string)__('%1 clicks on it and under it, %2 of all.'),
            'overview.phoneHits.one' => (string)__('%2 of %1 click.'),
            'overview.phoneHits.other' => (string)__('%2 of %1 clicks.'),
            'overview.meter' => (string)__('%1 of clicks on phones'),
            'overview.noClicks' => (string)__('No clicks in the last 30 days.'),
            'overview.noMost' => (string)__('The most used item shows here once visitors click.'),
            'overview.noPhones' => (string)__('The share of phones shows here once visitors click.'),
            'overview.off' => (string)__('Click counting is off.'),
        ];
    }

    /**
     * What is live and what follows it
     *
     * @return array<string, string>
     */
    private function status(): array
    {
        return [
            'overview.status.regular' => (string)__('The regular menu is live'),
            'overview.status.campaign' => (string)__('%1 is live'),
            'overview.status.version' => (string)__('%1, version %2, since %3'),
            'overview.status.since' => (string)__('%1, since %2 at %3'),
            'overview.status.nowhere' => (string)__('In no store view’s header'),
            'overview.status.unpublished' => (string)__('Not published yet'),
            'overview.status.draft' => (string)__('%1 is a draft so far'),
            'overview.next' => (string)__('Next'),
            'overview.then' => (string)__('Then'),
            'overview.after' => (string)__('After that'),
            'overview.nothing' => (string)__('Nothing is scheduled.'),
            'overview.step.in.one' => (string)__('%2 takes over on %3 at %4, in %1 day.'),
            'overview.step.in.other' => (string)__('%2 takes over on %3 at %4, in %1 days.'),
            'overview.step.today' => (string)__('%1 takes over today at %2.'),
            'overview.step.takes' => (string)__('%1 takes over on %2 at %3.'),
            'overview.step.back' => (string)__('The regular menu is back on %1 at %2.'),
            'overview.step.version.one' => (string)__(
                'A new version of the regular menu takes over on %2 at %3, in %1 day.'
            ),
            'overview.step.version.other' => (string)__(
                'A new version of the regular menu takes over on %2 at %3, in %1 days.'
            ),
            'overview.step.versionToday' => (string)__('A new version of the regular menu takes over today at %1.'),
            'overview.step.from' => (string)__('%1 from %2'),
            'overview.step.until' => (string)__('the regular menu is back on %1'),
            'overview.step.newer' => (string)__('a new version of the regular menu from %1'),
            'overview.step.chain' => (string)__('%1; %2'),
            'overview.step.sentence' => (string)__('%1.'),
            'overview.versions' => (string)__('All versions'),
        ];
    }

    /**
     * The side column
     *
     * @return array<string, string>
     */
    private function side(): array
    {
        return [
            'overview.stores' => (string)__('Store views'),
            'overview.themeMenu' => (string)__('Theme menu'),
            'overview.replaced' => (string)__('%1 theme · its own menu is replaced'),
            'overview.own' => (string)__('%1 theme · its own menu is shown'),
            'overview.replacedUnnamed' => (string)__('Its own menu is replaced'),
            'overview.ownUnnamed' => (string)__('Its own menu is shown'),
            'overview.setup' => (string)__('As it is set up'),
            'overview.settings' => (string)__('Settings'),
        ];
    }

    /**
     * The first visit
     *
     * @return array<string, string>
     */
    private function firstVisit(): array
    {
        return [
            'overview.new' => (string)__('Not set up yet'),
            'overview.first' => (string)__('Start with the menu your shop already has'),
            'overview.intro.one' => (string)__(
                'Your theme shows one category in its header, with its subcategories. The module can write exactly that menu. Nothing looks different on the day you publish it, and from there you change one item at a time: a panel for %2, a banner, a link of your own.'
            ),
            'overview.intro.other' => (string)__(
                'Your theme shows %1 categories in its header, each with its subcategories. The module can write exactly that menu. Nothing looks different on the day you publish it, and from there you change one item at a time: a panel for %2, a banner, a link of your own.'
            ),
            'overview.introFlat.one' => (string)__(
                'Your theme shows one category in its header. The module can write exactly that menu. Nothing looks different on the day you publish it, and from there you change one item at a time: a panel for %2, a banner, a link of your own.'
            ),
            'overview.introFlat.other' => (string)__(
                'Your theme shows %1 categories in its header. The module can write exactly that menu. Nothing looks different on the day you publish it, and from there you change one item at a time: a panel for %2, a banner, a link of your own.'
            ),
            'overview.introStock' => (string)__(
                'Your theme shows these categories in its header. The module can write that menu, and from there you change one item at a time: a panel, a banner, a link of your own.'
            ),
            'overview.introLeftOut.one' => (string)__(
                'One category has nothing in stock, so the menu leaves it out until it has.'
            ),
            'overview.introLeftOut.other' => (string)__(
                '%1 categories have nothing in stock, so the menu leaves them out until they have.'
            ),
            'overview.introNone' => (string)__(
                'Your theme shows no categories in its header yet. The module can write a menu that follows the catalogue: every category you add appears in it, and from there you change one item at a time: a panel, a banner, a link of your own.'
            ),
            'overview.start' => (string)__('Start from the catalogue'),
            'overview.other' => (string)__('Other ways to start'),
            'overview.sync' => (string)__('It keeps itself up to date.'),
            'overview.syncNote' => (string)__(
                'A category added to the catalogue appears in the menu. One that is switched off disappears.'
            ),
            'overview.history' => (string)__('Nothing is lost.'),
            'overview.historyNote' => (string)__(
                'Every published version is kept, and the theme’s own menu is back the moment you switch the module off.'
            ),
            'overview.historyLimit.one' => (string)__(
                'The last published version is kept, and the theme’s own menu is back the moment you switch the module off.'
            ),
            'overview.historyLimit.other' => (string)__(
                'The last %1 published versions are kept, and the theme’s own menu is back the moment you switch the module off.'
            ),
            'overview.bolt' => (string)__('It is written on the server.'),
            'overview.boltNote' => (string)__(
                'The links are in the page as plain HTML, cached with it. Scripts only open and close.'
            ),
            'overview.catalogue' => (string)__('The header of %1 today, drawn by the theme'),
            'overview.group.one' => (string)__(
                'The module would write the same item, from one group that follows the catalogue.'
            ),
            'overview.group.other' => (string)__(
                'The module would write the same %2 items, from one group that follows the catalogue.'
            ),
            'overview.groupNone' => (string)__('The module would write one group that follows the catalogue.'),
            'overview.empty' => (string)__('No categories are visible in this store view.'),
            'overview.drawn.search' => (string)__('Search'),
            'overview.drawn.signIn' => (string)__('Sign in'),
            'overview.drawn.bag' => (string)__('Bag (2)'),
            'overview.drawn.more' => (string)__('Shop the collection'),
        ];
    }

    /**
     * A change of the draft in a few words, for a sentence that lists several
     *
     * @return array<string, string>
     */
    private function brief(): array
    {
        return [
            'change.brief.quoted' => (string)__('“%1”'),
            'change.brief.for' => (string)__('%1 for %2 customers'),
            'change.brief.forGuests' => (string)__('%1 for visitors who are not signed in'),
            'change.brief.hidden' => (string)__('%1 hidden from %2 customers'),
            'change.brief.hiddenGuests' => (string)__('%1 hidden from visitors who are not signed in'),
            'change.brief.them' => (string)__('%1 hidden from them'),
            'change.brief.everyone' => (string)__('%1 for everyone'),
            'change.brief.rule' => (string)__('%1 with another display rule'),
            'change.brief.under' => (string)__('%1 under %2'),
            'change.brief.bar' => (string)__('%1 in the bar'),
            'change.brief.front' => (string)__('%1 first in the bar'),
            'change.brief.moved' => (string)__('%1 at place %2 in the bar'),
            'change.brief.removed' => (string)__('%1 taken out'),
            'change.brief.renamed' => (string)__('%1 is now %2'),
            'change.brief.changed' => (string)__('%1 changed'),
            'change.brief.design' => (string)__('the menu’s design'),
            'change.brief.placement' => (string)__('where the menu shows'),
        ];
    }
}
