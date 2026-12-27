<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewDraftBody;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\TooLargeBodyException;
use Hryvinskyi\StorefrontPreviewAdminUi\Model\DraftBody;
use Magento\Framework\App\PlainTextRequestInterface;
use Magento\Framework\App\RequestInterface;
use PHPUnit\Framework\TestCase;

/**
 * The body of a draft sent for the preview is measured before it is decoded: up to 512 KB it is read, and a larger
 * one is refused unread as too large
 */
class PreviewDraftBodyTest extends TestCase
{
    private const BOUND = 512 * 1024;

    public function testABodyOf512KilobytesIsDecoded(): void
    {
        $decoded = ['tree' => 'the text'];
        $jsonBody = $this->createMock(JsonBodyInterface::class);
        $jsonBody->expects(self::once())->method('read')->willReturn($decoded);

        $body = new PreviewDraftBody(new DraftBody(), $jsonBody);

        self::assertSame($decoded, $body->read($this->request(self::BOUND)));
    }

    public function testABodyOneByteOver512KilobytesIsRefusedAsTooLargeWithoutBeingDecoded(): void
    {
        $jsonBody = $this->createMock(JsonBodyInterface::class);
        $jsonBody->expects(self::never())->method('read');

        $this->expectException(TooLargeBodyException::class);

        (new PreviewDraftBody(new DraftBody(), $jsonBody))->read($this->request(self::BOUND + 1));
    }

    /**
     * A request whose body has a length in bytes
     *
     * @param int $bytes
     * @return RequestInterface
     */
    private function request(int $bytes): RequestInterface
    {
        $request = $this->createMockForIntersectionOfInterfaces(
            [RequestInterface::class, PlainTextRequestInterface::class]
        );
        $request->method('getContent')->willReturn(str_repeat('a', $bytes));
        self::assertInstanceOf(RequestInterface::class, $request);

        return $request;
    }
}
