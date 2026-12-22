<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\DraftBars;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the bars of the menus' saved drafts, which the Menus page measures once its list is drawn
 */
class Bars extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/menus/bars';

    /**
     * @param Context $context
     * @param DraftBars $bars
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly DraftBars $bars,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Answer the bars
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.menus.bars', fn (): array => $this->bars->all());
    }
}
