<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuApi\Api\MenuManagementInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\AuthorizationInterface;
use Psr\Log\LoggerInterface;

/** Initial proposals use a saved catalogue draft. A retry never passes through menu creation. */
class MenuStarter
{
    /**
     * @param MenuRequest $requests
     * @param MenuManagementInterface $management
     * @param SuggestionsInterface $suggestions
     * @param AuthorizationInterface $authorization
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly MenuRequest $requests,
        private readonly MenuManagementInterface $management,
        private readonly SuggestionsInterface $suggestions,
        private readonly AuthorizationInterface $authorization,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * Check the extra permission and model availability before offering an initial proposal.
     *
     * @return bool
     */
    public function canAsk(): bool
    {
        return $this->authorization->isAllowed(AdminResources::SUGGESTIONS) && $this->suggestions->modelAvailable();
    }

    /**
     * Create a menu from its seed or request another proposal for a saved menu.
     *
     * @param array<mixed> $body
     * @param string $actor
     * @return array{id: int, queued?: bool}
     * @throws InvalidWizardRequestException When the request is malformed or generation is unavailable
     */
    public function start(array $body, string $actor): array
    {
        $retry = array_key_exists('retryId', $body);
        $initial = $retry || ($body['seed'] ?? null) === 'ai';
        if ($initial && !$this->canAsk()) {
            throw new InvalidWizardRequestException('seed', 'Initial suggestions are unavailable.');
        }
        if ($retry) {
            $id = $body['retryId'];
            if (!is_int($id) || $id < 1 || count($body) !== 1) {
                throw new InvalidWizardRequestException('retryId', 'Expected the saved menu id only.');
            }

            return $this->queue($id);
        }

        $request = $this->requests->newMenu($initial ? ['seed' => 'catalogue', 'copyOf' => null] + $body : $body);
        $id = $this->management->create($request, $actor)->getId();

        return $initial ? $this->queue($id) : ['id' => $id];
    }

    /**
     * Keep the saved id in the response even if the queue is unavailable.
     *
     * @param int $id
     * @return array{id: int, queued: bool}
     */
    private function queue(int $id): array
    {
        try {
            $this->suggestions->request($id, true);
        } catch (\Throwable $failure) {
            $this->logger->error('Could not queue an initial menu proposal.', [
                'menu' => $id,
                'failure' => $failure::class,
            ]);

            return ['id' => $id, 'queued' => false];
        }

        return ['id' => $id, 'queued' => true];
    }
}
