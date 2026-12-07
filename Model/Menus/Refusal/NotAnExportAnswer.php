<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal;

use Hryvinskyi\MegaMenuApi\Api\Exception\NotAMenuExportException;

/**
 * A file that is not a menu export: 422 `{"refused": "not_export", "firstMember": the member the file starts with}`
 *
 * The member's name comes from the file, cut by the engine; the island prints it as text.
 */
class NotAnExportAnswer implements RefusalAnswerInterface
{
    public const NOT_EXPORT = 'not_export';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof NotAMenuExportException
            ? [
                'status' => self::REFUSED,
                'body' => ['refused' => self::NOT_EXPORT, 'firstMember' => $failure->getFirstMember()],
            ]
            : null;
    }
}
