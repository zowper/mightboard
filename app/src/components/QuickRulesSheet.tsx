import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Flag,
  Grid2x2,
  Handshake,
  HelpCircle,
  PenTool,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import type { GameDefinition, RulePeekSection } from '../types/game';
import { getGameTheme, getGameThemeCssVars } from '../utils/gameThemes';
import {
  CanonicalScoringTableView,
  getWhiteboardExample,
  renderBoldLeadIn,
} from './rules/RulebookChrome';
import { WhiteboardExampleCard } from './rules/RuleVignettes';
import { renderInlineMarkdown } from './RulesView';

interface QuickRulesSheetProps {
  open: boolean;
  onClose: () => void;
  game: GameDefinition;
  initialSection?: RulePeekSection;
  onOpenFullRules?: () => void;
}

const SECTION_ANCHOR_ID: Record<RulePeekSection, string> = {
  turn: 'quick-rules-turn',
  'clue-rules': 'quick-rules-clue-rules',
  scoring: 'quick-rules-scoring',
  setup: 'quick-rules-setup',
};

/**
 * Lightweight 1-screen slide-over Quick Rules cheat sheet that opens right over
 * the Play workspace so players can verify a turn step, clue legality, or scoring
 * table mid-round without losing or switching away from their game state.
 */
export function QuickRulesSheet({
  open,
  onClose,
  game,
  initialSection,
  onOpenFullRules,
}: QuickRulesSheetProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const theme = getGameTheme(game.id);
  const themeVars = getGameThemeCssVars(game.id);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const container = scrollRef.current;
    if (!container) return;

    if (!initialSection) {
      container.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const targetId = SECTION_ANCHOR_ID[initialSection];
    const el = container.querySelector<HTMLElement>(`#${targetId}`);
    if (el) {
      requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [open, initialSection, game.id]);

  if (!open) return null;

  const canonical = game.rules;
  const setupBullets = canonical?.setup || game.cardRules.setup;
  const boardTemplate = canonical?.boardTemplate;
  const goldenRules = canonical?.goldenRules || [];
  const clueRules = canonical?.reference?.clueOrAnswerRules;
  const scoringTable = canonical?.reference?.scoringTable;
  const scoringBullets = canonical
    ? canonical.scoringBullets
    : game.hasCoopMode
      ? game.cardRules.scoringAndWin.filter((l) => !/^\*\*co-op/i.test(l.trim()))
      : game.cardRules.scoringAndWin;
  const coopSummary =
    canonical?.coopMode?.cardSummary ||
    (game.hasCoopMode
      ? game.cardRules.scoringAndWin.find((l) => /co-op/i.test(l))
      : undefined);
  const whiteboardExample = getWhiteboardExample(game);

  const jumpTo = (section: RulePeekSection) => {
    const el = scrollRef.current?.querySelector<HTMLElement>(
      `#${SECTION_ANCHOR_ID[section]}`
    );
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasClueOrGolden =
    goldenRules.length > 0 ||
    Boolean(clueRules && (clueRules.allowed.length > 0 || clueRules.notAllowed.length > 0));

  const sheet = (
    <div
      style={themeVars}
      className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick Rules for ${game.title}`}
    >
      {/* Dimmed Backdrop */}
      <div
        className="fixed inset-0 bg-[#1B1714]/50 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-Over Sheet (Bottom sheet on mobile, right drawer on sm+) */}
      <div
        className="relative z-10 w-full sm:max-w-lg max-h-[88vh] sm:max-h-none sm:h-full rounded-t-3xl sm:rounded-none sm:rounded-l-3xl border-t-2 sm:border-t-0 sm:border-l-2 bg-[#FBF6EC] shadow-2xl flex flex-col overflow-hidden animate-pop-in"
        style={{ borderColor: theme.border }}
      >
        {/* Top Accent Ribbon */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundImage: theme.gradient }}
          aria-hidden="true"
        />

        {/* Sticky Sheet Header */}
        <header
          className="shrink-0 px-4 py-3 border-b bg-[#FFFDF9] flex items-center justify-between gap-2"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
              style={{ backgroundColor: theme.primary, color: theme.primaryText }}
            >
              <HelpCircle className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <p
                className="text-[10px] font-extrabold uppercase tracking-wider leading-none"
                style={{ color: theme.badgeText }}
              >
                Quick Rules Cheat Sheet
              </p>
              <h2
                className="font-display text-base sm:text-lg font-extrabold leading-tight truncate"
                style={{ color: theme.ink }}
              >
                {game.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Rules"
            className="inline-flex items-center justify-center gap-1 h-9 px-3 rounded-xl text-xs font-extrabold border bg-[#F5ECDC] text-[#221D1A] border-[#CEBFA7] hover:bg-[#EBE0CC] transition shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </header>

        {/* Quick-Jump Section Pills */}
        <nav
          aria-label="Quick Rules sections"
          className="shrink-0 px-3.5 py-2 border-b bg-[#FFFDF9]/90 flex items-center gap-1.5 overflow-x-auto"
          style={{ borderColor: theme.border }}
        >
          {(
            [
              { id: 'turn', label: 'Turn Flow', show: true },
              { id: 'clue-rules', label: 'Watch Out', show: hasClueOrGolden },
              { id: 'scoring', label: 'Scoring', show: true },
              { id: 'setup', label: 'Setup', show: true },
            ] as const
          )
            .filter((item) => item.show)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpTo(item.id)}
                className="px-2.5 py-1 rounded-full text-[11px] font-extrabold border whitespace-nowrap transition hover:brightness-95"
                style={{
                  backgroundColor:
                    initialSection === item.id ? theme.primary : theme.pageBg,
                  color: initialSection === item.id ? theme.primaryText : theme.ink,
                  borderColor:
                    initialSection === item.id ? theme.primary : theme.border,
                }}
              >
                {item.label}
              </button>
            ))}
        </nav>

        {/* Scrollable 1-Screen Cheat Sheet Body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
          {/* 1-Line Summary */}
          <p
            className="text-xs sm:text-sm font-semibold leading-snug rounded-xl px-3 py-2 border bg-[#FFFDF9]"
            style={{ borderColor: theme.border, color: theme.ink }}
          >
            {renderInlineMarkdown(canonical?.oneLiner || game.cardRules.overview)}
          </p>

          {/* SECTION: Turn Steps */}
          <section id={SECTION_ANCHOR_ID.turn} className="scroll-mt-3 space-y-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 shrink-0" style={{ color: theme.primary }} />
              <h3 className="font-display text-sm sm:text-base font-extrabold" style={{ color: theme.ink }}>
                How a Round Plays
              </h3>
            </div>

            {canonical?.turnSteps ? (
              <ol className="space-y-1.5">
                {canonical.turnSteps.map((step, i) => {
                  const prevGroup = i > 0 ? canonical.turnSteps[i - 1].group : undefined;
                  const showGroup = Boolean(step.group && step.group !== prevGroup);
                  return (
                    <React.Fragment key={i}>
                      {showGroup && (
                        <li className="list-none pt-1">
                          <span
                            className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border"
                            style={{
                              backgroundColor: theme.badgeBg,
                              color: theme.badgeText,
                              borderColor: theme.border,
                            }}
                          >
                            {step.group}
                          </span>
                        </li>
                      )}
                      <li
                        className="flex items-start gap-2.5 rounded-xl bg-[#FFFDF9] border px-3 py-2 text-xs sm:text-[13px] leading-snug"
                        style={{ borderColor: theme.border, color: theme.ink }}
                      >
                        <span
                          className="w-5 h-5 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                          style={{
                            backgroundColor: theme.primary,
                            color: theme.primaryText,
                          }}
                        >
                          {i + 1}
                        </span>
                        <span className="flex-1">
                          <strong className="font-extrabold" style={{ color: theme.primaryDark }}>
                            {step.label}:
                          </strong>{' '}
                          {renderInlineMarkdown(step.text)}
                        </span>
                      </li>
                    </React.Fragment>
                  );
                })}
              </ol>
            ) : (
              <ol className="space-y-1.5">
                {game.cardRules.howToPlay.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl bg-[#FFFDF9] border px-3 py-2 text-xs sm:text-[13px] leading-snug"
                    style={{ borderColor: theme.border, color: theme.ink }}
                  >
                    <span
                      className="w-5 h-5 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                      style={{
                        backgroundColor: theme.primary,
                        color: theme.primaryText,
                      }}
                    >
                      {i + 1}
                    </span>
                    <span className="flex-1">
                      {renderBoldLeadIn(step, renderInlineMarkdown, theme.primaryDark)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* SECTION: Golden Rules & Allowed/Not Allowed */}
          {hasClueOrGolden && (
            <section id={SECTION_ANCHOR_ID['clue-rules']} className="scroll-mt-3 space-y-2.5">
              {goldenRules.length > 0 && (
                <div className="rounded-xl border-2 border-[#FDBA74] bg-[#FFF7ED] p-3">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#C2410C] shrink-0" />
                    <h3 className="font-display text-sm font-extrabold text-[#9A3412]">
                      Watch Out — Golden Rules
                    </h3>
                  </div>
                  <ul className="space-y-1 text-xs sm:text-[13px] text-[#431407]">
                    {goldenRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-1.5 leading-snug">
                        <span className="font-black text-[#C2410C] shrink-0">⚡</span>
                        <span>{renderInlineMarkdown(rule)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {clueRules &&
                (clueRules.allowed.length > 0 || clueRules.notAllowed.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {clueRules.allowed.length > 0 && (
                      <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-2.5">
                        <div className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Allowed</span>
                        </div>
                        <ul className="space-y-1 text-xs text-[#064E3B]">
                          {clueRules.allowed.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-1.5 leading-snug">
                              <span className="font-black text-[#059669]">✓</span>
                              <span>{renderInlineMarkdown(item)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {clueRules.notAllowed.length > 0 && (
                      <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-2.5">
                        <div className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239] mb-1">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Not Allowed</span>
                        </div>
                        <ul className="space-y-1 text-xs text-[#881337]">
                          {clueRules.notAllowed.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-1.5 leading-snug">
                              <span className="font-black text-[#E11D48]">✕</span>
                              <span>{renderInlineMarkdown(item)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
            </section>
          )}

          {/* SECTION: Scoring & Winning */}
          <section id={SECTION_ANCHOR_ID.scoring} className="scroll-mt-3 space-y-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 shrink-0" style={{ color: theme.primary }} />
              <h3 className="font-display text-sm sm:text-base font-extrabold" style={{ color: theme.ink }}>
                Scoring &amp; Winning
              </h3>
            </div>

            <div
              className="rounded-xl border bg-[#FFFDF9] p-3 space-y-2"
              style={{ borderColor: theme.border }}
            >
              {canonical?.winCondition && (
                <div className="flex items-start gap-2 text-xs sm:text-sm font-bold" style={{ color: theme.ink }}>
                  <span
                    className="w-5 h-5 rounded-md text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: theme.accent, color: theme.accentText }}
                  >
                    ★
                  </span>
                  <span>{renderInlineMarkdown(canonical.winCondition)}</span>
                </div>
              )}

              {canonical?.endTrigger && (
                <div className="flex items-start gap-2 text-xs text-[#5C5249] pl-0.5">
                  <Flag className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: theme.primary }} />
                  <span>
                    <strong className="font-extrabold text-[#221D1A]">Ends:</strong>{' '}
                    {renderInlineMarkdown(canonical.endTrigger)}
                  </span>
                </div>
              )}

              {scoringBullets.length > 0 && (
                <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#221D1A]">
                  {scoringBullets.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-snug">
                      <span className="font-black shrink-0" style={{ color: theme.primary }}>
                        •
                      </span>
                      <span>{renderInlineMarkdown(rule)}</span>
                    </li>
                  ))}
                </ul>
              )}

              {scoringTable && (
                <CanonicalScoringTableView
                  table={scoringTable}
                  theme={theme}
                  renderInline={renderInlineMarkdown}
                  compact
                />
              )}

              {coopSummary && (
                <div className="mt-2 rounded-lg border border-[#86EFAC] bg-[#ECFDF5] px-2.5 py-2 text-xs text-[#065F46] flex items-start gap-2">
                  <Handshake className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#047857]" />
                  <span>
                    <strong className="font-extrabold">
                      {canonical?.coopMode ? `Co-op (${canonical.coopMode.name}):` : 'Co-op Mode:'}
                    </strong>{' '}
                    {renderInlineMarkdown(coopSummary)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* SECTION: Setup & Board Blueprint */}
          <section id={SECTION_ANCHOR_ID.setup} className="scroll-mt-3 space-y-2">
            <div className="flex items-center gap-2">
              <PenTool className="w-4 h-4 shrink-0" style={{ color: theme.primary }} />
              <h3 className="font-display text-sm sm:text-base font-extrabold" style={{ color: theme.ink }}>
                Quick Setup
              </h3>
            </div>

            <div
              className="rounded-xl border bg-[#FFFDF9] p-3 space-y-2 text-xs sm:text-[13px]"
              style={{ borderColor: theme.border, color: theme.ink }}
            >
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-[#5C5249] pb-1.5 border-b border-dashed" style={{ borderColor: theme.border }}>
                <span>
                  <strong className="text-[#221D1A]">Boards:</strong> {game.supplies.whiteboards}
                </span>
                <span>
                  <strong className="text-[#221D1A]">Markers:</strong> {game.supplies.markers}
                </span>
              </div>

              <ul className="space-y-1.5">
                {setupBullets.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 leading-snug">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: theme.secondary }} />
                    <span>{renderInlineMarkdown(step)}</span>
                  </li>
                ))}
              </ul>

              {boardTemplate && boardTemplate.steps.length > 0 && (
                <div
                  className="mt-2 rounded-lg border border-dashed p-2.5"
                  style={{ borderColor: theme.primary, backgroundColor: theme.pageBg }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold mb-1" style={{ color: theme.primaryDark }}>
                    <Grid2x2 className="w-3.5 h-3.5" />
                    <span>{boardTemplate.title}</span>
                  </div>
                  <ol className="space-y-1 text-xs">
                    {boardTemplate.steps.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-1.5 leading-snug">
                        <span className="font-extrabold tabular-nums" style={{ color: theme.primary }}>
                          {idx + 1}.
                        </span>
                        <span>{renderInlineMarkdown(s)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </section>

          {/* Collapsible Worked Example */}
          <details
            className="rounded-xl border overflow-hidden bg-[#FFFDF9]"
            style={{ borderColor: theme.border }}
          >
            <summary
              className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold select-none"
              style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
            >
              <span>See Worked Whiteboard Example</span>
              <ChevronDown className="details-chevron w-4 h-4 transition-transform duration-200" />
            </summary>
            <div className="p-3 border-t" style={{ borderColor: theme.border }}>
              <WhiteboardExampleCard
                eyebrow={whiteboardExample.eyebrow}
                title={whiteboardExample.title}
                lines={whiteboardExample.lines}
                footnote={whiteboardExample.footnote}
                primary={theme.primary}
                accent={theme.accent}
                ink={theme.ink}
                compact
              />
            </div>
          </details>
        </div>

        {/* Sticky Sheet Footer */}
        <footer
          className="shrink-0 px-4 py-3 border-t bg-[#FFFDF9] flex items-center gap-2"
          style={{ borderColor: theme.border }}
        >
          {onOpenFullRules && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullRules();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition hover:brightness-95"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.badgeText,
                borderColor: theme.border,
              }}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Open Full Rules</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold btn-tactile"
            style={{
              backgroundColor: theme.primary,
              color: theme.primaryText,
            }}
          >
            <span>Back to Play</span>
          </button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
}
