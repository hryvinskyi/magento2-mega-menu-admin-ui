<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftTree;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the draft of the menu its address names: out, `{"tree", "revision"}` — the tree in the stored form the
 * engine prints, and the revision a save of it must name (see MenuAnswer for a refusal)
 *
 * Seeing the module is enough to read a menu's draft; changing it is the save's own permission. The menu is named
 * in the address, so the page prints one address per menu it opens.
 */
class Load extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/load';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param DraftTree $draft
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly DraftTree $draft,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address, read its draft and answer it
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer(
            'mega_menu.editor.load',
            fn (): array => $this->draft->of($this->requests->menuId($this->getRequest()))
        );
    }
}
