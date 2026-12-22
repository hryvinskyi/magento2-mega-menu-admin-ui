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
 * A draft kept for the preview that has gone: 410 `{"refused": "expired_draft"}`
 *
 * Told apart from a menu that does not exist (404), because the screen can mend it: it keeps the draft for the
 * preview again and asks once more with the new token.
 */
class ExpiredDraftAnswer implements RefusalAnswerInterface
{
    public const EXPIRED_DRAFT = 'expired_draft';

    private const GONE = 410;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof ExpiredDraftException
            ? ['status' => self::GONE, 'body' => ['refused' => self::EXPIRED_DRAFT]]
            : null;
    }
}
