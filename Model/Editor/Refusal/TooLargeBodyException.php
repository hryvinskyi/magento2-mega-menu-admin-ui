<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Magento\Framework\Exception\LocalizedException;

/**
 * A request of the editor carried a body larger than its endpoint reads; the body was not decoded
 */
class TooLargeBodyException extends LocalizedException
{
}
