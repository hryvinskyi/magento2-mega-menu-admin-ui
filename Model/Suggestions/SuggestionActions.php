<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Suggestions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\DraftBars;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarFonts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\Exception\InputException;

/**
 * @phpstan-import-type Review from SuggestionsInterface
 * @phpstan-import-type BarShape from BarMeasures
 * @phpstan-import-type FontShape from BarFonts
 * @phpstan-import-type Status from \Hryvinskyi\MegaMenuApi\Api\Suggestion\ProviderInterface
 */
class SuggestionActions
{
    /**
     * @param SuggestionsInterface $suggestions
     * @param SignedInAdmin $admin
     * @param SuggestionPreview $preview
     * @param DraftBars $bars
     */
    public function __construct(
        private readonly SuggestionsInterface $suggestions,
        private readonly SignedInAdmin $admin,
        private readonly SuggestionPreview $preview,
        private readonly DraftBars $bars
    ) {
    }

    /**
     * Read the current review, and what the provider of models is set up with and has spent
     *
     * @param array<mixed> $body
     * @return array{review:Review,provider:Status}
     */
    public function review(array $body): array
    {
        return [
            'review' => $this->suggestions->review(...$this->scope($body)),
            'provider' => $this->suggestions->status(),
        ];
    }

    /**
     * Describe the bars of the menu's draft, for the page to say what a suggestion does for their room
     *
     * @param array<mixed> $body
     * @return array{bars:list<BarShape>,fonts:list<FontShape>}
     */
    public function bars(array $body): array
    {
        return $this->bars->ofMenu($this->number($body, 'menu'));
    }

    /**
     * Queue work for one store view.
     *
     * @param array<mixed> $body
     * @return array{ok:true}
     */
    public function refresh(array $body): array
    {
        $initial = $body['initial'] ?? null;
        if (!is_bool($initial)) {
            $this->invalid('initial');
        }
        try {
            $this->suggestions->refresh(...$this->scope($body), initial: $initial);
        } catch (InputException) {
            $this->invalid('generation');
        }
        return ['ok' => true];
    }

    /**
     * Compare the selected change without saving it.
     *
     * @param array<mixed> $body
     * @return array{regular:?string,selected:?string,open:?string}
     */
    public function preview(array $body): array
    {
        try {
            return $this->preview->compare(...$this->stamp($body), id: $this->id($body['id'] ?? null));
        } catch (InputException) {
            $this->invalid('proposal');
        }
    }

    /**
     * Apply an answer under the signed-in name.
     *
     * @param array<mixed> $body
     * @return array{version:int}
     */
    public function accept(array $body): array
    {
        $ids = $body['ids'] ?? null;
        if (!is_array($ids) || !array_is_list($ids) || $ids === []) {
            $this->invalid('ids');
        }
        $text = $body['text'] ?? null;
        if ($text !== null && !is_string($text)) {
            $this->invalid('text');
        }
        try {
            $version = $this->suggestions->accept(
                ...$this->stamp($body),
                ids: array_map($this->id(...), $ids),
                actor: $this->admin->userName(),
                text: $text
            );
        } catch (InputException) {
            $this->invalid('proposal');
        }
        return ['version' => $version];
    }

    /**
     * Record a refusal against the exact review.
     *
     * @param array<mixed> $body
     * @return array{ok:true}
     */
    public function reject(array $body): array
    {
        $this->suggestions->reject(...$this->stamp($body), id: $this->id($body['id'] ?? null));
        return ['ok' => true];
    }

    /**
     * Require a concrete menu and store view.
     *
     * @param array<mixed> $body
     * @return array{int,int}
     */
    private function scope(array $body): array
    {
        return [$this->number($body, 'menu'), $this->number($body, 'store')];
    }

    /**
     * Preserve the generation and both version checks.
     *
     * @param array<mixed> $body
     * @return array{int,int,int,int,string}
     */
    private function stamp(array $body): array
    {
        $base = $body['baseKey'] ?? null;
        if (!is_string($base) || trim($base) === '') {
            $this->invalid('baseKey');
        }
        return [...$this->scope($body), $this->number($body, 'generation'), $this->number($body, 'revision', 0), $base];
    }

    /**
     * Reject coercion of request numbers.
     *
     * @param array<mixed> $body
     * @param string $key
     * @param int $minimum
     * @return int
     */
    private function number(array $body, string $key, int $minimum = 1): int
    {
        $value = $body[$key] ?? null;
        return is_int($value) && $value >= $minimum ? $value : $this->invalid($key);
    }

    /**
     * Preserve an opaque suggestion identifier.
     *
     * @param mixed $value
     * @return string
     */
    private function id(mixed $value): string
    {
        return is_string($value) && trim($value) !== '' ? $value : $this->invalid('id');
    }

    /**
     * Return a field code through the JSON error handler.
     *
     * @param string $key
     * @return never
     */
    private function invalid(string $key): never
    {
        throw new InvalidWizardRequestException($key, 'Invalid suggestion request field: ' . $key);
    }
}
