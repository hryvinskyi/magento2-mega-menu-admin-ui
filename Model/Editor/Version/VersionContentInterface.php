<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Version;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DesignAndPlacement;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * What the editor shows for one kind of version it opens: the tree, the Design and the placement on the screen, and
 * the tree and the Design its changes are measured from
 *
 * Each kind of version the editor opens has its own; a kind with none is not opened.
 *
 * @phpstan-import-type DesignShape from DesignAndPlacement
 * @phpstan-import-type PlacementShape from DesignAndPlacement
 * @phpstan-type ContentShape array{
 *     tree: TreeInterface,
 *     campaignBase: VersionInterface,
 *     design: DesignShape,
 *     placement: PlacementShape,
 *     fromTree: TreeInterface|null,
 *     fromDesign: DesignShape|null
 * }
 */
interface VersionContentInterface
{
    /**
     * Read what the editor shows for a version of a menu
     *
     * @param VersionInterface $version
     * @param MenuInterface $menu The menu the version belongs to
     * @return ContentShape
     * @throws LocalizedException When the version holds nothing the editor can show
     */
    public function of(VersionInterface $version, MenuInterface $menu): array;
}
