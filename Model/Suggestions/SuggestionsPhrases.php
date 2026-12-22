<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Suggestions;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;
use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\MeasuredBarPhrases;

class SuggestionsPhrases implements PagePhrasesInterface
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
        return [
            'suggest.title' => (string)__('Suggestions'),
            'suggest.look' => (string)__('Look again'),
            'suggest.models' => (string)__('AI Models'),
            'suggest.settings' => (string)__('Suggestion settings'),
            'suggest.menu' => (string)__('Menu'),
            'suggest.store' => (string)__('Store view'),
            'suggest.noMenu' => (string)__('Choose a menu to see suggestions.'),
            'suggest.noStore' => (string)__('Choose an active store view.'),
            'suggest.noViews' => (string)__('No active store view is available for this draft.'),
            'suggest.create' => (string)__('Create a menu'),
            'suggest.choose' => (string)__('Choose…'),
            'suggest.heading' => (string)__('Waiting for an answer'),
            'suggest.waiting' => (string)__('%1 for %2. Each one says where it comes from and what it would change.'),
            'suggest.nothing' => (string)__('Nothing is waiting.'),
            'suggest.loading' => (string)__('Loading…'),
            'suggest.looking' => (string)__('Looking…'),
            'suggest.kind' => (string)__('Kind'),
            'suggest.all' => (string)__('All'),
            'suggest.structure' => (string)__('Structure'),
            'suggest.wording' => (string)__('Wording'),
            'suggest.translations' => (string)__('Translations'),
            'suggest.batch' => (string)__('Add all %1'),
            'suggest.running' => (string)__('Looking at 30 days of search terms and clicks'),
            'suggest.runningAi' => (string)__('Looking at 30 days of search terms and clicks, then asking AI Models'),
            'suggest.starterRunning' => (string)__('Preparing a proposed structure'),
            'suggest.runningNote' => (string)__(
                'You can leave this page: what is found waits here. Nothing is changed in any menu.'
            ),
            'suggest.minute' => (string)__('about a minute'),
            'suggest.check' => (string)__('Check now'),
            'suggest.timeout' => (string)__(
                'The review is taking longer than expected. Check again when you’re ready.'
            ),
            'suggest.failed' => (string)__(
                'The review could not finish. You can still answer any suggestions shown here.'
            ),
            'suggest.stale' => (string)__(
                'The menu or suggestions changed. Review the latest suggestions before answering.'
            ),
            'suggest.reread' => (string)__('Review again'),
            'suggest.staleJob' => (string)__('These suggestions are out of date. Request a new review.'),
            'suggest.disabled' => (string)__('Looking for suggestions is turned off.'),
            'suggest.readFailed' => (string)__('The suggestions could not be loaded.'),
            'suggest.writeFailed' => (string)__(
                'We could not confirm your answer. Review the latest suggestions before trying again.'
            ),
            'suggest.invalid' => (string)__(
                'Check the proposed change. Use plain text of up to 120 characters for a title.'
            ),
            'suggest.refreshFailed' => (string)__(
                'The review could not be requested. Check the suggestion settings.'
            ),
            'suggest.expired' => (string)__('Sign in again or check your permissions, then reload this page.'),
            'suggest.retry' => (string)__('Try again'),
            'suggest.previewFailed' => (string)__('The two previews could not be loaded.'),
            'suggest.previewBusy' => (string)__('Loading preview…'),
            'suggest.shop' => (string)__('From the shop’s numbers'),
            'suggest.ai' => (string)__('Drafted by AI Models'),
            'suggest.edit' => (string)__('Edit'),
            'suggest.input' => (string)__('Suggestion for %1'),
            'suggest.cancel' => (string)__('Cancel'),
            'suggest.edited' => (string)__('Add as edited'),
            'suggest.accept' => (string)__('Add to the draft'),
            'suggest.separate' => (string)__('Open as a draft version'),
            'suggest.acceptName' => (string)__('%1: %2'),
            'suggest.reject' => (string)__('Reject'),
            'suggest.preview' => (string)__('Preview'),
            'suggest.hide' => (string)__('Hide the preview'),
            'suggest.now' => (string)__('Now'),
            'suggest.proposed' => (string)__('As proposed'),
            'suggest.open' => (string)__('Open the draft'),
            'suggest.retained' => (string)__('Your previous edit'),
            'suggest.discard' => (string)__('Discard edit'),
            'suggest.accepted' => (string)__('“%1” was added to the draft of %2. Nothing changed on the storefront.'),
            'suggest.acceptedSaid' => (string)__('%1 Nothing changed on the storefront.'),
            'suggest.acceptedGroup' => (string)__(
                '“%1” was added as a draft version of %2. The regular draft is unchanged. Nothing changed '
                . 'on the storefront.'
            ),
            'suggest.rejectedShop' => (string)__(
                'Rejected. It comes back only if the numbers change by a fifth or more.'
            ),
            'suggest.rejectedAi' => (string)__('Rejected. It will not be proposed again unless the menu changes.'),
            'suggest.noneFound' => (string)__('Looked again. Nothing new was found.'),
            'suggest.barMove' => (string)__(
                'In %1 the bar is %2 px too long for a %3 px screen; without %4 it fits.'
            ),
            'suggest.barAfter' => (string)__('The %1 bar then needs about %2 px of the %3 it has.'),
            'suggest.spareLongest' => (string)__(
                '%1 letters, the longest title in the %2 bar, which has %3 px to spare on a %4 px screen. '
                . 'With “%5” it has %6.'
            ),
            'suggest.spare' => (string)__(
                '%1 letters, in the %2 bar, which has %3 px to spare on a %4 px screen. With “%5” it has %6.'
            ),
            'suggest.lacksLongest' => (string)__(
                '%1 letters, the longest title in the %2 bar, which is %3 px too long for a %4 px screen. '
                . 'With “%5” it fits.'
            ),
            'suggest.lacks' => (string)__(
                '%1 letters, in the %2 bar, which is %3 px too long for a %4 px screen. With “%5” it fits.'
            ),
            'suggest.done' => (string)__('Everything is answered'),
            'suggest.empty' => (string)__('No suggestions yet'),
            'suggest.none' => (string)__('There is nothing to suggest'),
            'suggest.other' => (string)__('Nothing of this kind is waiting'),
            'suggest.nightly' => (string)__('The module looks again every night, and when you press “Look again”.'),
            'suggest.asked' => (string)__('The module looks again when you press “Look again”.'),
            'suggest.never' => (string)__('The module does not look again while that is turned off.'),
            'suggest.missing' => (string)__('Wording, translations and whole drafts need the AI Models module.'),
            'suggest.missingNote' => (string)__(
                'Mega Menu has no AI of its own. It asks AI Models, which holds the provider key, the '
                . 'budget and the record of every call.'
            ),
            'suggest.switchedOff' => (string)__('Suggestions from AI Models are turned off.'),
            'suggest.switchedOffNote' => (string)__('Wording, translations and whole drafts are not proposed.'),
            'suggest.budgetSpent' => (string)__('The menu’s budget for this month is spent.'),
            'suggest.budgetSpentNote' => (string)__(
                'AI Models is not asked for wording, translations and whole drafts until next month.'
            ),
            'suggest.worksAbove' => (string)__('What comes from the shop’s own numbers, above, works without it.'),
            'suggest.worksAlone' => (string)__('What comes from the shop’s own numbers works without it.'),
            'suggest.setup' => (string)__('Set up AI Models'),
            'suggest.rules' => (string)__('When you accept'),
            'suggest.draft' => (string)__('It goes into the draft'),
            'suggest.draftNote' => (string)__(
                'Never straight onto the storefront. The draft is published as always, by you, after you '
                . 'have looked at it.'
            ),
            'suggest.one' => (string)__('One answer is enough'),
            'suggest.oneNote' => (string)__(
                'A rejected suggestion does not come back unless what it rests on changes: the numbers, '
                . 'or the menu itself.'
            ),
            'suggest.version' => (string)__('A regrouping is its own version'),
            'suggest.versionNote' => (string)__(
                'Something as large as a new panel arrives as a draft version beside yours, to compare '
                . 'rather than to merge.'
            ),
            'suggest.sources' => (string)__(
                'No model is involved. The module compares three things it already has: the search terms '
                . 'of the last 30 days, the clicks in the menu, and the catalogue.'
            ),
            'suggest.terms' => (string)__('Search terms read'),
            'suggest.searches' => (string)__('Searches'),
            'suggest.clicks' => (string)__('Clicks in the menu'),
            'suggest.categories' => (string)__('Categories'),
            'suggest.model' => (string)__('Model'),
            'suggest.defaultModel' => (string)__('Chosen by AI Models'),
            'suggest.last' => (string)__('Last asked'),
            'suggest.notYet' => (string)__('Not yet'),
            'suggest.month' => (string)__('This month'),
            'suggest.ofBudget' => (string)__('%1 of %2'),
            'suggest.privacy' => (string)__(
                'Sent to the provider: category names, product counts, the titles in the menu, search '
                . 'terms, click counts, and the language asked for. Not sent: anything about a customer or '
                . 'an order.'
            ),
            'suggest.calls' => (string)__('See every call in AI Models'),
        ] + $this->counted() + $this->measuredBar->getPhrases();
    }

    /**
     * The sentences about a number, in each plural form of the admin's language
     *
     * @return array<string,string>
     */
    private function counted(): array
    {
        return $this->plurals->forms(
            'suggest.acceptedAll',
            __('%1 %2 title was added to the draft of %3. Nothing changed on the storefront.'),
            __('%1 %2 titles were added to the draft of %3. Nothing changed on the storefront.')
        )
            + $this->plurals->forms(
                'suggest.nothingNew',
                __('Looked again. Nothing new: %1 suggestion is still waiting.'),
                __('Looked again. Nothing new: %1 suggestions are still waiting.')
            )
            + $this->plurals->forms(
                'suggest.found',
                __('Looked again. %1 new suggestion is waiting.'),
                __('Looked again. %1 new suggestions are waiting.')
            )
            + $this->plurals->forms(
                'suggest.otherNote',
                __('There is %1 suggestion of another kind.'),
                __('There are %1 suggestions of other kinds.')
            )
            + $this->plurals->forms(
                'suggest.doneAdded',
                __('%1 was added to the draft of %2.'),
                __('%1 were added to the draft of %2.')
            )
            + $this->plurals->forms(
                'suggest.unpriced',
                __('%1 call without a known price is not in this sum.'),
                __('%1 calls without a known price are not in this sum.')
            );
    }
}
