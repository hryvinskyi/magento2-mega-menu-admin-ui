<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonAnswerInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Session\SessionManagerInterface;
use PHPUnit\Framework\TestCase;

/**
 * An endpoint of the module's pages holds up none of the others: the editor sends a preview, a save, the checks and
 * a count at nearly the same moment, and each request of one admin waits for the session the others hold
 */
class MenuAnswerTest extends TestCase
{
    public function testTheAdminsSessionIsLetGoBeforeTheWorkStarts(): void
    {
        $order = [];
        $session = $this->createStub(SessionManagerInterface::class);
        $session->method('writeClose')->willReturnCallback(static function () use (&$order): void {
            $order[] = 'session let go';
        });
        $answers = $this->createStub(JsonAnswerInterface::class);
        $answers->method('answer')->willReturnCallback(function (string $endpoint, callable $work): Json {
            $work();

            return $this->createStub(Json::class);
        });

        $work = static function () use (&$order): array {
            $order[] = 'work';

            return [];
        };
        (new MenuAnswer($answers, $session, []))->answer('editor/previewDraft', $work);

        self::assertSame(['session let go', 'work'], $order);
    }
}
