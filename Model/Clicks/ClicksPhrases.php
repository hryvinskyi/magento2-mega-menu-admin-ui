<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\MeasuredBarPhrases;

class ClicksPhrases implements PagePhrasesInterface
{
    /**
     * @param MeasuredBarPhrases $measuredBar
     */
    public function __construct(private readonly MeasuredBarPhrases $measuredBar)
    {
    }

    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return [
            'clicks.title' => (string)__('Clicks'),
            'clicks.export' => (string)__('Export as CSV'),
            'clicks.loading' => (string)__('Loading clicks…'),
            'clicks.failed' => (string)__('Clicks could not be loaded.'),
            'clicks.retry' => (string)__('Try again'),
        ] + $this->filters() + $this->blanks() + $this->figures() + $this->days() + $this->menu() + $this->links()
            + $this->aside() + $this->measuredBar->getPhrases();
    }

    /**
     * The filters, the line that says what they chose, and the export
     *
     * @return array<string, string>
     */
    private function filters(): array
    {
        return [
            'clicks.days' => (string)__('Days'),
            'clicks.seven' => (string)__('Last 7 days'),
            'clicks.month' => (string)__('Last 30 days'),
            'clicks.quarter' => (string)__('Last 90 days'),
            'clicks.screen' => (string)__('Screen'),
            'clicks.all' => (string)__('All screens'),
            'clicks.wide' => (string)__('Wide screens'),
            'clicks.phones' => (string)__('Phones'),
            'clicks.menu' => (string)__('Menu'),
            'clicks.store' => (string)__('Store view'),
            'clicks.stores' => (string)__('All store views'),
            'clicks.scope' => (string)__('%1, %2 to %3. Everything below is this slice.'),
            'clicks.scope.short.one' => (string)__(
                '%2, %3 to %4. Counting began on %5, so this is %1 day. Everything below is this slice.'
            ),
            'clicks.scope.short.other' => (string)__(
                '%2, %3 to %4. Counting began on %5, so this is %1 days. Everything below is this slice.'
            ),
            'clicks.scope.day' => (string)__(
                '%1, %2. Counting began on %3, so this is one day. Everything below is this slice.'
            ),
            'clicks.scope.today' => (string)__(
                '%1, %2. Counting began today, so this is today so far. Everything below is this slice.'
            ),
            'clicks.scope.paused' => (string)__('Counting is off for %1.'),
            'clicks.success.one' => (string)__(
                '%1 link and %2 days were exported as %3, for the filters set above.'
            ),
            'clicks.success.other' => (string)__(
                '%1 links and %2 days were exported as %3, for the filters set above.'
            ),
            'clicks.successDay.one' => (string)__(
                '%1 link and one day were exported as %2, for the filters set above.'
            ),
            'clicks.successDay.other' => (string)__(
                '%1 links and one day were exported as %2, for the filters set above.'
            ),
            'clicks.downloadFailed' => (string)__('The CSV could not be downloaded. Try again.'),
        ];
    }

    /**
     * The page while it has no figures
     *
     * @return array<string, string>
     */
    private function blanks(): array
    {
        return [
            'clicks.empty' => (string)__('Nothing counted yet'),
            'clicks.empty.note' => (string)__(
                'Counting starts with the first published menu. Publish one, and the first clicks are here at once: '
                . 'today is shown until there is a whole day to report.'
            ),
            'clicks.empty.published' => (string)__(
                'The menu is published, and its clicks are counted. The first ones are here at once: today is shown '
                . 'until there is a whole day to report.'
            ),
            'clicks.menus' => (string)__('To the menus'),
            'clicks.off' => (string)__('Clicks are not being counted'),
            'clicks.off.since' => (string)__(
                '“Count Clicks” is set to No in the settings. The menu works as before; nothing has been counted since '
                . '%1. What was counted until then is kept for the time set there, and is shown here again when '
                . 'counting is switched back on.'
            ),
            'clicks.off.note' => (string)__(
                '“Count Clicks” is set to No in the settings. The menu works as before; nothing is counted. What was '
                . 'counted until then is kept for the time set there, and is shown here again when counting is '
                . 'switched back on.'
            ),
            'clicks.openSettings' => (string)__('Open the settings'),
        ];
    }

    /**
     * The four figures at the top
     *
     * @return array<string, string>
     */
    private function figures(): array
    {
        return [
            'clicks.total.all' => (string)__('Clicks in the menu'),
            'clicks.total.phone' => (string)__('Clicks in the menu, on phones'),
            'clicks.total.wide' => (string)__('Clicks in the menu, on wide screens'),
            'clicks.against' => (string)__('Against %1 in the %2 days before, %3 to %4.'),
            'clicks.noEarlier' => (string)__(
                'Counting began on %1, so there is nothing earlier to compare with.'
            ),
            'clicks.opens' => (string)__('Submenus opened'),
            'clicks.opens.share' => (string)__(
                '%1 of them ended in a click on something inside. The rest were closed or left again.'
            ),
            'clicks.opens.all' => (string)__('All of them ended in a click on something inside.'),
            'clicks.opens.none' => (string)__('No submenu was opened in these days.'),
            'clicks.opens.since' => (string)__('Openings are counted since %1.'),
            'clicks.opens.later' => (string)__('Openings are counted since %1, which is after these days.'),
            'clicks.opens.never' => (string)__('No opening has been counted yet.'),
            'clicks.sharePhones' => (string)__('Share of clicks on phones'),
            'clicks.shareNote' => (string)__(
                '%1 of %2. A phone is a screen narrower than the theme’s breakpoint.'
            ),
            'clicks.meter' => (string)__('%1 on phones, the rest on wide screens'),
            'clicks.least' => (string)__('Least used in the bar'),
            'clicks.leastNote.one' => (string)__('%1 click, %2 of all.'),
            'clicks.leastNote.other' => (string)__('%1 clicks, %2 of all.'),
            'clicks.outearned' => (string)__('It takes a place in the bar that %1 earns %2 times over.'),
            'clicks.noItems' => (string)__('The bar of this menu is not known here.'),
            'clicks.noHits' => (string)__('No clicks for these filters.'),
        ];
    }

    /**
     * The chart of the days, its table and the strip of what was live
     *
     * @return array<string, string>
     */
    private function days(): array
    {
        return [
            'clicks.trend' => (string)__('Clicks per day'),
            'clicks.trend.all' => (string)__('%1 to %2.'),
            'clicks.trend.phone' => (string)__('%1 to %2, on phones.'),
            'clicks.trend.wide' => (string)__('%1 to %2, on wide screens.'),
            'clicks.trend.day.all' => (string)__('%1.'),
            'clicks.trend.day.phone' => (string)__('%1, on phones.'),
            'clicks.trend.day.wide' => (string)__('%1, on wide screens.'),
            'clicks.period' => (string)__('%1 to %2'),
            'clicks.mode' => (string)__('Show as'),
            'clicks.chart' => (string)__('Chart'),
            'clicks.table' => (string)__('Table'),
            'clicks.plot' => (string)__(
                'Clicks per day from %1 to %2: %3 in all. Use the arrow keys to read a day, or switch to the table.'
            ),
            'clicks.plot.day' => (string)__('Clicks on %1: %2 in all.'),
            'clicks.legend' => (string)__('%1 to %2 · %3'),
            'clicks.legend.day' => (string)__('%1 · %2'),
            'clicks.previous' => (string)__('The %1 days before · %2'),
            'clicks.noPrior' => (string)__('Nothing earlier to compare with'),
            'clicks.hits.one' => (string)__('%1 click'),
            'clicks.hits.other' => (string)__('%1 clicks'),
            'clicks.on' => (string)__('%1 on %2'),
            'clicks.on.none' => (string)__('%1 no earlier day'),
            'clicks.date' => (string)__('Day'),
            'clicks.before' => (string)__('Before'),
            'clicks.version' => (string)__('Live that day'),
            'clicks.regular' => (string)__('Regular menu'),
            'clicks.live' => (string)__('Live'),
            'clicks.live.now' => (string)__('Live: %1'),
            'clicks.live.version' => (string)__('%1, version %2'),
            'clicks.live.run' => (string)__('%1: %2 to %3'),
            'clicks.live.day' => (string)__('%1: %2'),
            'clicks.live.aria' => (string)__('What was live: %1.'),
            'clicks.live.numbered' => (string)__('%1 %2'),
            'clicks.live.from' => (string)__('%1 from %2 to %3'),
            'clicks.live.on' => (string)__('%1 on %2'),
            'clicks.live.forgotten' => (string)__('a version that is no longer kept'),
            'clicks.live.regular' => (string)__('The regular menu was live'),
            'clicks.live.campaign' => (string)__('A campaign version was live (%1)'),
        ];
    }

    /**
     * The items of the bar and the menu itself
     *
     * @return array<string, string>
     */
    private function menu(): array
    {
        return [
            'clicks.rank' => (string)__('By item of the bar'),
            'clicks.rankNote' => (string)__('Clicks on the item and on everything under it.'),
            'clicks.rankFoot' => (string)__(
                'One colour, because the items of a bar have no order of their own: the length is the number.'
            ),
            'clicks.winner' => (string)__('%1 takes %2 of all clicks.'),
            'clicks.pick.one' => (string)__('%2: %1 click. Show it on the menu below.'),
            'clicks.pick.other' => (string)__('%2: %1 clicks. Show it on the menu below.'),
            'clicks.map' => (string)__('On the menu itself'),
            'clicks.mapNote.all' => (string)__(
                'The numbers are clicks on that link. The shaded length compares the links of the open submenu with '
                . 'each other.'
            ),
            'clicks.mapNote.phone' => (string)__(
                'The numbers are clicks on that link, on phones. The shaded length compares the links of the open '
                . 'submenu with each other.'
            ),
            'clicks.mapNote.wide' => (string)__(
                'The numbers are clicks on that link, on wide screens. The shaded length compares the links of the '
                . 'open submenu with each other.'
            ),
            'clicks.item' => (string)__('Item to open'),
            'clicks.mapHelp' => (string)__(
                'Pick another item at the top right, or click a row in “By item of the bar”.'
            ),
            'clicks.drawer' => (string)__(
                'Phones show the same links in a drawer; they are drawn here on the wide layout so that each keeps '
                . 'its place.'
            ),
            'clicks.lead.one' => (string)__('“%2” leads in %3 with %1 click.'),
            'clicks.lead.other' => (string)__('“%2” leads in %3 with %1 clicks.'),
            'clicks.noMap' => (string)__(
                'No store view of this selection shows this menu as it was last written, so it is not drawn here. '
                . 'The clicks counted are still in the figures.'
            ),
            'clicks.frame' => (string)__('The menu with the clicks on each link'),
            'clicks.frame.busy' => (string)__('Loading the menu…'),
            'clicks.frame.failed' => (string)__('The menu could not be drawn.'),
            'clicks.frame.retry' => (string)__('Load it again'),
            'clicks.frame.none' => (string)__('The preview is unavailable.'),
        ];
    }

    /**
     * The table of the links and what the export calls its columns
     *
     * @return array<string, string>
     */
    private function links(): array
    {
        return [
            'clicks.every' => (string)__('Every link'),
            'clicks.links' => (string)__('Clicks per link'),
            'clicks.linksNote.one' => (string)__('%1 link in the live version. Click a heading to sort.'),
            'clicks.linksNote.other' => (string)__('%1 links in the live version. Click a heading to sort.'),
            'clicks.linksWritten.one' => (string)__(
                '%1 link of the menu as it was last written. Click a heading to sort.'
            ),
            'clicks.linksWritten.other' => (string)__(
                '%1 links of the menu as it was last written. Click a heading to sort.'
            ),
            'clicks.sort.title' => (string)__('Link'),
            'clicks.sort.clicks' => (string)__('Clicks'),
            'clicks.sort.phones' => (string)__('On phones'),
            'clicks.where' => (string)__('Where'),
            'clicks.share' => (string)__('Share'),
            'clicks.place.bar' => (string)__('Bar'),
            'clicks.place.tab' => (string)__('tab'),
            'clicks.place.banner' => (string)__('banner'),
            'clicks.place.links' => (string)__('links'),
            'clicks.place.products' => (string)__('products'),
            'clicks.showing.one' => (string)__('%2 of %1 link.'),
            'clicks.showing.other' => (string)__('%2 of %1 links.'),
            'clicks.showingAll.one' => (string)__('All %1 link.'),
            'clicks.showingAll.other' => (string)__('All %1 links.'),
            'clicks.more' => (string)__('Show all %1'),
            'clicks.fewer' => (string)__('Show the first ten'),
            'clicks.gone.one' => (string)__('The totals include %1 click on links that are no longer in the menu.'),
            'clicks.gone.other' => (string)__('The totals include %1 clicks on links that are no longer in the menu.'),
            'clicks.file.gone' => (string)__('Links that are no longer in the menu'),
        ];
    }

    /**
     * What is said beside the table
     *
     * @return array<string, string>
     */
    private function aside(): array
    {
        return [
            'clicks.facts' => (string)__('What is counted'),
            'clicks.privacy' => (string)__('A click, a day, a kind of screen'),
            'clicks.privacyNote' => (string)__(
                'For each link the module keeps how often it was clicked on a day, on a wide screen or on a phone. '
                . 'Nothing about who clicked: no cookie, no visitor, no address.'
            ),
            'clicks.complete' => (string)__('Added up as they happen'),
            'clicks.completeNote' => (string)__(
                'The browser sends one short message per click; the shop adds it to the day’s totals at once. The '
                . 'periods above end with yesterday, the last whole day.'
            ),
            'clicks.completeToday' => (string)__(
                'The browser sends one short message per click; the shop adds it to the day’s totals at once. The '
                . 'period above is today so far, because no counted day is over yet.'
            ),
            'clicks.consent' => (string)__('Only with consent, if you say so'),
            'clicks.consentNote' => (string)__(
                'With “Count Only With Consent for Statistics” set to Yes, a click is sent only when the visitor has '
                . 'agreed. Numbers are then lower than what really happened.'
            ),
            'clicks.settings' => (string)__('Counting in Settings'),
            'clicks.hints' => (string)__('Worth a look'),
            'clicks.ideas' => (string)__('Suggestions'),
        ] + $this->quiet();
    }

    /**
     * The least used item of the bar, and what moving it would change
     *
     * @return array<string, string>
     */
    private function quiet(): array
    {
        return [
            'clicks.quiet' => (string)__('%1 is hardly used'),
            'clicks.quiet.least' => (string)__('%1 is the least used'),
            'clicks.quiet.days.one' => (string)__('%1 click in %2 days.'),
            'clicks.quiet.days.other' => (string)__('%1 clicks in %2 days.'),
            'clicks.quiet.day.one' => (string)__('%1 click on %2.'),
            'clicks.quiet.day.other' => (string)__('%1 clicks on %2.'),
            'clicks.quiet.into' => (string)__('It could move into %1.'),
            'clicks.quiet.frees' => (string)__(
                'It could move into %1 and free a place in the bar, which %2 is short of.'
            ),
            'clicks.quiet.short' => (string)__(
                'Moving it out of the bar would free a place, which %1 is short of.'
            ),
        ];
    }
}
