<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuSwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * The store views a visitor can open, and the menu each of them shows in its header
 *
 * A store view shows its theme's own header when the menus are off there, when none is placed in it, and when the one
 * placed in it was never published.
 *
 * @phpstan-import-type StoreViewShape from StoreViews
 */
class ShownMenus
{
    /**
     * @param StoreViews $stores
     * @param MenuRepositoryInterface $menus
     * @param MenuSwitchInterface $enabled
     * @param HeaderPlacementInterface $headers
     * @param ScheduleInterface $schedule
     */
    public function __construct(
        private readonly StoreViews $stores,
        private readonly MenuRepositoryInterface $menus,
        private readonly MenuSwitchInterface $enabled,
        private readonly HeaderPlacementInterface $headers,
        private readonly ScheduleInterface $schedule
    ) {
    }

    /**
     * Read the store views and their headers at an instant
     *
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return array{menus: array<int, MenuInterface>, views: array<int, StoreViewShape>, headers: array<int, int>}
     *     Every menu by its id, every active store view by its id, and the menu id of each that shows one
     */
    public function at(string $instant): array
    {
        $menus = $views = $headers = [];
        foreach ($this->menus->getList() as $menu) {
            $menus[$menu->getId()] = $menu;
        }
        foreach ($this->stores->all() as $id => $view) {
            if (!$view['active']) {
                continue;
            }
            $views[$id] = $view;
            $menuId = $this->headers->menuIdOf($id);
            if ($menuId !== null
                && isset($menus[$menuId])
                && $this->enabled->isEnabled($id)
                && $this->schedule->liveAt($menuId, $instant) !== null
            ) {
                $headers[$id] = $menuId;
            }
        }

        return ['menus' => $menus, 'views' => $views, 'headers' => $headers];
    }
}
