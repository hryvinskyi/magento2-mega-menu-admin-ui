<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;

class HeaderState
{
    /**
     * Confirm that even an unchanged revision belongs to the current version.
     *
     * @param ClickVersionInterface $winner
     * @param ?WrittenHeadInterface $written
     * @param WrittenHeadInterface $scheduled
     * @param int $version
     * @return bool
     */
    public function live(
        ClickVersionInterface $winner,
        ?WrittenHeadInterface $written,
        WrittenHeadInterface $scheduled,
        int $version
    ): bool {
        return $this->matches($written, $scheduled)
            && $winner->current(
                $scheduled->getMenuId(),
                $scheduled->getStoreId(),
                $scheduled->getRevision()
            ) === $version;
    }

    /**
     * Compare the independently served fragments with the scheduled content.
     *
     * @param ?WrittenHeadInterface $written
     * @param WrittenHeadInterface $scheduled
     * @return bool
     */
    public function matches(?WrittenHeadInterface $written, WrittenHeadInterface $scheduled): bool
    {
        return $written !== null
            && $written->getRevision() === $scheduled->getRevision()
            && $written->getBarHash() === $scheduled->getBarHash()
            && $written->getSubmenusHash() === $scheduled->getSubmenusHash()
            && $written->getStylesHash() === $scheduled->getStylesHash();
    }

    /**
     * Prefer the requested menu, then the active header and finally a draft for this view.
     *
     * @param int $store
     * @param ?int $requested
     * @param array<int,int> $headers Store view to assigned menu
     * @param array<int,list<int>> $placements Menu to proposed stores
     * @return ?int
     */
    public function menu(int $store, ?int $requested, array $headers, array $placements): ?int
    {
        if ($requested !== null && isset($placements[$requested])) {
            return $requested;
        }
        if (isset($headers[$store])) {
            return $headers[$store];
        }
        foreach ($placements as $id => $stores) {
            if (in_array($store, $stores, true)) {
                return $id;
            }
        }

        return array_search([], $placements, true) ?: null;
    }
}
