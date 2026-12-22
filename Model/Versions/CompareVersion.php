<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuDesignReaderInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

/**
 * Compare the version the editor opens with the regular menu in effect, even during a campaign
 *
 * A campaign of a menu never published is laid over the draft, so it is compared with the draft. That draft itself has
 * nothing to be compared with.
 *
 * @phpstan-import-type Addresses from ComparisonPreviews
 */
class CompareVersion
{
    /**
     * @param MenuRepositoryInterface $menus
     * @param MenuVersionsInterface $versions
     * @param EditedVersions $edited
     * @param MenuDesignReaderInterface $designs
     * @param DraftContentFactoryInterface $contents
     * @param VersionStoreView $stores
     * @param ShopTime $times
     * @param ComparisonPreviews $previews
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly MenuVersionsInterface $versions,
        private readonly EditedVersions $edited,
        private readonly MenuDesignReaderInterface $designs,
        private readonly DraftContentFactoryInterface $contents,
        private readonly VersionStoreView $stores,
        private readonly ShopTime $times,
        private readonly ComparisonPreviews $previews
    ) {
    }

    /**
     * Build both preview addresses for the selected store view.
     *
     * @param int $menuId
     * @param int $versionId
     * @return Addresses
     */
    public function of(int $menuId, int $versionId): array
    {
        $menu = $this->menus->get($menuId);
        $selected = $this->edited->open($menu, $versionId);
        $regular = $this->versions->regularInEffect($menuId) ?? $this->draftUnder($menuId, $versionId);
        $tree = $regular?->getTree();
        $design = $regular?->getDesign();
        if ($tree === null || $design === null) {
            return ComparisonPreviews::UNAVAILABLE;
        }

        return $this->previews->of(
            $menuId,
            $this->stores->of($menu)['storeId'],
            $this->times->dayOf($selected['version']['startsAt']['at'] ?? null),
            $this->contents->create($tree, $design),
            $this->contents->create($selected['tree'], $this->designs->read($selected['design']))
        );
    }

    /**
     * Get the draft a campaign of a menu never published is laid over
     *
     * @param int $menuId
     * @param int $versionId
     * @return VersionInterface|null Null when the version is that draft
     */
    private function draftUnder(int $menuId, int $versionId): ?VersionInterface
    {
        $draft = $this->versions->draftOf($menuId);

        return $draft->getId() === $versionId ? null : $draft;
    }
}
