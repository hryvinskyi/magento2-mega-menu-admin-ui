<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Block\Adminhtml\System\Config;

use Hryvinskyi\MegaMenuAdminUi\Model\Settings\PageScope;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\SetUpInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\StatusLineInterface;
use Magento\Backend\Block\Template\Context;
use Magento\Config\Block\System\Config\Form\Field;
use Magento\Framework\Data\Form\Element\AbstractElement;
use Magento\Framework\View\Helper\SecureHtmlRenderer;

/**
 * A read-only row of the module's settings page: the sentences of its line for the scope shown, with nothing to
 * save, no scope label and no "Use Default" checkbox
 *
 * The dot before them is green, or grey while what a row is about is not set up. A row about something every shop has
 * is given nothing to ask.
 *
 * Each row is a virtual type of this block with its own line, in the module's adminhtml `di.xml`.
 */
class StatusField extends Field
{
    /**
     * @param Context $context
     * @param StatusLineInterface $line
     * @param PageScope $scope
     * @param array<string,mixed> $data
     * @param SecureHtmlRenderer|null $secureRenderer
     * @param SetUpInterface|null $setUp
     */
    public function __construct(
        Context $context,
        private readonly StatusLineInterface $line,
        private readonly PageScope $scope,
        array $data = [],
        ?SecureHtmlRenderer $secureRenderer = null,
        private readonly ?SetUpInterface $setUp = null
    ) {
        parent::__construct($context, $data, $secureRenderer);
    }

    /**
     * The row's sentences, in a status box
     *
     * @param AbstractElement $element
     * @return string
     */
    protected function _getElementHtml(AbstractElement $element)
    {
        $request = $this->getRequest();
        $lines = $this->line->lines($this->scope->websiteId($request), $this->scope->storeId($request));
        $dot = 'mega-menu-status__dot'
            . ($this->setUp?->isSetUp() ?? true ? '' : ' mega-menu-status__dot--not-set-up');

        return '<div class="mega-menu-status" id="' . $this->_escaper->escapeHtmlAttr($element->getHtmlId()) . '">'
            . '<span class="' . $dot . '" aria-hidden="true"></span>'
            . '<span class="mega-menu-status__text">'
            . $this->_escaper->escapeHtml(implode(' ', $lines))
            . '</span></div>';
    }

    /**
     * A read-only row has no value to inherit
     *
     * @param AbstractElement $element
     * @return bool
     */
    protected function _isInheritCheckboxRequired(AbstractElement $element)
    {
        return false;
    }

    /**
     * A read-only row names no scope: it is not set in one
     *
     * @param AbstractElement $element
     * @return string
     */
    protected function _renderScopeLabel(AbstractElement $element)
    {
        return '';
    }
}
