<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Admin;

use Hryvinskyi\AdminUi\Api\Page\ModuleTabCountInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\OpenedReview;

/**
 * The number beside the Suggestions tab: what waits on the page the tab opens
 */
class SuggestionsTabCount implements ModuleTabCountInterface
{
    /**
     * @param OpenedReview $opened
     */
    public function __construct(private readonly OpenedReview $opened)
    {
    }

    /**
     * @inheritDoc
     */
    public function count(): int
    {
        return $this->opened->waiting();
    }
}
