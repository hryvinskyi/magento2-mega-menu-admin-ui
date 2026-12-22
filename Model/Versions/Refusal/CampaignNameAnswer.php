<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\MenuRefusal;
use Magento\Framework\Exception\InputException;

class CampaignNameAnswer implements RefusalAnswerInterface
{
    /**
     * @inheritDoc
     */
    public function answer(\Throwable $failure): ?array
    {
        $cause = $failure instanceof InputException ? $failure->getPrevious() : null;
        if (!$cause instanceof MenuRefusedException || $cause->getReason() !== MenuRefusal::NameTooLong) {
            return null;
        }

        return ['status' => 422, 'body' => ['refused' => $cause->getReason()->value, 'path' => 'name']];
    }
}
