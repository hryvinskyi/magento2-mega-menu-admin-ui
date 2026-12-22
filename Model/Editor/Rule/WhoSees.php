<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsPages;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;
use Hryvinskyi\MegaMenuApi\Api\Rule\RuleTryingInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Who sees a part with a display rule: every customer group, one answer for each stretch of days, on one page of
 * the menu, in one store view
 *
 * The stretches start on the store view's today and are cut at the days on which the rule's answer can change; a day
 * already past changes nothing to come. Neighbouring stretches in which every group gets the same answer are one, so
 * a cut that changes nobody's answer is not shown. Each answer is the engine's own, for a visit of that group on the
 * first day of the stretch to the page chosen. The last stretch has no end.
 *
 * @phpstan-import-type VisitShape from ViewAsPages
 * @phpstan-type StretchShape array{from: string, to: string|null}
 * @phpstan-type RowShape array{groupId: int, name: string, shown: list<bool>}
 * @phpstan-type TableShape array{stretches: list<StretchShape>, rows: list<RowShape>}
 */
class WhoSees
{
    private const DAY = 'Y-m-d';
    private const PAGE = 'page';

    /**
     * @param RuleTryingInterface $rules
     * @param VisitFactoryInterface $visits
     * @param CustomerGroups $groups
     * @param ViewAsPages $pages
     * @param StoreClocksInterface $clocks
     */
    public function __construct(
        private readonly RuleTryingInterface $rules,
        private readonly VisitFactoryInterface $visits,
        private readonly CustomerGroups $groups,
        private readonly ViewAsPages $pages,
        private readonly StoreClocksInterface $clocks
    ) {
    }

    /**
     * The table of who sees a part with a rule
     *
     * @param int $menuId
     * @param array<array-key,mixed> $rule The rule in the stored form of the expression builder
     * @param int $storeId
     * @param string $page A page of the menu, as a "View as" choice names it
     * @return TableShape
     * @throws InvalidRuleException When the rule does not read as one about a visit
     * @throws InvalidWizardRequestException When the page is none the menu can tell apart
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When the shop's customer groups or the store view's catalogue cannot be read
     */
    public function table(int $menuId, array $rule, int $storeId, string $page): array
    {
        $visit = $this->pages->find($menuId, $storeId, $page)['visit'] ?? throw new InvalidWizardRequestException(
            self::PAGE,
            sprintf('Menu %d tells no page "%s" apart.', $menuId, $page)
        );

        return $this->tableFor($rule, $storeId, $visit);
    }

    /**
     * The table of who sees a part with a rule on the shop's home page
     *
     * Asks nothing about the menu: a rule that names no page answers alike on every one.
     *
     * @param array<array-key,mixed> $rule The rule in the stored form of the expression builder
     * @param int $storeId
     * @return TableShape
     * @throws InvalidRuleException When the rule does not read as one about a visit
     * @throws LocalizedException When the shop's customer groups cannot be read
     */
    public function onHomePage(array $rule, int $storeId): array
    {
        return $this->tableFor($rule, $storeId, $this->pages->home()['visit']);
    }

    /**
     * The answers of every customer group for one visit, day by day
     *
     * @param array<array-key,mixed> $rule
     * @param int $storeId
     * @param VisitShape $visit
     * @return TableShape
     * @throws InvalidRuleException When the rule does not read as one about a visit
     * @throws LocalizedException When the shop's customer groups cannot be read
     */
    private function tableFor(array $rule, int $storeId, array $visit): array
    {
        $today = $this->clocks->forStore($storeId)->now()->format(self::DAY);
        $groups = $this->groups->all();

        $starts = [];
        $answers = [];
        foreach ($this->starts($rule, $today) as $day) {
            $answer = [];
            foreach ($groups as $group) {
                $answer[] = $this->rules->holds($rule, $this->visits->forPage(
                    $storeId,
                    $group['id'],
                    $visit['pageType'],
                    $visit['categoryId'],
                    $visit['cmsPage'],
                    $day
                ));
            }
            if ($answers !== [] && $answers[array_key_last($answers)] === $answer) {
                continue;
            }
            $starts[] = $day;
            $answers[] = $answer;
        }

        $rows = [];
        foreach ($groups as $at => $group) {
            $rows[] = [
                'groupId' => $group['id'],
                'name' => $group['code'],
                'shown' => array_map(static fn (array $answer): bool => $answer[$at], $answers),
            ];
        }

        return ['stretches' => $this->stretches($starts), 'rows' => $rows];
    }

    /**
     * The first day of each stretch: today, then each day the rule's answer can change after it
     *
     * @param array<array-key,mixed> $rule
     * @param string $today
     * @return list<string>
     * @throws InvalidRuleException When the rule does not read as one about a visit
     */
    private function starts(array $rule, string $today): array
    {
        $starts = [$today];
        foreach ($this->rules->changeDays($rule) as $day) {
            if ($day > $today) {
                $starts[] = $day;
            }
        }

        return $starts;
    }

    /**
     * The stretches that start on the days given, each ending the day before the next starts
     *
     * @param list<string> $starts
     * @return list<StretchShape>
     */
    private function stretches(array $starts): array
    {
        $stretches = [];
        foreach ($starts as $at => $from) {
            $next = $starts[$at + 1] ?? null;
            $stretches[] = [
                'from' => $from,
                'to' => $next === null ? null : date(self::DAY, (int)strtotime($next . ' -1 day')),
            ];
        }

        return $stretches;
    }
}
