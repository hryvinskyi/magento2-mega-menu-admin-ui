<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Product\ProductGlimpseInterface;
use Hryvinskyi\MegaMenuApi\Api\Product\ProductsRightNowInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * What a products block of a menu would show today, as the editor's screen draws it: the products the engine chooses,
 * best first, each with its name, its address and its picture where it has one, and the reason when the engine could
 * not ask the source at all
 *
 * The engine chooses; the screen only shows its answer, so a block looks in the editor as it will on the storefront.
 *
 * @phpstan-type ProductShape array{id: int, name: string, url: string, imageUrl: string|null}
 * @phpstan-type RightNowShape array{products: list<ProductShape>, refusal: string|null}
 */
class RightNowProducts
{
    /**
     * @param ProductsRightNowInterface $products
     */
    public function __construct(private readonly ProductsRightNowInterface $products)
    {
    }

    /**
     * Get the products a block would show today
     *
     * @param int $menuId
     * @param int $storeId
     * @param string $source
     * @param int|null $categoryId Null for the whole catalogue of the store view
     * @param int $count
     * @return RightNowShape
     * @throws NoSuchEntityException When the menu has no draft
     */
    public function of(int $menuId, int $storeId, string $source, ?int $categoryId, int $count): array
    {
        $answer = $this->products->of($menuId, $storeId, $source, $categoryId, $count);

        return [
            'products' => array_map(
                static fn (ProductGlimpseInterface $product): array => [
                    'id' => $product->getId(),
                    'name' => $product->getName(),
                    'url' => $product->getUrl(),
                    'imageUrl' => $product->getImageUrl(),
                ],
                $answer->getProducts()
            ),
            'refusal' => $answer->getRefusal()?->value,
        ];
    }
}
