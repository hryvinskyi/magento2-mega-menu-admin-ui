<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The draft of one menu as the editor reads it: its tree in the stored form the engine prints, and the revision a
 * save of it must name
 *
 * The two travel together, read in one go, so the revision always belongs to the tree that came with it: read
 * apart, a save could carry a revision newer than the tree the person is editing and overwrite the change that
 * advanced it. The tree is the engine's own printed form, so whatever the editor does not edit travels back
 * unchanged.
 *
 * @phpstan-type DraftShape array{tree: string, revision: int}
 */
class DraftTree
{
    /**
     * @param MenuVersionsInterface $versions
     * @param TreeParserInterface $parser
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly TreeParserInterface $parser
    ) {
    }

    /**
     * Read a menu's draft
     *
     * @param int $menuId
     * @return DraftShape
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When the draft holds no tree at all, which nothing of the module writes
     */
    public function of(int $menuId): array
    {
        $draft = $this->versions->draftOf($menuId);
        $tree = $draft->getTree()
            ?? throw new LocalizedException(__('The draft of menu %1 holds no tree.', $menuId));

        return ['tree' => $this->parser->print($tree), 'revision' => $draft->getRevision()];
    }
}
