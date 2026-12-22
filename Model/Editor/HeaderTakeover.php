<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * What publishing a menu would change about the headers of the shop's store views, in the words a screen needs
 *
 * One entry for each store view whose header would change hands, each naming the menu that shows in that header
 * now and therefore loses it. Nobody loses a header that shows the theme's own menu, and a header that shows this
 * very menu already does not change hands: only another menu is named, so that nobody learns after the fact that
 * their publish took a header from somewhere else.
 *
 * Which headers a publish takes is the engine's answer, asked for rather than worked out again here. A header
 * always names a menu the shop has, so the menu that holds one is read without a second thought.
 *
 * @phpstan-type TakeoverShape array{storeId: int, heldBy: array{id: int, name: string}|null}
 */
class HeaderTakeover
{
    /**
     * @param PublishingOutlookInterface $outlook
     * @param HeaderPlacementInterface $headers
     * @param MenuRepositoryInterface $menus
     */
    public function __construct(
        private readonly PublishingOutlookInterface $outlook,
        private readonly HeaderPlacementInterface $headers,
        private readonly MenuRepositoryInterface $menus
    ) {
    }

    /**
     * The headers publishing a menu would take, with the menu each is held by now
     *
     * @param int $menuId
     * @return list<TakeoverShape>
     * @throws NoSuchEntityException When no menu has the id
     */
    public function of(int $menuId): array
    {
        $taken = [];
        foreach ($this->outlook->headersTakenBy($menuId) as $storeId) {
            $taken[] = ['storeId' => $storeId, 'heldBy' => $this->heldBy($storeId, $menuId)];
        }

        return $taken;
    }

    /**
     * The menu that holds the header of a store view, or null when no menu other than the one given holds it
     *
     * @param int $storeId
     * @param int $menuId The menu that would take the header
     * @return array{id: int, name: string}|null
     * @throws NoSuchEntityException When the menu that holds the header was removed while it was read
     */
    public function heldBy(int $storeId, int $menuId): ?array
    {
        $holder = $this->headers->menuIdOf($storeId);
        if ($holder === null || $holder === $menuId) {
            return null;
        }

        return ['id' => $holder, 'name' => $this->menus->get($holder)->getName()];
    }
}
