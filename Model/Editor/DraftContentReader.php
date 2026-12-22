<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuDesignReaderInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuPlacementFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;

/**
 * Reads what the editor sends of a draft — the printed tree, the Design and the placement — into one draft content
 *
 * The one reading of a draft from the editor, shared by a save and a preview, so both refuse the same draft with the
 * same path. Holds no rule of its own: the tree is read through the engine's parser and the Design through the
 * engine's reader, at the path `design` of the body, and each refuses with the path of the fault.
 *
 * The placement is only read here, never checked. Its refusals belong to the engine's save of a draft, which a
 * preview never calls and which a preview does not need, since it draws no placement; a refused placement therefore
 * reaches a save as the engine's refusal and never reaches a preview at all.
 */
class DraftContentReader
{
    private const DESIGN = 'design';

    /**
     * @param DraftContentFactoryInterface $contents
     * @param TreeParserInterface $parser
     * @param MenuDesignReaderInterface $designs
     * @param MenuPlacementFactoryInterface $placements
     */
    public function __construct(
        private readonly DraftContentFactoryInterface $contents,
        private readonly TreeParserInterface $parser,
        private readonly MenuDesignReaderInterface $designs,
        private readonly MenuPlacementFactoryInterface $placements
    ) {
    }

    /**
     * Read a draft the editor sent
     *
     * @param string $tree The tree in the stored form the engine prints and reads
     * @param array<array-key, mixed> $design The Design in the stored form the engine reads
     * @param array{place: string, storeIds: list<int>} $placement Where the menu is shown, and its store views
     * @return DraftContentInterface
     * @throws InvalidTreeException When the engine refuses the tree, naming the place of the fault
     * @throws InvalidDesignException When the engine refuses the Design, naming the path of the value
     */
    public function read(string $tree, array $design, array $placement): DraftContentInterface
    {
        return $this->contents->create(
            $this->parser->parse($tree),
            $this->designs->read($design, self::DESIGN),
            $this->placements->create($placement['place'], $placement['storeIds'])
        );
    }
}
