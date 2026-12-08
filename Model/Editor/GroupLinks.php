<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\NewPartInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\CategoryGroupConversionInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The links a category group of a menu's draft becomes, as the screen puts them into the menu
 *
 * The part travels in the stored form the engine reads, with no identifier: the screen puts it in the group's place
 * and mints the identifiers the links get, so one part of the menu is changed in the one way the screen changes it
 * and the draft is saved as every other change is. Nothing is stored here.
 *
 * @phpstan-type PartShape array{k: string, values: array<string,mixed>|\stdClass, kids: list<mixed>}
 * @phpstan-type LinksShape array{part: PartShape}
 */
class GroupLinks
{
    /**
     * @param CategoryGroupConversionInterface $conversion
     */
    public function __construct(private readonly CategoryGroupConversionInterface $conversion)
    {
    }

    /**
     * The links a category group becomes, worked out for one store view
     *
     * @param int $menuId
     * @param string $partId
     * @param int $storeId
     * @return LinksShape
     * @throws NoSuchEntityException When the draft holds no category group of that identifier
     * @throws InvalidTreeException When the group stands where a block of links may not
     */
    public function of(int $menuId, string $partId, int $storeId): array
    {
        return ['part' => $this->shapeOf($this->conversion->linksOf($menuId, $partId, $storeId))];
    }

    /**
     * One part and everything inside it, as the screen reads it
     *
     * A part's fields are a record: with none of its own they travel as the empty object, since an empty PHP array
     * is printed as `[]`, a list, which the screen does not read as a record.
     *
     * @param NewPartInterface $part
     * @return PartShape
     */
    private function shapeOf(NewPartInterface $part): array
    {
        return [
            'k' => $part->getKind(),
            'values' => $part->getValues() === [] ? (object) [] : $part->getValues(),
            'kids' => array_map(fn (NewPartInterface $inside): array => $this->shapeOf($inside), $part->getParts()),
        ];
    }
}
