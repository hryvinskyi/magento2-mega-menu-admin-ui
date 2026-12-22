<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

/**
 * Why the storefront leaves a top of the draft out of a bar
 */
enum LeftOutReason: string
{
    /**
     * The top's own display rule hides it from the visit
     */
    case Rule = 'rule';

    /**
     * The storefront has nothing to show for the top: what it leads to or holds is not shown in the store view, or
     * every part it holds is hidden
     */
    case NothingToShow = 'nothing_to_show';
}
