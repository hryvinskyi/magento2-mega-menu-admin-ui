<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Block\Adminhtml\System\Config;

use Hryvinskyi\MegaMenuAdminUi\Model\Settings\Corrections;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\SwitchedOffReminder;
use Magento\Framework\Serialize\SerializerInterface;
use Magento\Framework\View\Element\AbstractBlock;
use Magento\Framework\View\Element\Context;

/**
 * The banner of the module's settings page for a page that was not sent, hidden until the browser refuses a typed
 * value, with the script that checks the values and fills the banner; nothing on any other section's page
 */
class Refusals extends AbstractBlock
{
    private const SCRIPT = 'Hryvinskyi_MegaMenuAdminUi/js/settings/refusals';
    private const FORM = '#config-edit-form';

    /**
     * @param Context $context
     * @param Corrections $corrections
     * @param SerializerInterface $serializer
     * @param array<string,mixed> $data
     */
    public function __construct(
        Context $context,
        private readonly Corrections $corrections,
        private readonly SerializerInterface $serializer,
        array $data = []
    ) {
        parent::__construct($context, $data);
    }

    /**
     * The hidden banner, or nothing
     *
     * @return string
     */
    protected function _toHtml()
    {
        if ($this->getRequest()->getParam('section') !== SwitchedOffReminder::SECTION) {
            return '';
        }
        $mount = (string)$this->serializer->serialize([
            self::SCRIPT => [
                'form' => self::FORM,
                'prefix' => SwitchedOffReminder::SECTION . '_',
                'messages' => $this->corrections->ofFields(),
                'sentences' => $this->corrections->ofPage(),
            ],
        ]);

        return '<div class="messages" hidden data-mage-init="' . $this->_escaper->escapeHtmlAttr($mount) . '">'
            . '<div class="message message-error error" role="alert"><div data-role="sentence"></div></div></div>';
    }
}
