<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus\Check;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\DescriptionFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\WhoSees;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\RuledParts;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check\NeverShownParts;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\DraftCheckCases;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;
use Hryvinskyi\MegaMenuApi\Api\Rule\VisitFactsInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactInterface;
use PHPUnit\Framework\Attributes\DataProviderExternal;
use PHPUnit\Framework\TestCase;

/**
 * The parts of a saved draft nobody will ever see, in the cases the editor finds them in as well
 *
 * @phpstan-import-type RuleCase from DraftCheckCases
 */
class NeverShownPartsTest extends TestCase
{
    /**
     * @param RuleCase $case
     * @return void
     */
    #[DataProviderExternal(DraftCheckCases::class, 'rules')]
    public function testTheListFindsThePartsTheEditorFinds(array $case): void
    {
        $findings = $this->check(static fn (): array => $case['shown'])->findings($this->draftWith($case['cond']));

        self::assertSame(
            [$case['never'] ? ['never', 'error', 'offer', null, []] : ['never', 'ok', null, null, []]],
            CheckFixture::rows($findings)
        );
    }

    public function testARuleThatDoesNotReadLeavesTheOtherPartsChecked(): void
    {
        $broken = ['conditions' => [['type' => 'gone', 'operator' => '==', 'value' => '1']]];
        $nobody = ['conditions' => [['type' => 'customer_group', 'operator' => '==', 'value' => '9']]];
        $check = $this->check(static fn (array $rule): array => $rule === $broken
            ? throw new InvalidRuleException(__('The rule does not read.'), 'conditions[0].type')
            : [[false]]);
        $subject = CheckFixture::subject([
            CheckFixture::part('unread', 'item', ['cond' => $broken]),
            CheckFixture::part('bags', 'item', [], [CheckFixture::part('inside', 'links', ['cond' => $nobody])]),
        ]);

        self::assertSame([['never', 'error', 'inside', null, []]], CheckFixture::rows($check->findings($subject)));
    }

    /**
     * @param array<string, mixed> $rule
     * @return CheckSubjectInterface
     */
    private function draftWith(array $rule): CheckSubjectInterface
    {
        return CheckFixture::subject([CheckFixture::part('offer', 'item', ['cond' => $rule])]);
    }

    /**
     * @param \Closure(array<array-key, mixed>): list<list<bool>> $shown What each customer group is shown, by the rule
     * @return NeverShownParts
     */
    private function check(\Closure $shown): NeverShownParts
    {
        $whoSees = $this->createStub(WhoSees::class);
        $whoSees->method('onHomePage')->willReturnCallback(
            static fn (array $rule): array => [
                'stretches' => [],
                'rows' => array_map(
                    static fn (array $group): array => ['groupId' => 1, 'name' => 'General', 'shown' => $group],
                    $shown($rule)
                ),
            ]
        );
        $facts = $this->createStub(VisitFactsInterface::class);
        $facts->method('all')->willReturn([$this->fact('customer_group', false), $this->fact('page_type', true)]);

        return new NeverShownParts(
            new RuledParts((new DescriptionFixture())->descriptions),
            $whoSees,
            $facts,
            new CheckFixture()
        );
    }

    /**
     * @param string $code
     * @param bool $aboutPage
     * @return VisitFactInterface
     */
    private function fact(string $code, bool $aboutPage): VisitFactInterface
    {
        $fact = $this->createStub(VisitFactInterface::class);
        $fact->method('getCode')->willReturn($code);
        $fact->method('isAboutPage')->willReturn($aboutPage);

        return $fact;
    }
}
