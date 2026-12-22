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
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftWrites;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Saves the draft of the menu its address names, as the signed-in admin: `{"tree", "design", "placement":
 * {"place", "storeIds"}, "revision"}` in; out, `{"revision", "headers"}` — the revision the next save must name, so
 * a screen saves again without reading the menu back, and the headers a publish would now take
 *
 * The screen calls it by itself as the person works, so the refusals it can answer are told apart: a tree, a Design
 * or a placement the engine refuses is 422 with the path of the fault, a draft someone else has saved is 409.
 * Nothing is stored in any of those cases, and a save that is accepted changes nothing a visitor sees.
 */
class Save extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/save';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param DraftWrites $writes
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly DraftWrites $writes,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the tree, the Design, the placement and the revision from the body, save,
     * and answer the outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.save', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->writes->save(
                $this->requests->menuId($request),
                $this->requests->tree($body),
                $this->requests->design($body),
                $this->requests->placement($body),
                $this->requests->revision($body)
            );
        });
    }
}
