<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus\Refusal;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\InvalidExportAnswer;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidExportException;
use Magento\Framework\Phrase;
use PHPUnit\Framework\TestCase;

/**
 * An export with a fault is refused to the page with the place of the fault in the file, and nothing the engine wrote
 * about it besides
 */
class InvalidExportAnswerTest extends TestCase
{
    public function testAnExportWithAFaultIsRefusedWithTheReasonAndThePlaceOfTheFault(): void
    {
        $refusal = new InvalidExportException(
            new Phrase('The badge holds more than 20 characters.'),
            'menus[0].regular.kids[2].badge'
        );

        self::assertSame(
            [
                'status' => 422,
                'body' => [
                    'refused' => 'invalid',
                    'reason' => 'The badge holds more than 20 characters.',
                    'path' => 'menus[0].regular.kids[2].badge',
                ],
            ],
            (new InvalidExportAnswer())->answer($refusal)
        );
    }
}
