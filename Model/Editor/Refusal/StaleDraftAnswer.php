<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;

/**
 * A draft someone else has saved: 409 `{"refused": "stale_draft"}`
 *
 * Its own status and its own code, apart from every other refusal, because a screen that saves by itself must stop
 * saving on this one: nothing it can send will be accepted until the menu is read again. The answer carries no
 * revision of the stored draft, since this release offers no way to save over the other person's work.
 */
class StaleDraftAnswer implements RefusalAnswerInterface
{
    public const STALE_DRAFT = 'stale_draft';

    private const CHANGED_UNDER_THEM = 409;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof StaleDraftException
            ? ['status' => self::CHANGED_UNDER_THEM, 'body' => ['refused' => self::STALE_DRAFT]]
            : null;
    }
}
