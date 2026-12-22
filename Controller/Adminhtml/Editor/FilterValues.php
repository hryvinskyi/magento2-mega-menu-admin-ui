<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorFilterValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Reads the filter values for one attribute and category in the selected store view.
 */
class FilterValues extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;
    public const ROUTE = 'hryvinskyi_mega_menu/editor/filterValues';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param EditorFilterValues $values
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly EditorFilterValues $values,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Answer the current labels and counts in option order.
     *
     * @return Json
     */
    public function execute(): Json
    {
        $request = $this->getRequest();

        return $this->answer->answer(
            'mega_menu.editor.filter_values',
            fn (): array => $this->values->of(
                $this->requests->menuId($request),
                $this->requests->storeViewIn($request),
                $this->requests->filterCategoryIn($request),
                $this->requests->attributeIn($request)
            )
        );
    }
}
