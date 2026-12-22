<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorPhrases;

/**
 * The schedule, version history and previews share the editor's comparison and publication wording.
 */
class VersionsPhrases implements PagePhrasesInterface
{
    /**
     * @param EditorPhrases $editor
     * @param PluralPhrasesInterface $plurals
     */
    public function __construct(
        private readonly EditorPhrases $editor,
        private readonly PluralPhrasesInterface $plurals
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return $this->editor->versionPhrases() + $this->counted() + [
            'versions.title' => (string) __('Versions'),
            'versions.menu' => (string) __('Menu'),
            'versions.openEditor' => (string) __('Open the editor'),
            'versions.loading' => (string) __('Loading'),
            'versions.live' => (string) __('Live: %1'),
            'versions.regular' => (string) __('Regular menu'),
            'versions.theRegular' => (string) __('the regular menu'),
            'versions.noVersion' => (string) __('Not published yet'),
            'versions.nothing' => (string) __('Nothing is scheduled.'),
            'versions.next' => (string) __('Next: %1 takes over on %2 at %3.'),
            'versions.until' => (string) __('Until %1 at %2. Then %3 shows.'),
            'versions.number' => (string) __('%1, version %2'),
            'versions.quoted' => (string) __('“%1”'),
            'versions.timeline' => (string) __('What is live when'),
            'versions.range' => (string) __(
                '%1 to %2. The top lane is what visitors get; the lanes under it are the regular menu and each campaign as it was scheduled.'
            ),
            'versions.chart' => (string) __(
                'Timeline of the versions of %1. The list of versions below gives the same dates in words.'
            ),
            'versions.current' => (string) __('Live'),
            'versions.today' => (string) __('Today, %1'),
            'versions.campaignVersion' => (string) __('Campaign version'),
            'versions.over' => (string) __('Over'),
            'versions.overlap' => (string) __('Where two campaigns overlap, the one that started later is the one that shows.'),
            'versions.noCampaign' => (string) __('No campaign versions: the regular menu is live throughout.'),
            'versions.noCampaignNow' => (string) __('No campaign in these weeks: the regular menu is live throughout.'),
            'versions.campaignWaits' => (string) __('It shows nowhere before the regular menu is published.'),
            'versions.campaignsWait' => (string) __(
                'The regular menu is not published yet. Campaigns are laid over it, so none of them shows before it.'
            ),
            'versions.noCampaignYet' => (string) __('No campaign versions, and the regular menu is not published yet.'),
            'versions.barVersion' => (string) __('%1 %2'),
            'versions.short' => (string) __('v%1'),
            'versions.onwards' => (string) __('%1 onwards'),
            'versions.datesRange' => (string) __('%1 to %2'),
            'versions.openEnd' => (string) __('Until a campaign takes over'),
            'versions.was' => (string) __('over'),
            'versions.is' => (string) __('live now'),
            'versions.soon' => (string) __('coming'),
            'versions.lessDay' => (string) __('Less than a day'),
            'versions.overlay' => (string) __('A campaign version is the regular menu with its own changes on top.'),
            'versions.kept' => (string) __('Published versions are kept: the last %1.'),
            'versions.allKept' => (string) __('All published versions are kept.'),
            'versions.show' => (string) __('Show'),
            'versions.allFilter' => (string) __('All'),
            'versions.draftFilter' => (string) __('Drafts'),
            'versions.nowFilter' => (string) __('Live and coming'),
            'versions.pastFilter' => (string) __('Past'),
            'versions.empty' => (string) __('Nothing here.'),
            'versions.draft' => (string) __('Draft'),
            'versions.undated' => (string) __('Not scheduled'),
            'versions.scheduled' => (string) __('Scheduled'),
            'versions.endedBadge' => (string) __('Ended'),
            'versions.replaced' => (string) __('Replaced'),
            'versions.back' => (string) __('Back on %1'),
            'versions.waiting' => (string) __('Waiting'),
            'versions.campaign' => (string) __('Campaign'),
            'versions.saved' => (string) __('Saved %1 at %2 by %3. Not on the storefront.'),
            'versions.noDates' => (string) __('No dates yet.'),
            'versions.since' => (string) __('Since %1 at %2, published by %3.'),
            'versions.instead' => (string) __('%1 shows in its place until %2.'),
            'versions.pastRegular' => (string) __('%1 to %2 · published by %3'),
            'versions.pastRegularDay' => (string) __('%1 · published by %2'),
            'versions.pending' => (string) __('%1 at %2 · scheduled by %3'),
            'versions.window' => (string) __('%1, %2 to %3, %4'),
            'versions.starts' => (string) __('starts in %1'),
            'versions.more' => (string) __('%1 more'),
            'versions.startsToday' => (string) __('starts today'),
            'versions.endsToday' => (string) __('ends today'),
            'versions.edit' => (string) __('Edit the draft'),
            'versions.editOnly' => (string) __('Edit'),
            'versions.open' => (string) __('Open'),
            'versions.compare' => (string) __('Compare'),
            'versions.dates' => (string) __('Change dates'),
            'versions.unschedule' => (string) __('Unschedule'),
            'versions.endNow' => (string) __('End now'),
            'versions.delete' => (string) __('Delete'),
            'versions.runAgain' => (string) __('Run again'),
            'versions.restoreDraft' => (string) __('Restore as the draft'),
            'versions.deleteConfirm' => (string) __('Delete it'),
            'versions.deleteText' => (string) __(
                '“%1” and its changes are deleted for good. The regular menu stays as it is.'
            ),
            'versions.deleted' => (string) __('“%1” is deleted.'),
            'versions.endConfirm' => (string) __('End it now'),
            'versions.restoreConfirm' => (string) __('Restore'),
            'versions.unscheduleWaiting' => (string) __('It keeps its changes and loses its dates.'),
            'versions.unscheduleText' => (string) __('It keeps its changes and loses its dates. On %1 the storefront shows %2 instead.'),
            'versions.endText' => (string) __(
                'The storefront goes to %1 with the next page. The version is kept and can be run again.'
            ),
            'versions.unscheduled' => (string) __('“%1” is no longer scheduled. It is kept as a campaign version without dates.'),
            'versions.ended' => (string) __('“%1” has ended. The storefront shows %2 again.'),
            'versions.restoredFrom' => (string) __('Restored from version %1'),
            'versions.checking' => (string) __('Checking the draft…'),
            'versions.checksFailed' => (string) __('The checks of the draft could not be run here. The editor runs them too.'),
            'versions.notAllowed' => (string) __('Your role may not publish or schedule. Nothing was changed.'),
            'versions.restored' => (string) __('Version %1 is the draft now. It is not published.'),
            'versions.copied' => (string) __('“%1” was copied as a campaign version without dates. Open it to schedule it.'),
            'versions.failed' => (string) __('The change could not be saved. Check the version and try again.'),
            'versions.stale' => (string) __('Someone else saved this version. Reload the page before trying again.'),
            'versions.notLive' => (string) __('This campaign is no longer live. Reload the page to see the current schedule.'),
            'versions.notRegular' => (string) __('Only a published regular version can be restored.'),
            'versions.chooseDay' => (string) __('On a day of your choice'),
            'versions.day' => (string) __('Day'),
            'versions.visitors' => (string) __('On %1 visitors get'),
            'versions.pastDay' => (string) __(
                'That day is past: this is what was live. Names and pictures are taken from today’s catalogue.'
            ),
            'versions.beforeFirst' => (string) __('That day is before the first publish of this menu.'),
            'versions.noneKept' => (string) __('No version is kept from then'),
            'versions.tooOld' => (string) __(
                'That day is older than the published versions that are kept, so what was live is not known.'
            ),
            'versions.dayUntil' => (string) __('Until %1'),
            'versions.dayFrom' => (string) __('From %1'),
            'versions.dayBetween' => (string) __('From %1 until %2'),
            'versions.futureDay' => (string) __('As things are scheduled today.'),
            'versions.futureCampaign' => (string) __(
                'As things are scheduled today. A change to the regular menu before then shows in this version too.'
            ),
            'versions.how' => (string) __('How versions work'),
            'versions.one' => (string) __('One regular menu'),
            'versions.oneText' => (string) __(
                'It is live whenever no campaign is. Publishing replaces it and keeps the one before.'
            ),
            'versions.changes' => (string) __('A campaign is changes, not a copy'),
            'versions.changesText' => (string) __(
                'It lists what differs from the regular menu. Fix a link in the regular menu and every campaign has the fix.'
            ),
            'versions.ends' => (string) __('It ends by itself'),
            'versions.endsText' => (string) __(
                'When a campaign’s time is up the regular menu is back. Nobody has to remember to undo anything.'
            ),
            'versions.later' => (string) __('The later start wins'),
            'versions.laterText' => (string) __(
                'If two campaigns overlap, the one that started later shows. When it ends, the earlier one is back for the rest of its time.'
            ),
            'versions.close' => (string) __('Close'),
            'versions.beside' => (string) __('%1 beside the regular menu'),
            'versions.theDraft' => (string) __('The draft'),
            'versions.unpublished' => (string) __('not published'),
            'versions.same' => (string) __('Nothing differs.'),
            'versions.liveMenu' => (string) __('The regular menu, live'),
            'versions.inEditor' => (string) __('Open in the editor'),
            'versions.unavailable' => (string) __('No storefront preview is available.'),
            'versions.previewFailed' => (string) __('The preview could not be loaded. Try again.'),
            'versions.retry' => (string) __('Try again'),
            'versions.restoreNone' => (string) __(
                'Version %1 becomes the draft of the regular menu. Nothing changes on the storefront until you publish.'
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
        return $this->plurals->forms('versions.days', __('%1 day'), __('%1 days'))
            + $this->plurals->forms('versions.count', __('%1 version.'), __('%1 versions.'))
            + $this->plurals->forms(
                'versions.own',
                __('%1 change of its own, laid over the regular menu: %2.'),
                __('%1 changes of its own, laid over the regular menu: %2.')
            )
            + $this->plurals->forms(
                'versions.sinceLive',
                __('%1 change since the live version: %2.'),
                __('%1 changes since the live version: %2.')
            )
            + $this->plurals->forms(
                'versions.sinceBefore',
                __('%1 change since version %2: %3.'),
                __('%1 changes since version %2: %3.')
            )
            + $this->plurals->forms('versions.differences', __('%1 difference'), __('%1 differences'))
            + $this->plurals->forms(
                'versions.check',
                __('%1 check fails. You can publish anyway; the list is under the preview in the editor.'),
                __('%1 checks fail. You can publish anyway; the list is under the preview in the editor.')
            )
            + $this->plurals->forms(
                'versions.restoreText',
                __(
                    'Version %2 becomes the draft of the regular menu. The draft you have now, with its %1 change, is '
                    . 'replaced: compare it first if you are not sure. Nothing changes on the storefront until you '
                    . 'publish.'
                ),
                __(
                    'Version %2 becomes the draft of the regular menu. The draft you have now, with its %1 changes, is '
                    . 'replaced: compare it first if you are not sure. Nothing changes on the storefront until you '
                    . 'publish.'
                )
            );
    }
}
