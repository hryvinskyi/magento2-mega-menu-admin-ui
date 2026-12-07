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
 * One menu's row on the Menus page, from what the engine answers about it: its state, where it is placed, its bar,
 * and the line that says what is live, what comes next and who changed it last
 *
 * Every fact is the engine's; this only chooses which sentence of the page states it, by a code the page words:
 * - what is live: `never` (never published), `since` (a regular version, `date` it went live), `campaign` (`name`,
 *   `date` it started);
 * - what comes next, for a menu that is live: the next switch (SwitchFacts), or `nothing`; for a menu never
 *   published, where publishing will put it: `willTakeOver` (the header of the store views it serves),
 *   `notPlacedYet` (placed by hand: nothing has placed it yet), `notPlaced` (it serves no store view).
 *
 * @phpstan-import-type SwitchShape from SwitchFacts
 * @phpstan-import-type StoreViewShape from StoreViews
 * @phpstan-import-type BarShape from MenuBar
 * @phpstan-type LiveShape array{code: string, name: string, date: string}
 * @phpstan-type RowShape array{
 *     id: int,
 *     name: string,
 *     code: string,
 *     live: bool,
 *     changes: int,
 *     place: array{code: string, stores: list<StoreViewShape>},
 *     bar: BarShape,
 *     line: array{live: LiveShape, next: SwitchShape, changed: array{on: string, by: string}},
 *     may: array{rename: bool, duplicate: bool, delete: bool}
 * }
 */
class MenuRows
{
    /**
     * @param MenuVersionsInterface $versions
     * @param ScheduleInterface $schedule
     * @param MenuBar $bar
     * @param SwitchFacts $switches
     * @param AdminDates $dates
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly ScheduleInterface $schedule,
        private readonly MenuBar $bar,
        private readonly SwitchFacts $switches,
        private readonly AdminDates $dates
    ) {
    }

    /**
     * Get the row of a menu
     *
     * @param MenuInterface $menu
     * @param array<int,StoreViewShape> $stores The shop's store views, keyed by id
     * @param int $defaultStoreId
     * @param string $now The instant the page is drawn for, in UTC
     * @param SwitchInterface|null $next The menu's next switch; null when none is coming
     * @param bool $mayChange Whether the admin may change menus
     * @return RowShape
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu was removed while it was read
     */
    public function row(
        MenuInterface $menu,
        array $stores,
        int $defaultStoreId,
        string $now,
        ?SwitchInterface $next,
        bool $mayChange
    ): array {
        $live = $this->schedule->liveAt($menu->getId(), $now);
        $served = $this->served($menu, $stores);

        return [
            'id' => $menu->getId(),
            'name' => $menu->getName(),
            'code' => $menu->getCode(),
            'live' => $live !== null,
            'changes' => $this->versions->unpublishedChanges($menu->getId()),
            'place' => ['code' => $menu->getPlace(), 'stores' => $served],
            'bar' => $this->bar->of($menu, $live !== null, $defaultStoreId),
            'line' => [
                'live' => $this->live($live),
                'next' => $live === null ? $this->placement($menu, $served) : $this->next($next),
                'changed' => ['on' => $this->dates->date($menu->getUpdatedAt()), 'by' => $menu->getUpdatedBy()],
            ],
            'may' => ['rename' => $mayChange, 'duplicate' => $mayChange, 'delete' => $mayChange],
        ];
    }

    /**
     * The store views a menu serves, in the shop's order
     *
     * @param MenuInterface $menu
     * @param array<int,StoreViewShape> $stores
     * @return list<StoreViewShape>
     */
    private function served(MenuInterface $menu, array $stores): array
    {
        return array_values(array_intersect_key($stores, array_flip($menu->getStoreIds())));
    }

    /**
     * What is live of a menu
     *
     * @param VersionInterface|null $live
     * @return LiveShape
     */
    private function live(?VersionInterface $live): array
    {
        if ($live === null) {
            return ['code' => 'never', 'name' => '', 'date' => ''];
        }
        if ($live->getKind() === VersionInterface::KIND_CAMPAIGN) {
            return [
                'code' => 'campaign',
                'name' => $live->getName(),
                'date' => $this->dates->date((string) $live->getStartsAt()),
            ];
        }

        return ['code' => 'since', 'name' => '', 'date' => $this->dates->date((string) $live->getLiveFrom())];
    }

    /**
     * What comes next for a live menu
     *
     * @param SwitchInterface|null $next
     * @return SwitchShape
     */
    private function next(?SwitchInterface $next): array
    {
        return $next === null ? $this->switches->sentence('nothing') : $this->switches->of($next);
    }

    /**
     * Where publishing will put a menu never published
     *
     * @param MenuInterface $menu
     * @param list<StoreViewShape> $served
     * @return SwitchShape
     */
    private function placement(MenuInterface $menu, array $served): array
    {
        if ($served === []) {
            return $this->switches->sentence('notPlaced');
        }

        return $this->switches->sentence(
            $menu->getPlace() === MenuInterface::PLACE_HEADER ? 'willTakeOver' : 'notPlacedYet'
        );
    }
}
