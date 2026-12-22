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
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * The draft as the editor shows it: its own tree, its own Design and where it places the menu, measured against the
 * regular version the menu shows now
 *
 * A menu never published has nothing to measure the draft against.
 *
 * @phpstan-import-type ContentShape from VersionContentInterface
 */
class DraftVersionContent implements VersionContentInterface
{
    /**
     * @param MenuVersionsInterface $versions
     * @param DesignAndPlacement $designAndPlacement
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly DesignAndPlacement $designAndPlacement
    ) {
    }

    /**
     * @inheritDoc
     */
    public function of(VersionInterface $version, MenuInterface $menu): array
    {
        $tree = $version->getTree()
            ?? throw new LocalizedException(__('The draft of menu %1 holds no tree.', $menu->getId()));
        $regular = $this->versions->regularInEffect($menu->getId());

        return [
            'tree' => $tree,
            'campaignBase' => $regular ?? $version,
            'design' => $this->designAndPlacement->designOf($version),
            'placement' => $this->designAndPlacement->placementOf($version, $menu),
            'fromTree' => $regular?->getTree(),
            'fromDesign' => $regular === null ? null : $this->designAndPlacement->designOf($regular),
        ];
    }
}
