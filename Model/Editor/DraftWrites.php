<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Saving the draft of one menu as the signed-in admin, against the revision the editor read it at
 *
 * Holds no rule of a tree: the tree is read back through the engine's parser, which refuses it with the place of
 * the fault before anything is stored, and the engine decides whether the revision is still the draft's. The
 * revision is always carried: the screen saves by itself, so a save that left it out would silently overwrite
 * whatever another admin had saved meanwhile.
 *
 * Saving a draft changes nothing a visitor sees — no menu is written for a store view and no cached page is thrown
 * away — so the answer is the revision alone, which the next save must name.
 */
class DraftWrites
{
    /**
     * @param VersionEditingInterface $versions
     * @param TreeParserInterface $parser
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly VersionEditingInterface $versions,
        private readonly TreeParserInterface $parser,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Save a menu's draft
     *
     * @param int $menuId
     * @param string $tree The tree in the stored form the engine prints and reads
     * @param int $revision The revision the editor read the draft at
     * @return array{revision: int} The revision the next save must name
     * @throws InvalidTreeException When the engine refuses the tree, naming the place of the fault
     * @throws StaleDraftException When the draft no longer holds the revision given; nothing is stored
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function save(int $menuId, string $tree, int $revision): array
    {
        $saved = $this->versions->saveDraft(
            $menuId,
            $this->parser->parse($tree),
            $this->admin->userName(),
            $revision
        );

        return ['revision' => $saved->getRevision()];
    }
}
