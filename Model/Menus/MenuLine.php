<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

/**
 * The last line of a menu's row: what is live, what comes next, and who changed the menu last
 *
 * The page words each fact by its code:
 * - what is live: `never` (never published), `since` (a menu without campaigns, `date` it went live), `regular` (the
 *   regular version of a menu with campaigns, `date` it was published), `campaign` (`name`, `date` it started);
 * - what comes next, for a published menu: its next switch (SwitchFacts), or `nothing`; for a menu never published,
 *   its first publication (`first`), or where publishing will put it: `willTakeOver` (the header of the store views
 *   it is placed in), `notPlacedYet` (placed by hand: nothing has placed it yet), `notPlaced` (in no store view).
 *
 * Nothing is live and nothing comes next for a menu no store view shows: both are null, and the notes of where it
 * stands say the rest (MenuStanding).
 *
 * @phpstan-import-type MomentShape from SwitchFacts
 * @phpstan-type LiveShape array{code: string, name: string, date: string}
 * @phpstan-type LineShape array{
 *     live: LiveShape|null,
 *     next: MomentShape|null,
 *     changed: array{on: string, by: string}
 * }
 */
class MenuLine
{
    /**
     * @param MenuVersionsInterface $versions
     * @param ScheduleInterface $schedule
     * @param SwitchFacts $switches
     * @param AdminDates $dates
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly ScheduleInterface $schedule,
        private readonly SwitchFacts $switches,
        private readonly AdminDates $dates
    ) {
    }

    /**
     * Get the line of a menu
     *
     * @param MenuInterface $menu
     * @param VersionInterface|null $live The version in effect; null for a menu never published
     * @param SwitchInterface|null $next The menu's next switch; null when none is coming
     * @param bool $shown Whether a store view shows the menu
     * @param bool $placed Whether it is placed in a store view
     * @return LineShape
     */
    public function of(
        MenuInterface $menu,
        ?VersionInterface $live,
        ?SwitchInterface $next,
        bool $shown,
        bool $placed
    ): array {
        $hidden = $live !== null && !$shown;

        return [
            'live' => $hidden ? null : $this->live($menu, $live),
            'next' => $hidden ? null : $this->next($menu, $live, $next, $placed),
            'changed' => ['on' => $this->dates->date($menu->getUpdatedAt()), 'by' => $menu->getUpdatedBy()],
        ];
    }

    /**
     * What is live of a menu
     *
     * @param MenuInterface $menu
     * @param VersionInterface|null $live
     * @return LiveShape
     */
    private function live(MenuInterface $menu, ?VersionInterface $live): array
    {
        if ($live === null) {
            return ['code' => 'never', 'name' => '', 'date' => ''];
        }
        if ($live->getKind() === VersionInterface::KIND_CAMPAIGN) {
            return [
                'code' => 'campaign',
                'name' => $live->getName(),
                'date' => $this->dates->date((string)$live->getStartsAt()),
            ];
        }

        return [
            'code' => $this->hasCampaigns($menu) ? 'regular' : 'since',
            'name' => '',
            'date' => $this->dates->date((string)$live->getLiveFrom()),
        ];
    }

    /**
     * What comes next for a menu
     *
     * @param MenuInterface $menu
     * @param VersionInterface|null $live
     * @param SwitchInterface|null $next
     * @param bool $placed
     * @return MomentShape
     */
    private function next(MenuInterface $menu, ?VersionInterface $live, ?SwitchInterface $next, bool $placed): array
    {
        if ($next !== null) {
            return $live === null
                ? $this->switches->first($next)
                : $this->switches->scheduled($next, $this->schedule);
        }

        return $this->switches->sentence($live === null ? $this->placement($menu, $placed) : 'nothing');
    }

    /**
     * Where publishing will put a menu never published
     *
     * @param MenuInterface $menu
     * @param bool $placed
     * @return string
     */
    private function placement(MenuInterface $menu, bool $placed): string
    {
        if ($menu->getPlace() !== MenuInterface::PLACE_HEADER) {
            return 'notPlacedYet';
        }

        return $placed ? 'willTakeOver' : 'notPlaced';
    }

    /**
     * Whether a menu has a campaign, planned, running or over
     *
     * @param MenuInterface $menu
     * @return bool
     */
    private function hasCampaigns(MenuInterface $menu): bool
    {
        foreach ($this->versions->listOf($menu->getId()) as $version) {
            if ($version->getKind() === VersionInterface::KIND_CAMPAIGN) {
                return true;
            }
        }

        return false;
    }
}
