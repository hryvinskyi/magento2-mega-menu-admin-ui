<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the draft or the campaign named in the address.
 *
 * `baseKey` identifies the regular tree or unpublished draft for a campaign save. The version, tree,
 * linked names, comparison base, Design, placement, revision and changes travel together. The tree
 * and Design use their stored forms. A version of another menu or one the editor does not open is not found.
 * A viewer without menu change permission gets a previewToken for the loaded campaign. Other loads return null
 * for that field.
 *
 * Seeing the module is enough to read a menu's versions; changing one is the save's own permission. The menu is
 * named in the address, so the page prints one address per menu it opens.
 */
class Load extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/load';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param EditedVersions $versions
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly EditedVersions $versions,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu and the version from the address, read the version and answer it
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer(
            'mega_menu.editor.load',
            fn (): array => $this->versions->loaded(
                $this->requests->menuId($this->getRequest()),
                $this->requests->versionId($this->getRequest())
            )
        );
    }
}
