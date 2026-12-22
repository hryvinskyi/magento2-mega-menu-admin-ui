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
use Hryvinskyi\MegaMenuApi\Api\TreeChangesInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * A campaign as the editor shows it: the regular menu in effect with the campaign's changes laid over it, in that
 * menu's Design and where the menu is now, its changes measured against the regular menu alone
 *
 * A campaign keeps no tree, no Design and no placement of its own. A menu never published has no regular menu yet,
 * so its campaign is laid over the draft, the menu the campaign will meet once it is published. A campaign saved from
 * a tree is measured against that same ground, so what is saved is what the editor shows again.
 *
 * @phpstan-import-type ContentShape from VersionContentInterface
 */
class CampaignVersionContent implements VersionContentInterface
{
    /**
     * @param MenuVersionsInterface $versions
     * @param TreeChangesInterface $changes
     * @param DesignAndPlacement $designAndPlacement
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly TreeChangesInterface $changes,
        private readonly DesignAndPlacement $designAndPlacement
    ) {
    }

    /**
     * @inheritDoc
     */
    public function of(VersionInterface $version, MenuInterface $menu): array
    {
        $menuId = $menu->getId();
        $ground = $this->versions->regularInEffect($menuId) ?? $this->versions->draftOf($menuId);
        $tree = $ground->getTree()
            ?? throw new LocalizedException(__('Version %1 of menu %2 holds no tree.', $ground->getId(), $menuId));

        return [
            'tree' => $this->changes->apply($tree, $version->getChanges()),
            'campaignBase' => $ground,
            'design' => $this->designAndPlacement->designOf($ground),
            'placement' => $this->designAndPlacement->effectivePlacement($ground, $menu),
            'fromTree' => $tree,
            'fromDesign' => null,
        ];
    }
}
