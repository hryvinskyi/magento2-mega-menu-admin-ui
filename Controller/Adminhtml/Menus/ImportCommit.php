<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\ImportBody;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuTransfers;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Imports the menus of a file as drafts, as the signed-in admin: `{"file", "choices": {key: "leave_out" |
 * "keep_address"}}` in; out, the page's document with the menus created and the links that arrived,
 * `{"document", "menus": [{"name", "versions"}], "links"}` (see MenuAnswer for a refusal)
 *
 * A menu imported is a draft in no store view, so nothing changes on the storefront.
 */
class ImportCommit extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/menus/importCommit';

    /**
     * @param Context $context
     * @param ImportBody $body
     * @param MenuTransfers $transfers
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly ImportBody $body,
        private readonly MenuTransfers $transfers,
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
            'mega_menu.menus.import_commit',
            fn (): array => $this->transfers->import($this->body->read($this->getRequest()))
        );
    }
}
