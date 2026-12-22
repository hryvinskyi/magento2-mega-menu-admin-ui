<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StoreSelection;
use Magento\Framework\App\RequestInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class StoreSelectionTest extends TestCase
{
    /** @return array<string, array{mixed, int|null}> */
    public static function choices(): array
    {
        return [
            'integer parameter' => [1, 1],
            'admin scope' => ['0', null],
            'fraction beginning with a served id' => ['1.5', null],
            'list parameter' => [['1'], null],
        ];
    }

    #[DataProvider('choices')]
    public function testOnlyAWholeStoreViewIdCanOverrideTheDefault(mixed $value, ?int $expected): void
    {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnMap([['store', null, $value]]);

        self::assertSame($expected, (new StoreSelection($request))->among([4, 1, 0]));
    }
}
