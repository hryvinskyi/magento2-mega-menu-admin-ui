<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\PublishRefusedException;

/**
 * A publish the engine refused: 422 `{"refused": <the reason's code>}` — a time that is not after now, or a draft
 * that makes no change
 *
 * The reasons are a closed set with stable codes, so the screen words each one; nothing was published, and the
 * request did not fail.
 */
class PublishRefusedAnswer implements RefusalAnswerInterface
{
    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof PublishRefusedException
            ? ['status' => self::REFUSED, 'body' => ['refused' => $failure->getReason()->value]]
            : null;
    }
}
