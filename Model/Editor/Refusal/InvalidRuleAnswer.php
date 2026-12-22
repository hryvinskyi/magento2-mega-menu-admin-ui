<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;

/**
 * A display rule that does not read as one about a visit: 422 `{"refused": "invalid_rule", "path": the place of the
 * fault in the rule}`
 *
 * The place is the engine's, such as `conditions[1].type`, so the screen can mark the condition that is wrong.
 */
class InvalidRuleAnswer implements RefusalAnswerInterface
{
    public const INVALID_RULE = 'invalid_rule';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof InvalidRuleException
            ? ['status' => self::REFUSED, 'body' => ['refused' => self::INVALID_RULE, 'path' => $failure->getPath()]]
            : null;
    }
}
