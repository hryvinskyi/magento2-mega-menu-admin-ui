<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;

/**
 * A placement the editor's save carried and the engine refused: 422 `{"refused": "invalid_placement", "path": the
 * path of the refused value}`
 *
 * The path is the engine's, `placement.place` or `placement.stores`, so the screen can show the refusal at the
 * control that edits that value. It answers only the editor's refused placement: a menu the engine refuses on the
 * menus page is answered there with its own reason.
 */
class InvalidPlacementAnswer implements RefusalAnswerInterface
{
    public const INVALID_PLACEMENT = 'invalid_placement';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof RefusedPlacementException
            ? [
                'status' => self::REFUSED,
                'body' => ['refused' => self::INVALID_PLACEMENT, 'path' => $failure->getPath()],
            ]
            : null;
    }
}
