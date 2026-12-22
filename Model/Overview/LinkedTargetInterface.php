<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

/**
 * Why a store view does not show a thing of the shop a menu links to, for one kind of link
 *
 * @phpstan-type TargetShape array{state: 'off'|'absent'|'gone', name: string, switched: string}
 */
interface LinkedTargetInterface
{
    /** Someone switched the thing off, or one it stands under */
    public const OFF = 'off';

    /** The shop has the thing, but not in this store view */
    public const ABSENT = 'absent';

    /** The shop has no such thing any more */
    public const GONE = 'gone';

    /**
     * Find the thing and say what is wrong with it
     *
     * @param string $reference What the link names the thing by
     * @param int $storeId
     * @return TargetShape `name` is empty for a thing that is gone; `switched` names the thing whose switch hides
     *     this one: itself, or one it stands under
     */
    public function of(string $reference, int $storeId): array;
}
