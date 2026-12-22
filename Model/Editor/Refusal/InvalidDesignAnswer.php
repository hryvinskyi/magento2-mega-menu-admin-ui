<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;

/**
 * A Design the engine will not read: 422 `{"refused": "invalid_design", "path": the path of the refused value}`
 *
 * The path is the engine's, such as `design.hl`, so the screen can show the refusal at the field that edits that
 * value and keep the rest of the work on the screen.
 */
class InvalidDesignAnswer implements RefusalAnswerInterface
{
    public const INVALID_DESIGN = 'invalid_design';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof InvalidDesignException
            ? ['status' => self::REFUSED, 'body' => ['refused' => self::INVALID_DESIGN, 'path' => $failure->getPath()]]
            : null;
    }
}
