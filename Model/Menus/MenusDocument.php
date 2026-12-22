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
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Index as SuggestionsPage;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Index as VersionsPage;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuImportInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuSeedsInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Everything the Menus page shows, as one document: the page draws from it when it opens, and every action on a
 * menu answers it again
 *
 * - `menus`: one row per menu, by name (MenuRows);
 * - `headers`: each store view with the menu its header shows (StoreHeaders);
 * - `upcoming`: the next switches across menus, soonest first, each with its menu (ComingUp);
 * - `seeds`: what a new menu can start from, in the order offered, the first recommended; a seed that copies takes
 *   any menu of `menus`;
 * - `may`: whether the admin may change menus;
 * - `editor`: the keyed address of the editor a row opens, to which the page appends the menu's `id`; null when the
 *   admin's role may not open the editor; `versions` and `suggestions` are those screens' addresses, likewise;
 * - `import`: the largest file an import reads, in bytes (`maxBytes`), so the page refuses a larger one before it
 *   reads or sends it.
 *
 * The engine answers each row on its own: what is live and the draft's distance from it per menu, the switches of
 * every menu in one call that also gives each row its next switch. A menu removed while the list is read is left
 * out of it.
 *
 * @phpstan-import-type RowShape from MenuRows
 * @phpstan-import-type HeaderShape from StoreHeaders
 * @phpstan-import-type StoreViewShape from StoreViews
 * @phpstan-import-type UpcomingShape from ComingUp
 * @phpstan-type SeedShape array{code: string, label: string, recommended: bool}
 * @phpstan-type DocumentShape array{
 *     menus: list<RowShape>,
 *     headers: list<HeaderShape>,
 *     upcoming: list<UpcomingShape>,
 *     seeds: list<SeedShape>,
 *     may: array{change: bool},
 *     editor: string|null,
 *     versions: string|null,
 *     suggestions: string|null,
 *     defaultStoreId: int,
 *     catalogue: list<array{id: int, count: int|null, leftOut: int|null}>,
 *     ai: bool,
 *     create: bool,
 *     import: array{maxBytes: int}
 * }
 */
class MenusDocument
{
    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param MenuRepositoryInterface $menus
     * @param ScheduleInterface $schedule
     * @param MenuRows $rows
     * @param StoreHeaders $headers
     * @param MenuSeedsInterface $seeds
     * @param ComingUp $comingUp
     * @param StoreViews $storeViews
     * @param AuthorizationInterface $authorization
     * @param AdminRoutesInterface $routes The screens the module's pages open, each with the permission that opens it
     * @param UtcClockInterface $clock
     * @param StarterCatalogue $catalogue
     * @param MenuStarter $starter
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly ScheduleInterface $schedule,
        private readonly MenuRows $rows,
        private readonly StoreHeaders $headers,
        private readonly MenuSeedsInterface $seeds,
        private readonly ComingUp $comingUp,
        private readonly StoreViews $storeViews,
        private readonly AuthorizationInterface $authorization,
        private readonly AdminRoutesInterface $routes,
        private readonly UtcClockInterface $clock,
        private readonly StarterCatalogue $catalogue,
        private readonly MenuStarter $starter
    ) {
    }

    /**
     * Build the document as the engine answers now
     *
     * @return DocumentShape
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
        $headers = $this->headers->of($stores, $names);
        $rows = $this->rows($menus, $switches, $stores, $headers, $defaultStoreId, $now, $mayChange);

        return [
            'menus' => $rows,
            'headers' => $headers,
            'upcoming' => $this->comingUp->of($switches, $rows, $headers),
            'seeds' => $this->seeds(),
            'may' => ['change' => $mayChange],
            'editor' => $this->routes->url(EditorPage::ROUTE),
            'versions' => $this->routes->url(VersionsPage::ROUTE),
            'suggestions' => $this->routes->url(SuggestionsPage::ROUTE),
            'defaultStoreId' => $defaultStoreId,
            'catalogue' => $mayChange ? $this->catalogue->counts(array_keys($stores)) : [],
            'ai' => $mayChange && $this->starter->canAsk(),
            'create' => false,
            'import' => ['maxBytes' => MenuImportInterface::MAX_BYTES],
        ];
    }

    /**
     * The row of each menu, by name
     *
     * @param list<MenuInterface> $menus
     * @param list<SwitchInterface> $switches Soonest first
     * @param array<int,StoreViewShape> $stores
     * @param list<HeaderShape> $headers
     * @param int $defaultStoreId
     * @param string $now
     * @param bool $mayChange
     * @return list<RowShape>
     */
    private function rows(
        array $menus,
        array $switches,
        array $stores,
        array $headers,
        int $defaultStoreId,
        string $now,
        bool $mayChange
    ): array {
        $next = $this->nextOfEach($switches);
        $byStore = array_column($headers, null, 'id');
        $rows = [];
        foreach ($menus as $menu) {
            try {
                $rows[] = $this->rows->row(
                    $menu,
                    $stores,
                    $byStore,
                    $defaultStoreId,
                    $now,
                    $next[$menu->getId()] ?? null,
                    $mayChange
                );
            } catch (NoSuchEntityException) {
                continue;
            }
        }

        return $rows;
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
