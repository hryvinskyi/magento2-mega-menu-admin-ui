<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;

/**
 * A change of a campaign with dates by a role that may not publish: 403 `{"refused": "publish_not_allowed"}`
 *
 * The role reached the endpoint, since it may change menus; what it may not do is this change, so the screen can
 * say why rather than show a page it was never allowed to open.
 */
class PublishNotAllowedAnswer implements RefusalAnswerInterface
{
    public const PUBLISH_NOT_ALLOWED = 'publish_not_allowed';

    private const FORBIDDEN = 403;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof PublishNotAllowedException
            ? ['status' => self::FORBIDDEN, 'body' => ['refused' => self::PUBLISH_NOT_ALLOWED]]
            : null;
    }
}
