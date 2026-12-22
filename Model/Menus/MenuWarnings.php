<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Check\CheckSubjectFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuCheckInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;

/**
 * Counts what of a menu's saved draft needs a look
 *
 * The checks of the shop are joined by those the editor runs on screen, so a draft has the same number in the list
 * and in the editor. The draft is not kept for a preview: a finding that would name a page of it names none, and
 * counts all the same. What only the written draft shows is not counted here, since writing every draft would hold
 * the list back: `DraftBars` counts it once the list is drawn.
 *
 * @phpstan-type WarningsShape array{count: int, links: int}
 */
class MenuWarnings
{
    private const NOT_KEPT = '';
    private const LINK = 'outside_address';

    /**
     * @param DraftContentFactoryInterface $contents
     * @param CheckedStoreViews $storeViews
     * @param CheckSubjectFactoryInterface $subjects
     * @param MenuChecksInterface $checks
     * @param array<string|int,MenuCheckInterface> $screenChecks The checks the editor runs on screen
     */
    public function __construct(
        private readonly DraftContentFactoryInterface $contents,
        private readonly CheckedStoreViews $storeViews,
        private readonly CheckSubjectFactoryInterface $subjects,
        private readonly MenuChecksInterface $checks,
        private readonly array $screenChecks = []
    ) {
    }

    /**
     * Count the findings of a saved draft that need a look
     *
     * @param VersionInterface $draft
     * @param list<int> $served The store views the menu serves, for a draft that names no placement
     * @return WarningsShape `links`: how many of them are links that lead nowhere
     */
    public function of(VersionInterface $draft, array $served): array
    {
        $placement = $draft->getPlacement();
        $subject = $this->subjects->create(
            $draft->getMenuId(),
            $this->contents->create(
                $draft->getTree() ?? throw new \LogicException('The draft has no tree.'),
                $draft->getDesign() ?? throw new \LogicException('The draft has no design.'),
                $placement
            ),
            $this->storeViews->among($placement?->getStoreIds() ?? $served),
            self::NOT_KEPT
        );
        $findings = $this->checks->run($subject);
        foreach ($this->screenChecks as $check) {
            array_push($findings, ...$check->findings($subject));
        }

        return [
            'count' => $this->countOf(
                $findings,
                static fn (FindingInterface $finding): bool => $finding->getTone() !== FindingTone::Ok
            ),
            'links' => $this->countOf(
                $findings,
                static fn (FindingInterface $finding): bool => $finding->getCode() === self::LINK
                    && $finding->getTone() === FindingTone::Error
            ),
        ];
    }

    /**
     * How many findings a rule counts
     *
     * @param list<FindingInterface> $findings
     * @param \Closure(FindingInterface):bool $counts
     * @return int
     */
    private function countOf(array $findings, \Closure $counts): int
    {
        return count(array_filter($findings, $counts));
    }
}
