<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Config\VersionKeepingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;

/**
 * The document of the page: every store view with what its visitors are given now, and one menu in full
 *
 * @phpstan-import-type StoreViewShape from StoreViews
 * @phpstan-import-type CourseShape from MenuCourse
 * @phpstan-import-type SnapshotShape from LiveMenu
 * @phpstan-import-type JsonLevel4 from \Hryvinskyi\AdminUi\Api\Page\IslandInterface
 * @phpstan-import-type JsonLevel5 from \Hryvinskyi\AdminUi\Api\Page\IslandInterface
 * @phpstan-type ReadingShape array{course: CourseShape, snapshot: SnapshotShape|null}
 */
class OverviewDocument
{
    /** What the page says about its menu while it has none */
    private const NO_MENU = [
        'live' => null, 'course' => [], 'campaigns' => [], 'hidden' => [], 'findings' => [], 'bars' => [],
        'fixes' => [], 'fonts' => [], 'groups' => [], 'draft' => null, 'partKinds' => [], 'ideas' => null,
        'clicks' => null,
    ];

    /**
     * @param ShownMenus $shown
     * @param StoreViews $stores
     * @param HeaderState $state
     * @param UtcClockInterface $clock
     * @param MenuCourse $courses
     * @param LiveMenu $live
     * @param NowShown $now
     * @param MenuDesk $desk
     * @param ShopFronts $fronts
     * @param ShopSetup $setup
     * @param VersionKeepingInterface $keeping
     */
    public function __construct(
        private readonly ShownMenus $shown,
        private readonly StoreViews $stores,
        private readonly HeaderState $state,
        private readonly UtcClockInterface $clock,
        private readonly MenuCourse $courses,
        private readonly LiveMenu $live,
        private readonly NowShown $now,
        private readonly MenuDesk $desk,
        private readonly ShopFronts $fronts,
        private readonly ShopSetup $setup,
        private readonly VersionKeepingInterface $keeping
    ) {
    }

    /**
     * Build the document for the store view and the menu the page's address names
     *
     * @param int|null $store Null for the shop's default store view
     * @param int|null $requested Null for the menu the store view shows, or the one that waits to be shown there
     * @return array<string, JsonLevel5> `store` is null when the address names a store view or a menu the shop does
     *     not have
     */
    public function build(?int $store, ?int $requested): array
    {
        $instant = $this->clock->now()->format('Y-m-d H:i:s');
        ['menus' => $menus, 'views' => $views, 'headers' => $headers] = $this->shown->at($instant);
        $readings = $this->readings($menus, $headers, $instant);
        $page = [
            'first' => $menus === [],
            'kept' => $this->keeping->getKeptVersions(),
            'views' => $this->views($views, $menus, $headers, $readings),
            'shops' => $this->shops($views, $headers),
        ];
        $default = $this->stores->defaultId();
        $store ??= isset($views[$default]) ? $default : array_key_first($views);
        if ($store === null || !isset($views[$store]) || ($requested !== null && !isset($menus[$requested]))) {
            return $page + ['store' => null, 'storeCode' => '', 'menu' => null, 'setup' => []] + self::NO_MENU;
        }
        $placements = array_map(static fn (MenuInterface $menu): array => $menu->getStoreIds(), $menus);
        $id = $this->state->menu($store, $requested, $headers, $placements);
        $reading = $id === null ? null : $readings[$id] ?? $this->reading(
            $menus[$id],
            array_values(array_intersect($placements[$id], array_keys($views))) ?: [$store],
            $instant
        );
        $written = ($reading['snapshot']['reads'][$store] ?? null)['menu'] ?? null;

        return $page + [
            'store' => $store,
            'storeCode' => $this->stores->codeOf($store),
            'menu' => $id === null ? null : [
                'id' => $id, 'name' => $menus[$id]->getName(), 'placed' => ($headers[$store] ?? null) === $id,
            ],
            'setup' => $this->setup->rows($store, $written?->getHead()->getPictures() ?? ''),
        ] + ($id === null || $reading === null
            ? []
            : $this->desk->of($menus[$id], $store, $reading['course'], $reading['snapshot'])
        ) + self::NO_MENU;
    }

    /**
     * Each menu a header shows, read in the store views that show it
     *
     * @param array<int,MenuInterface> $menus
     * @param array<int,int> $headers
     * @param string $instant
     * @return array<int, ReadingShape> Menu id → what is live, and what takes over
     */
    private function readings(array $menus, array $headers, string $instant): array
    {
        $readings = [];
        foreach (array_unique($headers) as $id) {
            $readings[$id] = $this->reading($menus[$id], array_keys($headers, $id, true), $instant);
        }

        return $readings;
    }

    /**
     * One menu read in some store views
     *
     * @param MenuInterface $menu
     * @param list<int> $storeIds
     * @param string $instant
     * @return ReadingShape
     */
    private function reading(MenuInterface $menu, array $storeIds, string $instant): array
    {
        return [
            'course' => $this->courses->of($menu->getId(), $instant),
            'snapshot' => $this->live->at($menu, $storeIds, $instant),
        ];
    }

    /**
     * Every active store view, with its menu and what its visitors are given now
     *
     * @param array<int,StoreViewShape> $views
     * @param array<int,MenuInterface> $menus
     * @param array<int,int> $headers
     * @param array<int,ReadingShape> $readings
     * @return list<JsonLevel4>
     */
    private function views(array $views, array $menus, array $headers, array $readings): array
    {
        $shown = [];
        foreach ($readings as $id => $reading) {
            if ($reading['snapshot'] !== null) {
                $shown += $this->now->of($id, $reading['course'], $reading['snapshot']);
            }
        }
        $all = [];
        foreach ($views as $storeId => $view) {
            $menu = isset($headers[$storeId]) ? $menus[$headers[$storeId]] : null;
            $all[] = $view + [
                'menu' => $menu === null ? null : ['id' => $menu->getId(), 'name' => $menu->getName()],
                'now' => $shown[$storeId] ?? null,
            ];
        }

        return $all;
    }

    /**
     * The front of every store view that shows no menu
     *
     * @param array<int,StoreViewShape> $views
     * @param array<int,int> $headers
     * @return list<JsonLevel4>
     */
    private function shops(array $views, array $headers): array
    {
        $shops = [];
        foreach (array_diff_key($views, $headers) as $storeId => $view) {
            $shops[] = $this->fronts->of($storeId, $view['name']);
        }

        return $shops;
    }
}
