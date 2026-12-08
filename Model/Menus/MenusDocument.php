<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\AdminRoutesInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Index as EditorPage;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuImportInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedsInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Magento\Framework\AuthorizationInterface;

/**
 * Everything the Menus page shows, as one document: the page draws from it when it opens, and every action on a
 * menu answers it again
 *
 * - `menus`: one row per menu, by name (MenuRows);
 * - `headers`: each store view with the menu its header shows (StoreHeaders);
 * - `upcoming`: the next switches across menus, soonest first, at most COMING_UP, each with its menu;
 * - `seeds`: what a new menu can start from, in the order offered, the first recommended; a seed that copies takes
 *   any menu of `menus`;
 * - `may`: whether the admin may change menus;
 * - `editor`: the keyed address of the editor a row opens, to which the page appends the menu's `id`; null when the
 *   admin's role may not open the editor;
 * - `import`: the largest file an import reads, in bytes (`maxBytes`), so the page refuses a larger one before it
 *   reads or sends it.
 *
 * The engine answers each row on its own: what is live and the draft's distance from it per menu, the switches of
 * every menu in one call that also gives each row its next switch.
 *
 * @phpstan-import-type RowShape from MenuRows
 * @phpstan-import-type HeaderShape from StoreHeaders
 * @phpstan-import-type SwitchShape from SwitchFacts
 * @phpstan-type UpcomingShape array{
 *     menu: array{id: int, name: string},
 *     code: string,
 *     name: string,
 *     number: int|null,
 *     day: string,
 *     time: string
 * }
 * @phpstan-type SeedShape array{code: string, label: string, recommended: bool}
 * @phpstan-type DocumentShape array{
 *     menus: list<RowShape>,
 *     headers: list<HeaderShape>,
 *     upcoming: list<UpcomingShape>,
 *     seeds: list<SeedShape>,
 *     may: array{change: bool},
 *     editor: string|null,
 *     import: array{maxBytes: int}
 * }
 */
class MenusDocument
{
    /** The most switches the side column lists */
    public const COMING_UP = 10;

    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param MenuRepositoryInterface $menus
     * @param ScheduleInterface $schedule
     * @param MenuRows $rows
     * @param StoreHeaders $headers
     * @param MenuSeedsInterface $seeds
     * @param SwitchFacts $switches
     * @param StoreViews $storeViews
     * @param AuthorizationInterface $authorization
     * @param AdminRoutesInterface $routes The screens the module's pages open, each with the permission that opens it
     * @param UtcClockInterface $clock
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly ScheduleInterface $schedule,
        private readonly MenuRows $rows,
        private readonly StoreHeaders $headers,
        private readonly MenuSeedsInterface $seeds,
        private readonly SwitchFacts $switches,
        private readonly StoreViews $storeViews,
        private readonly AuthorizationInterface $authorization,
        private readonly AdminRoutesInterface $routes,
        private readonly UtcClockInterface $clock
    ) {
    }

    /**
     * Build the document as the engine answers now
     *
     * @return DocumentShape
     * @throws \Magento\Framework\Exception\NoSuchEntityException When a menu was removed while it was read
     * @throws \InvalidArgumentException When the editor's route is not one the module's pages list
     */
    public function build(): array
    {
        $now = $this->clock->now()->format(self::INSTANT);
        $menus = $this->menus->getList();
        $switches = $this->schedule->upcoming($now, PHP_INT_MAX);
        $stores = $this->storeViews->all();
        $defaultStoreId = $this->storeViews->defaultId();
        $mayChange = $this->authorization->isAllowed(AdminResources::MENUS);
        $names = [];
        foreach ($menus as $menu) {
            $names[$menu->getId()] = $menu->getName();
        }
        $next = $this->nextOfEach($switches);

        return [
            'menus' => array_map(
                fn (MenuInterface $menu): array => $this->rows->row(
                    $menu,
                    $stores,
                    $defaultStoreId,
                    $now,
                    $next[$menu->getId()] ?? null,
                    $mayChange
                ),
                $menus
            ),
            'headers' => $this->headers->of($stores, $names),
            'upcoming' => array_map(
                fn (SwitchInterface $switch): array => [
                    'menu' => ['id' => $switch->getMenuId(), 'name' => $names[$switch->getMenuId()] ?? ''],
                ] + $this->switches->of($switch),
                array_slice($switches, 0, self::COMING_UP)
            ),
            'seeds' => $this->seeds(),
            'may' => ['change' => $mayChange],
            'editor' => $this->routes->url(EditorPage::ROUTE),
            'import' => ['maxBytes' => MenuImportInterface::MAX_BYTES],
        ];
    }

    /**
     * The first switch of each menu among switches soonest first
     *
     * @param list<SwitchInterface> $switches
     * @return array<int, SwitchInterface> Keyed by menu id
     */
    private function nextOfEach(array $switches): array
    {
        $next = [];
        foreach ($switches as $switch) {
            $next[$switch->getMenuId()] ??= $switch;
        }

        return $next;
    }

    /**
     * The registered seeds in their order, the first recommended
     *
     * @return list<SeedShape>
     */
    private function seeds(): array
    {
        $seeds = $this->seeds->all();

        return array_map(
            static fn (MenuSeedInterface $seed, int $index): array => [
                'code' => $seed->getCode(),
                'label' => $seed->getLabel(),
                'recommended' => $index === 0,
            ],
            $seeds,
            array_keys($seeds)
        );
    }
}
