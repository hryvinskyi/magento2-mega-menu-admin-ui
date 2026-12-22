<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal;

use Magento\Framework\Exception\LocalizedException;

/**
 * A change of a campaign with dates, asked by a role that may change menus but may not publish them
 */
class PublishNotAllowedException extends LocalizedException
{
}
