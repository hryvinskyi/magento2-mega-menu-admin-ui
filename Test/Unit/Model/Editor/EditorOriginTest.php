<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorOrigin;
use Magento\Framework\App\Request\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The origin of the page the admin has the editor open on: the scheme, the host and the port the browser used, which
 * is where the storefront's render tells the editor what a visitor did in it
 */
class EditorOriginTest extends TestCase
{
    /**
     * @return array<string, array{bool, string, string}>
     */
    public static function requests(): array
    {
        return [
            'a secure request on the scheme’s own port' => [true, 'admin.shop.test', 'https://admin.shop.test'],
            'a plain request on a port of its own' => [false, 'admin.shop.test:8080', 'http://admin.shop.test:8080'],
        ];
    }

    #[DataProvider('requests')]
    public function testItIsTheSchemeTheHostAndThePortTheBrowserAsked(bool $secure, string $host, string $origin): void
    {
        $request = $this->createStub(Http::class);
        $request->method('isSecure')->willReturn($secure);
        $request->method('getHttpHost')->willReturnCallback(
            static fn (bool $trimPort = true): string => $trimPort ? explode(':', $host)[0] : $host
        );

        self::assertSame($origin, (new EditorOrigin($request))->get());
    }
}
