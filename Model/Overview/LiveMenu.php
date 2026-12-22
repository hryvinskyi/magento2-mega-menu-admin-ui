<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;

/**
 * A menu as it is live at an instant in some of the store views it serves, with the content they share
 *
 * @phpstan-import-type ReadShape from GuestMenu
 * @phpstan-import-type PreviewShape from LivePreview
 * @phpstan-type SnapshotShape array{reads: array<int, ReadShape>, preview: PreviewShape}
 */
class LiveMenu
{
    /**
     * @param GuestMenu $guests
     * @param LivePreview $previews
     */
    public function __construct(private readonly GuestMenu $guests, private readonly LivePreview $previews)
    {
    }

    /**
     * Read the menu in the store views
     *
     * @param MenuInterface $menu
     * @param list<int> $storeIds
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return SnapshotShape|null Null when nothing is live then
     */
    public function at(MenuInterface $menu, array $storeIds, string $instant): ?array
    {
        $reads = [];
        foreach ($storeIds as $storeId) {
            $read = $this->guests->at($menu, $storeId, $instant);
            if ($read !== null) {
                $reads[$storeId] = $read;
            }
        }
        $preview = $this->previews->of($menu, $reads, $instant);

        return $preview === null ? null : ['reads' => $reads, 'preview' => $preview];
    }
}
