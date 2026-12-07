<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal;

use Magento\Framework\Exception\NoSuchEntityException;

/**
 * A menu that does not exist: 404 `{"error": "unknown_menu"}`
 */
class UnknownMenuAnswer implements RefusalAnswerInterface
{
    public const UNKNOWN_MENU = 'unknown_menu';

    private const NOT_FOUND = 404;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof NoSuchEntityException
            ? ['status' => self::NOT_FOUND, 'body' => ['error' => self::UNKNOWN_MENU]]
            : null;
    }
}
