<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\NothingToPublishException;

/**
 * A draft that does not differ from the version in effect: 422 `{"refused": "nothing_to_publish"}`
 *
 * Nothing is wrong and nothing happened: what the person is looking at is already what visitors are given. The
 * screen says that in its own words, so the refusal reads as the reason it is rather than as a request that failed.
 */
class NothingToPublishAnswer implements RefusalAnswerInterface
{
    public const NOTHING_TO_PUBLISH = 'nothing_to_publish';

    private const REFUSED = 422;

    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        return $failure instanceof NothingToPublishException
            ? ['status' => self::REFUSED, 'body' => ['refused' => self::NOTHING_TO_PUBLISH]]
            : null;
    }
}
