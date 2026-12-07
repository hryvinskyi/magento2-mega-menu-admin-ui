<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal;

use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidExportException;

/**
 * A menu export with a fault: 422 `{"refused": "invalid", "path": the place of the fault in the file}`
 */
class InvalidExportAnswer implements RefusalAnswerInterface
{
    public const INVALID = 'invalid';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof InvalidExportException
            ? ['status' => self::REFUSED, 'body' => ['refused' => self::INVALID, 'path' => $failure->getPath()]]
            : null;
    }
}
