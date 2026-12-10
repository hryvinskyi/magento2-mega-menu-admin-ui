<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPublishing;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingInterface;
use PHPUnit\Framework\TestCase;

/**
 * Publishing from the editor asks the engine once, for the menu the address names, recorded against the admin
 * signed in, and answers the number the new live version got
 *
 * Who published it is read from the session and never from anything the browser sent, as every change of a menu is.
 */
class DraftPublishingTest extends TestCase
{
    private const MENU = 7;

    public function testTheMenuIsPublishedOnceAsTheSignedInAdminAndTheNewVersionsNumberIsAnswered(): void
    {
        $publishing = $this->createMock(PublishingInterface::class);
        $publishing->expects(self::once())->method('publish')
            ->with(self::MENU, 'anna')
            ->willReturn($this->version(4));

        $answer = $this->publishing($publishing)->publish(self::MENU);

        self::assertSame(['version' => 4], $answer);
    }

    /**
     * Publishing from the editor over the engine a test gives it, as the admin "anna"
     *
     * @param PublishingInterface $publishing
     * @return DraftPublishing
     */
    private function publishing(PublishingInterface $publishing): DraftPublishing
    {
        $admin = $this->createStub(SignedInAdmin::class);
        $admin->method('userName')->willReturn('anna');

        return new DraftPublishing($publishing, $admin);
    }

    /**
     * The version the engine answers a publish with
     *
     * @param int $number
     * @return VersionInterface
     */
    private function version(int $number): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getNumber')->willReturn($number);

        return $version;
    }
}
