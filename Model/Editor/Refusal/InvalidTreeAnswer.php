<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;

/**
 * A tree the engine will not read: 422 `{"refused": "invalid_tree", "path": the place of the fault in the tree}`
 *
 * The place is the engine's, such as `kids[0].kids[2].ident`, so the screen can find the part it names and say
 * which field needs mending. A screen that saves by itself keeps the work on the screen and tries again with the
 * next change, which is why this refusal is told apart from a draft someone else has saved.
 */
class InvalidTreeAnswer implements RefusalAnswerInterface
{
    public const INVALID_TREE = 'invalid_tree';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof InvalidTreeException
            ? ['status' => self::REFUSED, 'body' => ['refused' => self::INVALID_TREE, 'path' => $failure->getPath()]]
            : null;
    }
}
