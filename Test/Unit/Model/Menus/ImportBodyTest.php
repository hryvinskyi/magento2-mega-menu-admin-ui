<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\ImportBody;
use Hryvinskyi\MegaMenuApi\Api\MenuImportInterface;
use Magento\Framework\App\PlainTextRequestInterface;
use Magento\Framework\App\RequestInterface;
use PHPUnit\Framework\TestCase;

/**
 * A body that carries a file to import is measured before it is decoded: one as large as a file within the import's
 * limit can be once the browser has escaped it into JSON is read, and a larger one is refused unread
 */
class ImportBodyTest extends TestCase
{
    public function testABodyAsLargeAsTheBoundIsDecoded(): void
    {
        $decoded = ['file' => 'the text'];
        $jsonBody = $this->createMock(JsonBodyInterface::class);
        $jsonBody->expects(self::once())->method('read')->willReturn($decoded);

        self::assertSame($decoded, (new ImportBody($jsonBody))->read($this->request(ImportBody::MAX_BODY_BYTES)));
    }

    public function testABodyOneByteOverTheBoundIsRefusedWithoutBeingDecoded(): void
    {
        $jsonBody = $this->createMock(JsonBodyInterface::class);
        $jsonBody->expects(self::never())->method('read');

        try {
            (new ImportBody($jsonBody))->read($this->request(ImportBody::MAX_BODY_BYTES + 1));
            self::fail('A body over the bound is read.');
        } catch (InvalidWizardRequestException $refusal) {
            self::assertSame(InvalidWizardRequestException::REASON_BODY, $refusal->getReason());
        }
    }

    public function testTheBoundLeavesRoomForAFileWithinTheLimitEscapedIntoJson(): void
    {
        $worst = str_repeat('"', MenuImportInterface::MAX_BYTES);

        self::assertLessThanOrEqual(
            ImportBody::MAX_BODY_BYTES,
            strlen((string) json_encode(['file' => $worst, 'choices' => []], JSON_THROW_ON_ERROR))
        );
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
