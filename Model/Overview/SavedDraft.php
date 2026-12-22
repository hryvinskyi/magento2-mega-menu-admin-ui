<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedChanges;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\LinkedNames;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

/**
 * The saved draft of a menu, as what it would change once published
 *
 * The page puts the changes into words itself, and needs both trees for that: a change is told by the titles of what
 * it is about. A draft that changes nothing has nothing to tell, so its trees stay here.
 *
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-import-type LinkedShape from LinkedNames
 * @phpstan-import-type TreeChangeShape from DescribedChanges
 * @phpstan-import-type FieldChangeShape from DescribedChanges
 * @phpstan-type DraftShape array{
 *     saved: MomentShape,
 *     published: bool,
 *     placementChanged: bool,
 *     tree: string|null,
 *     linked: list<LinkedShape>,
 *     base: string|null,
 *     baseLinked: list<LinkedShape>,
 *     changes: list<TreeChangeShape>,
 *     design: list<FieldChangeShape>
 * }
 */
class SavedDraft
{
    /**
     * @param EditedVersions $edited
     * @param MenuVersionsInterface $versions
     * @param PublishingOutlookInterface $outlook
     * @param TreeParserInterface $parser
     * @param LinkedNames $names
     * @param Moments $moments
     */
    public function __construct(
        private readonly EditedVersions $edited,
        private readonly MenuVersionsInterface $versions,
        private readonly PublishingOutlookInterface $outlook,
        private readonly TreeParserInterface $parser,
        private readonly LinkedNames $names,
        private readonly Moments $moments
    ) {
    }

    /**
     * Describe the draft of a menu
     *
     * @param MenuInterface $menu
     * @param int $storeId The store view whose names the things it links to are told by
     * @return DraftShape `published`: whether the menu was ever published, so there is something to measure against
     */
    public function of(MenuInterface $menu, int $storeId): array
    {
        $open = $this->edited->open($menu, null);
        $changes = $open['changes'];
        $base = $open['fromTree'];
        $live = $this->versions->regularInEffect($menu->getId());
        $draft = $this->versions->draftOf($menu->getId());
        $moved = $live !== null && $this->outlook->movesMenu($live, $draft, $menu);
        $told = $base !== null && ($moved || $changes['tree'] !== [] || $changes['design'] !== []);

        return [
            'saved' => $this->moments->of($draft->getSavedAt()),
            'published' => $base !== null,
            'placementChanged' => $moved,
            'tree' => $told ? $this->parser->print($open['tree']) : null,
            'linked' => $told ? $this->names->of($open['tree'], [$storeId]) : [],
            'base' => $told ? $this->parser->print($base) : null,
            'baseLinked' => $told ? $this->names->of($base, [$storeId]) : [],
            'changes' => $changes['tree'],
            'design' => $changes['design'],
        ];
    }
}
