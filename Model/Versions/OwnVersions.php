<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The version a request about one menu's versions names, reached only through that menu
 *
 * A version of another menu is not found, so no page of one menu ends, deletes or restores a version of another;
 * and a request about a campaign reaches only a campaign, never the draft or a published version.
 */
class OwnVersions
{
    /**
     * @param MenuVersionsInterface $versions
     */
    public function __construct(private readonly MenuVersionsInterface $versions)
    {
    }

    /**
     * Get a version of a menu
     *
     * @param int $menuId
     * @param int $versionId
     * @return VersionInterface
     * @throws NoSuchEntityException When no version of the menu has the id
     */
    public function of(int $menuId, int $versionId): VersionInterface
    {
        $version = $this->versions->get($versionId);
        if ($version->getMenuId() !== $menuId) {
            throw new NoSuchEntityException(__('Menu %1 has no version %2.', $menuId, $versionId));
        }

        return $version;
    }

    /**
     * Get a campaign of a menu
     *
     * @param int $menuId
     * @param int $versionId
     * @return VersionInterface
     * @throws NoSuchEntityException When no campaign of the menu has the id
     */
    public function campaignOf(int $menuId, int $versionId): VersionInterface
    {
        $version = $this->of($menuId, $versionId);
        if ($version->getKind() !== VersionInterface::KIND_CAMPAIGN) {
            throw new NoSuchEntityException(__('Menu %1 has no campaign %2.', $menuId, $versionId));
        }

        return $version;
    }
}
