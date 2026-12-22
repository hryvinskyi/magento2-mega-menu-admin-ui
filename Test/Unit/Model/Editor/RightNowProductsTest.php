<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\RightNowProducts;
use Hryvinskyi\MegaMenuApi\Api\Data\Product\ProductGlimpseInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Product\RightNowInterface;
use Hryvinskyi\MegaMenuApi\Api\Product\ProductsRightNowInterface;
use PHPUnit\Framework\TestCase;

/**
 * What a products block would show today, as the editor's screen reads it: the products the engine chose for the
 * menu, the store view, the source, the category and the count asked for, best first, each with what tells it apart
 */
class RightNowProductsTest extends TestCase
{
    public function testTheProductsTheEngineChoosesForWhatWasAskedAreCarriedBestFirstAPictureOnlyWhereThereIsOne(): void
    {
        $products = $this->createStub(ProductsRightNowInterface::class);
        $products->method('of')->willReturnCallback(
            function (int $menuId, int $storeId, string $source, ?int $categoryId, int $count): RightNowInterface {
                $answer = $this->createStub(RightNowInterface::class);
                $answer->method('getProducts')->willReturn(
                    [$menuId, $storeId, $source, $categoryId, $count] === [7, 3, 'best', 12, 2]
                        ? [
                            $this->product(41, 'Tote', 'https://shop.test/tote.html', 'https://shop.test/m/tote.jpg'),
                            $this->product(42, 'Clutch', 'https://shop.test/clutch.html', null),
                        ]
                        : []
                );

                return $answer;
            }
        );

        self::assertSame(
            [
                'products' => [
                    [
                        'id' => 41,
                        'name' => 'Tote',
                        'url' => 'https://shop.test/tote.html',
                        'imageUrl' => 'https://shop.test/m/tote.jpg',
                    ],
                    ['id' => 42, 'name' => 'Clutch', 'url' => 'https://shop.test/clutch.html', 'imageUrl' => null],
                ],
                'refusal' => null,
            ],
            (new RightNowProducts($products))->of(7, 3, 'best', 12, 2)
        );
    }

    /**
     * @param int $id
     * @param string $name
     * @param string $url
     * @param string|null $imageUrl
     * @return ProductGlimpseInterface
     */
    private function product(int $id, string $name, string $url, ?string $imageUrl): ProductGlimpseInterface
    {
        $product = $this->createStub(ProductGlimpseInterface::class);
        $product->method('getId')->willReturn($id);
        $product->method('getName')->willReturn($name);
        $product->method('getUrl')->willReturn($url);
        $product->method('getImageUrl')->willReturn($imageUrl);

        return $product;
    }
}
