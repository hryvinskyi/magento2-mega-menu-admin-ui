<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\VersionRefusedException;

/**
 * A change of a menu's versions the engine refused: 422 `{"refused": <the reason's code>}` — a campaign ended that
 * does not run now, or a version made the draft that was never published
 *
 * The reasons are a closed set with stable codes, so the screen words each one; nothing happened, and the request
 * did not fail.
 */
class VersionRefusedAnswer implements RefusalAnswerInterface
{
    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof VersionRefusedException
            ? ['status' => self::REFUSED, 'body' => ['refused' => $failure->getReason()->value]]
            : null;
    }
}
