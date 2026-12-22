<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Admin;

use Hryvinskyi\AdminUi\Api\Page\PagePhrasesInterface;

/**
 * What every page that measures a menu's bar says beside the width when the theme's font was not there to measure with
 */
class MeasuredBarPhrases implements PagePhrasesInterface
{
    /**
     * @inheritDoc
     */
    public function getPhrases(): array
    {
        return [
            'bar.estimated' => (string)__('The theme’s font did not load, so the bar’s width is an estimate.'),
        ];
    }
}
