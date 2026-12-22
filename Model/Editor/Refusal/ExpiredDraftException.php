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
 * A request of the editor named a draft kept for the preview that is no longer kept: its token expired, was
 * replaced by a newer preview, or was never written for the menu
 */
class ExpiredDraftException extends LocalizedException
{
}
