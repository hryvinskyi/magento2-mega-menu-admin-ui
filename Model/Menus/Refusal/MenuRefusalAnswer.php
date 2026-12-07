<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal;

use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;

/**
 * A menu the engine refuses: 422 `{"refused": the reason's code, "identifier": the identifier that is taken, or ""}`
 */
class MenuRefusalAnswer implements RefusalAnswerInterface
{
    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        if (!$failure instanceof MenuRefusedException) {
            return null;
        }

        return [
            'status' => self::REFUSED,
            'body' => ['refused' => $failure->getReason()->value, 'identifier' => $failure->getIdentifier()],
        ];
    }
}
