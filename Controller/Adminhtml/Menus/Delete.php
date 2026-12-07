<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuWrites;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Deletes a menu with its versions and its schedule as the signed-in admin: `{"id"}` in; out, the page's document and
 * the names of the store views whose header showed it, `{"document", "stores"}`
 *
 * Those store views show the theme's own menu again with their next page.
 */
class Delete extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/menus/delete';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param MenuWrites $writes
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly MenuWrites $writes,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the body, call the engine and answer its outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer(
            'mega_menu.menus.delete',
            fn (): array => $this->writes->delete($this->jsonBody->read($this->getRequest()))
        );
    }
}
