<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;

/**
 * The titles the regular menu has where a campaign's bar has its own
 *
 * An entry whose part gives its title the same way in both menus keeps the title it was written with, so a category
 * is not looked up again and an entry of a category group stands against itself.
 */
class UsualTitles
{
    private const CATEGORY_GROUP = 'cats';

    /** The fields of an item its title comes from */
    private const TITLED_BY = ['t' => null, 'link' => null];

    /**
     * @param PartNames $names
     */
    public function __construct(private readonly PartNames $names)
    {
    }

    /**
     * Set the entries of a campaign's bar against the regular menu
     *
     * @param WrittenMenuInterface $guest The campaign's menu as a visitor is given it
     * @param TreeInterface $campaign The regular menu with the campaign's changes laid over it
     * @param TreeInterface $regular
     * @param int $storeId
     * @return array<string, string> Entry key → the regular menu's title; an entry whose place the regular bar does
     *     not have is not in it
     */
    public function of(
        WrittenMenuInterface $guest,
        TreeInterface $campaign,
        TreeInterface $regular,
        int $storeId
    ): array {
        $bar = [];
        foreach ($regular->getParts() as $part) {
            $bar[$part->getId()] = $part;
        }
        $titles = [];
        foreach ($guest->getEntries() as $entry) {
            $part = $campaign->find($entry->getPartId());
            $usual = $bar[$entry->getPartId()] ?? null;
            if ($part === null || $usual === null) {
                continue;
            }
            if ($this->isTitledAlike($part, $usual)) {
                $titles[$entry->getKey()] = $entry->getTitle();
                continue;
            }
            $title = $usual->getKind() === self::CATEGORY_GROUP ? '' : $this->names->of($regular, $usual, $storeId);
            if ($title !== '') {
                $titles[$entry->getKey()] = $title;
            }
        }

        return $titles;
    }

    /**
     * Whether two states of one part get their titles from the same fields
     *
     * @param PartInterface $part
     * @param PartInterface $usual
     * @return bool
     */
    private function isTitledAlike(PartInterface $part, PartInterface $usual): bool
    {
        $now = $part->getValues()->toArray();
        $then = $usual->getValues()->toArray();

        return $part->getKind() === self::CATEGORY_GROUP
            ? $now == $then
            : array_intersect_key($now, self::TITLED_BY) == array_intersect_key($then, self::TITLED_BY);
    }
}
