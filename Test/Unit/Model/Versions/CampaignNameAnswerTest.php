<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\CampaignNameAnswer;
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\MenuRefusal;
use Magento\Framework\Exception\InputException;
use PHPUnit\Framework\TestCase;

class CampaignNameAnswerTest extends TestCase
{
    public function testOnlyTheWrappedLengthRefusalNamesTheCampaignField(): void
    {
        $answer = new CampaignNameAnswer();
        $cause = new MenuRefusedException(__('Private detail'), MenuRefusal::NameTooLong);

        self::assertSame(
            ['status' => 422, 'body' => ['refused' => 'name_too_long', 'path' => 'name']],
            $answer->answer(new InputException(__('Internal detail'), $cause))
        );
        self::assertNull($answer->answer(new InputException(__('Invalid period'))));
        self::assertNull($answer->answer($cause));
    }
}
