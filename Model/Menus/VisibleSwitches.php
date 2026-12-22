<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * The switches to come that visitors will see, across all menus: a menu nobody is shown switches unseen, until a
 * publication places it where it is shown
 */
class VisibleSwitches
{
    /**
     * @param MenuRepositoryInterface $menus
     * @param ScheduleInterface $schedule
     * @param StoreViews $storeViews
     * @param StoreHeaders $headers
     * @param MenuStanding $standing
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly ScheduleInterface $schedule,
        private readonly StoreViews $storeViews,
        private readonly StoreHeaders $headers,
        private readonly MenuStanding $standing
    ) {
    }

    /**
     * Get the first of them after an instant, with the name of its menu
     *
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return array{switch: SwitchInterface, menu: string}|null Null when none is coming
     */
    public function next(string $instant): ?array
    {
        $switches = $this->schedule->upcoming($instant, PHP_INT_MAX);
        if ($switches === []) {
            return null;
        }
        $menus = $names = [];
        foreach ($this->menus->getList() as $menu) {
            $menus[$menu->getId()] = $menu;
            $names[$menu->getId()] = $menu->getName();
        }
        $headers = array_column($this->headers->of($this->storeViews->all(), $names), null, 'id');
        $status = [];
        foreach ($switches as $switch) {
            $id = $switch->getMenuId();
            $menu = $menus[$id] ?? null;
            if ($menu === null) {
                continue;
            }
            $status[$id] ??= $this->standing
                ->of($menu, $this->schedule->liveAt($id, $instant), $switch, $headers)['status'];
            if ($status[$id] === MenuStanding::LIVE || $this->standing->isShownFrom($switch, $headers)) {
                return ['switch' => $switch, 'menu' => $menu->getName()];
            }
        }

        return null;
    }
}
