<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * The next switches across menus, soonest first, for the side column of the Menus page
 *
 * Only what a visitor will see is listed: the switches of a menu shown in a store view, and those of a menu whose
 * first publication will place it in one.
 *
 * @phpstan-import-type RowShape from MenuRows
 * @phpstan-import-type HeaderShape from StoreHeaders
 * @phpstan-import-type MomentShape from SwitchFacts
 * @phpstan-type UpcomingShape array{
 *     menu: array{id: int, name: string},
 *     code: string,
 *     name: string,
 *     day: string,
 *     time: string,
 *     follows: bool
 * }
 */
class ComingUp
{
    /** The most switches the side column lists */
    public const MOST = 10;

    /** The switches after which a campaign is in effect */
    private const TO_A_CAMPAIGN = [SwitchFacts::TAKES_OVER, SwitchFacts::RESUMES, SwitchFacts::BASE];

    /**
     * @param ScheduleInterface $schedule
     * @param SwitchFacts $switches
     * @param MenuStanding $standing
     */
    public function __construct(
        private readonly ScheduleInterface $schedule,
        private readonly SwitchFacts $switches,
        private readonly MenuStanding $standing
    ) {
    }

    /**
     * Get the switches to list
     *
     * @param list<SwitchInterface> $switches Soonest first
     * @param list<RowShape> $rows The row of each menu
     * @param list<HeaderShape> $headers What the header of each store view shows
     * @return list<UpcomingShape> `follows`: the entry before is a campaign of the same menu, which this one ends
     */
    public function of(array $switches, array $rows, array $headers): array
    {
        $menus = array_column($rows, null, 'id');
        $seen = array_filter($menus, static fn (array $row): bool => $row['status'] === MenuStanding::LIVE);
        $upcoming = [];
        $published = [];
        $before = null;
        foreach ($switches as $switch) {
            $id = $switch->getMenuId();
            if (!isset($seen[$id]) && isset($menus[$id]) && $this->standing->isShownFrom($switch, $headers)) {
                $seen[$id] = $menus[$id];
            }
            if (!isset($seen[$id])) {
                continue;
            }
            $first = $seen[$id]['status'] === MenuStanding::SCHEDULED && !isset($published[$id]);
            $published[$id] = true;
            $moment = $first ? $this->switches->first($switch) : $this->switches->scheduled($switch, $this->schedule);
            $upcoming[] = $before = ['menu' => ['id' => $id, 'name' => $seen[$id]['name']]]
                + $moment
                + ['follows' => $before !== null
                    && $before['menu']['id'] === $id
                    && in_array($before['code'], self::TO_A_CAMPAIGN, true)];
            if (count($upcoming) === self::MOST) {
                break;
            }
        }

        return $upcoming;
    }
}
