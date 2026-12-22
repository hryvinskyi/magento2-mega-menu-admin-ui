<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Config\MenuLoadingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

/**
 * The Design and the placement of a menu, as the draft holds them and as they are live
 *
 * The draft's Design is its stored form, as a save sends it back; where the draft places the menu is the menu's own
 * placement until a save changes it. What is live is the Design of the regular version the menu shows now and where
 * the menu is now, with its number, when it went live and who published it; a menu never published has nothing
 * live. A Design that leaves the loading of a panel's pictures or of the submenus to the shop stands for the shop's
 * own setting, which is read for a store view.
 *
 * @phpstan-type PlacementShape array{place: string, storeIds: list<int>}
 * @phpstan-type DesignShape array<string, string|bool|array<string, string>>
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type LiveShape array{
 *     design: DesignShape,
 *     placement: PlacementShape,
 *     number: int|null,
 *     liveFrom: MomentShape,
 *     savedBy: string
 * }
 */
class DesignAndPlacement
{
    /**
     * @param MenuVersionsInterface $versions
     * @param MenuLoadingInterface $loading
     * @param Moments $moments
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly MenuLoadingInterface $loading,
        private readonly Moments $moments
    ) {
    }

    /**
     * The Design a draft holds, as stored
     *
     * @param VersionInterface $draft
     * @return DesignShape
     * @throws \LogicException When the version is a campaign, which holds no Design
     */
    public function designOf(VersionInterface $draft): array
    {
        $design = $draft->getDesign()
            ?? throw new \LogicException(sprintf('Version %d holds no Design.', $draft->getId()));

        return $design->toArray();
    }

    /**
     * Where the draft places the menu once published
     *
     * @param VersionInterface $draft
     * @param MenuInterface $menu
     * @return PlacementShape
     */
    public function placementOf(VersionInterface $draft, MenuInterface $menu): array
    {
        return $this->placed($draft->getPlacement() ?? $menu);
    }

    /**
     * Where the regular menu and its campaigns are placed, including the interval before the minute job runs.
     *
     * @param VersionInterface $base
     * @param MenuInterface $menu
     * @return PlacementShape
     */
    public function effectivePlacement(VersionInterface $base, MenuInterface $menu): array
    {
        return $this->placed($base->getUnappliedPlacement() ?? $menu);
    }

    /**
     * The Design and the placement a menu shows now, and the version that shows them
     *
     * @param MenuInterface $menu
     * @return LiveShape|null Null for a menu never published
     */
    public function live(MenuInterface $menu): ?array
    {
        $regular = $this->versions->regularInEffect($menu->getId());
        if ($regular === null) {
            return null;
        }

        return [
            'design' => $this->designOf($regular),
            'placement' => $this->effectivePlacement($regular, $menu),
            'number' => $regular->getNumber(),
            'liveFrom' => $this->moments->of($regular->getLiveFrom() ?? $regular->getSavedAt()),
            'savedBy' => $regular->getSavedBy(),
        ];
    }

    /**
     * When the pictures of a panel load in a store view, unless a menu's Design says otherwise
     *
     * @param int $storeId
     * @return string
     */
    public function pictureLoading(int $storeId): string
    {
        return $this->loading->getPictures($storeId);
    }

    /**
     * When the submenus reach a visitor of a store view, unless a menu's Design says otherwise
     *
     * @param int $storeId
     * @return string
     */
    public function submenuLoading(int $storeId): string
    {
        return $this->loading->getSubmenus($storeId);
    }

    /**
     * Where a menu is now
     *
     * @param MenuInterface|MenuPlacementInterface $menu
     * @return PlacementShape
     */
    private function placed(MenuInterface|MenuPlacementInterface $menu): array
    {
        return ['place' => $menu->getPlace(), 'storeIds' => $menu->getStoreIds()];
    }
}
