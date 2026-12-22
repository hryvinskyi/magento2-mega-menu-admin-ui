<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Suggestions;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Magento\Framework\AuthorizationInterface;

/**
 * The screens of the module that provides the models: where its calls are listed, and where it is set up
 *
 * That module names them in the DI configuration, each with the permission its screen asks for. Without one there is
 * nothing to link.
 *
 * @phpstan-type Screen array{route:string,resource:string,params?:array<string,string>}
 */
class ModelPages
{
    /**
     * @param KeyedAdminUrlInterface $urls
     * @param AuthorizationInterface $authorization
     * @param array{calls?:Screen,setUp?:Screen} $screens
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly AuthorizationInterface $authorization,
        private readonly array $screens = []
    ) {
    }

    /**
     * Get the addresses the signed-in person may open
     *
     * @return array{calls:string|null,setUp:string|null}
     */
    public function addresses(): array
    {
        return [
            'calls' => $this->address($this->screens['calls'] ?? null),
            'setUp' => $this->address($this->screens['setUp'] ?? null),
        ];
    }

    /**
     * Get the address of a screen
     *
     * @param Screen|null $screen
     * @return string|null Null when there is none, or the person may not open it
     */
    private function address(?array $screen): ?string
    {
        return $screen !== null && $this->authorization->isAllowed($screen['resource'])
            ? $this->urls->getUrl($screen['route'], $screen['params'] ?? [])
            : null;
    }
}
