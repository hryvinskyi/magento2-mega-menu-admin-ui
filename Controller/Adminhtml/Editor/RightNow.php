<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\RightNowProducts;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers what a products block of the menu its address names would show today: in, `{"storeId", "source",
 * "categoryId", "count"}`; out, `{"products": [{"id", "name", "url", "imageUrl"}], "refusal"}` — the products the
 * engine chooses, best first, and the reason when it could not ask the source, with no products (see MenuAnswer for
 * a refusal of the request itself)
 *
 * Seeing the module is enough to ask; nothing is saved.
 */
class RightNow extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/rightNow';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param RightNowProducts $products
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly RightNowProducts $products,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the store view, the source, the category and the count from the body, and
     * answer the products
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.right_now', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->products->of(
                $this->requests->menuId($request),
                $this->requests->storeId($body),
                $this->requests->source($body),
                $this->requests->categoryId($body),
                $this->requests->productCount($body)
            );
        });
    }
}
