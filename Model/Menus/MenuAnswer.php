<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonAnswerInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Session\SessionManagerInterface;

/**
 * Answers an endpoint of the module's pages with JSON
 *
 * - What the work returns, with 200.
 * - A refusal of the engine with the answer its entry in `refusals` gives it — the status, and a code with only
 *   what the refusal says is safe to show: a menu the engine refuses (422 with the reason's code and the
 *   identifier that is taken), a menu that does not exist (404), a file that is not a menu export (422 with the
 *   member it starts with), an export with a fault (422 with the place of the fault), a tree the engine will not
 *   read (422 with the place of the fault), a draft someone else has saved (409). One pool serves every endpoint
 *   of the module's pages: which of these an endpoint can meet is the engine's business, not the page's. The
 *   codes are the engine's or this module's; the island words them.
 * - A refusal no entry claims travels on as the failure it is, so a new refusal is never reported as an old one.
 * - A body that does not hold, with 400 `{"error": the member, or "body"}`; any other failure is logged and answered
 *   500 `{"error": "error"}`.
 *
 * An admin without the endpoint's permission never reaches the work: the admin refuses the request with 403 first.
 *
 * The admin's session is let go before the work starts. A page asks several of these at nearly the same moment — a
 * draft to draw, a save, the checks — and the requests of one session otherwise wait for each other. The work may
 * read the session and writes nothing to it.
 */
class MenuAnswer
{
    /**
     * @param JsonAnswerInterface $jsonAnswer
     * @param SessionManagerInterface $session The admin's own
     * @param array<string,RefusalAnswerInterface> $refusals Each kind of refusal of the engine with its answer,
     *     by name
     */
    public function __construct(
        private readonly JsonAnswerInterface $jsonAnswer,
        private readonly SessionManagerInterface $session,
        private readonly array $refusals
    ) {
    }

    /**
     * Run an endpoint's work and answer its outcome
     *
     * @param string $endpoint The endpoint's name, logged with a failure
     * @param callable $work Reads the request and calls the engine
     * @phpstan-param callable(): array<string, mixed> $work
     * @return Json
     */
    public function answer(string $endpoint, callable $work): Json
    {
        $this->session->writeClose();
        $status = null;
        $refusals = $this->refusals;
        $json = $this->jsonAnswer->answer(
            $endpoint,
            static function () use ($work, $refusals, &$status): array {
                try {
                    return $work();
                } catch (\Throwable $failure) {
                    foreach ($refusals as $refusal) {
                        $answer = $refusal->answer($failure);
                        if ($answer !== null) {
                            $status = $answer['status'];

                            return $answer['body'];
                        }
                    }
                    throw $failure;
                }
            }
        );
        if (is_int($status)) {
            $json->setHttpResponseCode($status);
        }

        return $json;
    }
}
