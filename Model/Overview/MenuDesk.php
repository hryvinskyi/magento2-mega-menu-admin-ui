<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedKinds;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;

/**
 * Everything the page says about the one menu it is about: its course, what needs a look, its draft, the suggestions
 * that wait and its clicks
 *
 * @phpstan-import-type CourseShape from MenuCourse
 * @phpstan-import-type SnapshotShape from LiveMenu
 * @phpstan-import-type JsonLevel5 from \Hryvinskyi\AdminUi\Api\Page\IslandInterface
 */
class MenuDesk
{
    /**
     * @param CourseFacts $courses
     * @param MenuOutlook $outlook
     * @param LeftOutThings $leftOut
     * @param DeskChecks $checks
     * @param BarFonts $fonts
     * @param SavedDraft $drafts
     * @param DescribedKinds $kinds
     * @param CustomerGroups $groups
     * @param WaitingIdeas $ideas
     * @param CountedClicks $clicks
     */
    public function __construct(
        private readonly CourseFacts $courses,
        private readonly MenuOutlook $outlook,
        private readonly LeftOutThings $leftOut,
        private readonly DeskChecks $checks,
        private readonly BarFonts $fonts,
        private readonly SavedDraft $drafts,
        private readonly DescribedKinds $kinds,
        private readonly CustomerGroups $groups,
        private readonly WaitingIdeas $ideas,
        private readonly CountedClicks $clicks
    ) {
    }

    /**
     * Describe the menu
     *
     * @param MenuInterface $menu
     * @param int $storeId The store view the page is about
     * @param CourseShape $course
     * @param SnapshotShape|null $snapshot The menu as it is live in the store views it serves; null when nothing is
     * @return array<string, JsonLevel5>
     */
    public function of(MenuInterface $menu, int $storeId, array $course, ?array $snapshot): array
    {
        $outlook = $snapshot === null
            ? ['found' => [], 'bars' => []]
            : $this->outlook->of($menu, $course, $snapshot);
        $storeIds = array_keys($snapshot['reads'] ?? []);
        $titles = [];
        if (isset($snapshot['reads'][$storeId])) {
            foreach ($snapshot['reads'][$storeId]['menu']->getEntries() as $entry) {
                $titles[$entry->getKey()] = $entry->getTitle();
            }
        }

        return $this->courses->of($course) + [
            'hidden' => $this->leftOut->of($outlook['found'], $storeIds, $storeId),
            'findings' => $this->checks->rows($outlook['found'], $storeId),
            'bars' => $outlook['bars'],
            'fonts' => $outlook['bars'] === [] ? [] : $this->fonts->of($storeIds),
            'draft' => $this->drafts->of($menu, $storeId),
            'partKinds' => $this->kinds->parts(),
            'groups' => array_map(
                static fn (array $group): array => ['value' => (string)$group['id'], 'label' => $group['code']],
                $this->groups->all()
            ),
            'clicks' => $this->clicks->of($menu->getId(), $storeId, $titles),
        ] + $this->ideas->of($menu->getId());
    }
}
