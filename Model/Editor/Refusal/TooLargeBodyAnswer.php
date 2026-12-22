<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;

/**
 * A body larger than the endpoint reads: 413 `{"refused": "too_large"}`
 *
 * Told apart from a body that does not hold (400), because sending the same draft again cannot help: the screen says
 * the draft is too large to preview instead of trying again.
 */
class TooLargeBodyAnswer implements RefusalAnswerInterface
{
    public const TOO_LARGE = 'too_large';

    private const REFUSED = 413;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof TooLargeBodyException
            ? ['status' => self::REFUSED, 'body' => ['refused' => self::TOO_LARGE]]
            : null;
    }
}
