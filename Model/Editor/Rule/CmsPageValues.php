<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CmsPages;

/**
 * The CMS page a visit is to: one of the shop's CMS pages, by its identifier
 */
class CmsPageValues implements RuleValuesInterface
{
    /**
     * @param CmsPages $pages
     */
    public function __construct(private readonly CmsPages $pages)
    {
    }

    /**
     * @inheritDoc
     */
    public function describe(): array
    {
        return ['valueType' => 'select', 'options' => $this->pages->all()];
    }
}
