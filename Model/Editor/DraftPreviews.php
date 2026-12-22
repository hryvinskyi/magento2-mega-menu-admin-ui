<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;

/**
 * Keeping the draft on the editor's screen for the preview, without saving it
 *
 * The draft is read as a save reads it (DraftContentReader), so a tree or a Design a save would refuse is refused
 * here with the same path and nothing is kept. An accepted draft is handed to the engine's kept drafts, naming the
 * token the screen holds for the menu so that it is replaced, and the answer is the new token. Nothing is saved:
 * the draft, its revision and what a visitor sees stay as they were.
 */
class DraftPreviews
{
    /**
     * @param DraftContentReader $reader
     * @param KeptDraftsInterface $drafts
     */
    public function __construct(
        private readonly DraftContentReader $reader,
        private readonly KeptDraftsInterface $drafts
    ) {
    }

    /**
     * Keep a draft of a menu for the preview
     *
     * @param int $menuId
     * @param string $tree The tree in the stored form the engine prints and reads
     * @param array<array-key, mixed> $design The Design in the stored form the engine reads
     * @param array{place: string, storeIds: list<int>} $placement Where the menu is shown, and its store views
     * @param string|null $replacing The token the screen holds for this menu, if any
     * @return array{token: string} The token the preview asks for the draft by
     * @throws InvalidTreeException When the engine refuses the tree, naming the place of the fault
     * @throws InvalidDesignException When the engine refuses the Design, naming the path of the value
     */
    public function keep(int $menuId, string $tree, array $design, array $placement, ?string $replacing): array
    {
        return [
            'token' => $this->drafts->keep($menuId, $this->reader->read($tree, $design, $placement), $replacing),
        ];
    }
}
