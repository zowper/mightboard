import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Compass,
  Grid2x2,
  PenTool,
  Radio,
  Smartphone,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import type { GameDefinition } from '../types/game';
import {
  getCardStyleClass,
  getGameTheme,
  getGameThemeCssVars,
  type GameTheme,
} from '../utils/gameThemes';
import {
  CanonicalScoringTableView,
  CoopTwistBanner,
  getWhiteboardExample,
  renderBoldLeadIn,
  RulebookSectionHeader,
  ScorepadWinningCard,
} from './rules/RulebookChrome';
import {
  getRuleIllustration,
  RULE_ILLUSTRATION_INFO,
} from './rules/RuleIllustrationRegistry';
import {
  SuppliesVisualStrip,
  WhiteboardExampleCard,
} from './rules/RuleVignettes';

interface RulesViewProps {
  game: GameDefinition;
  onBackToGame?: () => void;
}

/**
 * Lightweight, safe inline markdown renderer for rules text
 * (supports bold, italic, and inline code).
 */
export function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[#221D1A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-[#F7F1E5] border border-[#E5D9C5] text-[12px] font-mono font-bold text-[#221D1A]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#3D332B]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

function MarkdownBlocks({ content, theme }: { content: string; theme: GameTheme }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];
  let tableLines: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const ordered = listItems[0].ordered;
    const Tag = ordered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`${keyPrefix}-list`}
        className={`space-y-1.5 my-3 pl-5 text-sm text-[#3D332B] leading-relaxed ${
          ordered ? 'list-decimal' : 'list-disc'
        }`}
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineMarkdown(item.text)}</li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  const flushTable = (keyPrefix: string) => {
    if (tableLines.length === 0) return;
    const rows = tableLines.filter((l) => !isTableSeparator(l)).map(parseTableRow);
    tableLines = [];
    if (rows.length === 0) return;
    const [header, ...body] = rows;
    blocks.push(
      <div
        key={`${keyPrefix}-table`}
        className="my-4 overflow-x-auto rounded-xl border"
        style={{ borderColor: theme.border }}
      >
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr
              className="border-b"
              style={{
                backgroundColor: theme.badgeBg,
                borderColor: theme.border,
              }}
            >
              {header.map((cell, cIdx) => (
                <th
                  key={cIdx}
                  className="py-2.5 px-3.5 text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: theme.badgeText }}
                >
                  {renderInlineMarkdown(cell)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE4D5] bg-[#FFFDF9]">
            {body.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="py-2.5 px-3.5 text-[#3D332B]">
                    {renderInlineMarkdown(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${idx}`);
      flushTable(`empty-${idx}`);
      return;
    }

    if (line.startsWith('|') && line.endsWith('|')) {
      flushList(`tbl-${idx}`);
      tableLines.push(line);
      return;
    } else if (tableLines.length > 0) {
      flushTable(`tbl-end-${idx}`);
    }

    if (line.startsWith('#### ')) {
      flushList(`h4-${idx}`);
      blocks.push(
        <h5
          key={`h4-${idx}`}
          className="font-display text-sm font-extrabold mt-4 mb-1.5 uppercase tracking-wide"
          style={{ color: theme.primaryDark }}
        >
          {renderInlineMarkdown(line.slice(5))}
        </h5>
      );
    } else if (line.startsWith('### ')) {
      flushList(`h3-${idx}`);
      blocks.push(
        <h4
          key={`h3-${idx}`}
          className="font-display text-base font-extrabold mt-5 mb-2 flex items-center gap-2"
          style={{ color: theme.ink }}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: theme.primary }}
          />
          <span>{renderInlineMarkdown(line.slice(4))}</span>
        </h4>
      );
    } else if (line.startsWith('## ')) {
      flushList(`h2-${idx}`);
      blocks.push(
        <h3
          key={`h2-${idx}`}
          className="font-display text-lg font-extrabold mt-6 mb-2 pb-1.5 border-b"
          style={{ color: theme.ink, borderColor: theme.border }}
        >
          {renderInlineMarkdown(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(`switch-${idx}`);
      listItems.push({ ordered: false, text: line.slice(2) });
    } else if (/^\d+\.\s+/.test(line)) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(`switch-${idx}`);
      listItems.push({ ordered: true, text: line.replace(/^\d+\.\s+/, '') });
    } else {
      flushList(`p-${idx}`);
      blocks.push(
        <p key={`p-${idx}`} className="text-sm text-[#3D332B] leading-relaxed my-2.5">
          {renderInlineMarkdown(line)}
        </p>
      );
    }
  });

  flushList('end');
  flushTable('end');
  return <div>{blocks}</div>;
}

export function RulesView({ game, onBackToGame }: RulesViewProps) {
  const theme = getGameTheme(game.id);
  const themeVars = getGameThemeCssVars(game.id);
  const cardStyleClass = getCardStyleClass(theme.cardStyle);
  const Illustration = getRuleIllustration(game.id);
  const illustrationInfo = RULE_ILLUSTRATION_INFO[game.id];
  const whiteboardExample = getWhiteboardExample(game);

  const canonical = game.rules;
  const oneLiner = canonical?.oneLiner || game.cardRules.overview;
  const setupBullets = canonical?.setup || game.cardRules.setup;
  const boardTemplate = canonical?.boardTemplate;
  const goldenRules = canonical?.goldenRules || [];

  const scoringTable = canonical?.reference?.scoringTable;
  const inlineScoringTable =
    scoringTable && scoringTable.display === 'inline' ? scoringTable : undefined;
  const appendixScoringTable =
    scoringTable && scoringTable.display === 'appendix' ? scoringTable : undefined;

  // Fallback scoring bullets filter out the Co-op line when CoopTwistBanner renders it separately
  const scoringBullets = canonical
    ? canonical.scoringBullets
    : game.hasCoopMode
      ? game.cardRules.scoringAndWin.filter((line) => !/^\*\*co-op/i.test(line.trim()))
      : game.cardRules.scoringAndWin;

  const ref = canonical?.reference;
  const hasReferenceContent = Boolean(
    appendixScoringTable ||
      (ref?.clueOrAnswerRules &&
        (ref.clueOrAnswerRules.allowed.length > 0 || ref.clueOrAnswerRules.notAllowed.length > 0)) ||
      (ref?.playerCountTweaks && ref.playerCountTweaks.length > 0) ||
      (ref?.variants && ref.variants.length > 0) ||
      (ref?.edgeCases && ref.edgeCases.length > 0)
  );

  const appCardSummary = canonical?.appHandoff.cardSummary || game.cardRules.appCompanionTip;
  const soloNote = canonical?.appHandoff.soloNote;
  const liveTableNote = canonical?.appHandoff.liveTableNote;

  return (
    <div style={themeVars} className="space-y-4 sm:space-y-5">
      {/* LAYER 1: Learn in 15 Seconds (Unified Visual Overview + Bespoke Tabletop Diagram) */}
      <section
        className={`relative rounded-2xl border-2 overflow-hidden shadow-xs ${cardStyleClass}`}
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
        }}
      >
        <div className="p-4 sm:p-5">
          <RulebookSectionHeader
            icon={<Compass className="w-4 h-4" />}
            title="Learn in 15 Seconds"
            handNote="The whole game at a glance"
            theme={theme}
            badgeText={game.categories.slice(0, 2).join(' · ')}
          />

          <p
            className="text-[15px] sm:text-base leading-relaxed font-semibold mb-3.5"
            style={{ color: theme.ink }}
          >
            {renderInlineMarkdown(oneLiner)}
          </p>

          <div
            className="rounded-2xl overflow-hidden border shadow-inner"
            style={{ borderColor: theme.border, backgroundColor: theme.pageBg }}
          >
            <Illustration
              primary={theme.primary}
              secondary={theme.secondary}
              accent={theme.accent}
              surface={theme.pageBg}
              ink={theme.ink}
            />
          </div>

          {illustrationInfo?.callouts && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {illustrationInfo.callouts.map((callout, idx) => (
                <span
                  key={callout}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border"
                  style={{
                    backgroundColor: idx === 0 ? theme.badgeBg : '#FFFDF9',
                    color: idx === 0 ? theme.badgeText : theme.ink,
                    borderColor: theme.border,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        idx === 0
                          ? theme.primary
                          : idx === 1
                            ? theme.secondary
                            : theme.accent,
                    }}
                  />
                  {callout}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* LAYER 2: Quick Setup (Compact Supplies Bar + Setup Checklist + Inline Board Blueprint) */}
      <section
        className="rounded-2xl p-4 sm:p-5 border-2 shadow-xs"
        style={{
          backgroundColor: '#FFFDF9',
          borderColor: theme.border,
        }}
      >
        <RulebookSectionHeader
          icon={<PenTool className="w-4 h-4" />}
          title="Quick Setup"
          handNote="Set the table in under a minute"
          theme={theme}
          badgeText={`${setupBullets.length} Steps`}
        />

        <SuppliesVisualStrip
          whiteboards={game.supplies.whiteboards}
          markers={game.supplies.markers}
          extras={game.supplies.extras}
          primary={theme.primary}
          surface={theme.pageBg}
          border={theme.border}
          ink={theme.ink}
        />

        <ul className="mt-3 space-y-2">
          {setupBullets.map((step, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-relaxed rounded-xl px-3 py-2 border"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.border,
                color: theme.ink,
              }}
            >
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-1"
                style={{ color: theme.secondary }}
              />
              <span>{renderInlineMarkdown(step)}</span>
            </li>
          ))}
        </ul>

        {/* Inline Whiteboard Blueprint (for grid/sheet games like Cartographers, Qwixx, Railroad Ink, etc.) */}
        {boardTemplate && boardTemplate.steps.length > 0 && (
          <div
            className="mt-3.5 rounded-xl border-2 border-dashed p-3.5"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.primary,
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
              </span>
              <h4
                className="font-display text-sm sm:text-base font-extrabold"
                style={{ color: theme.ink }}
              >
                Whiteboard Blueprint: {boardTemplate.title}
              </h4>
            </div>
            <ol className="space-y-1.5 pl-1">
              {boardTemplate.steps.map((line, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs sm:text-sm leading-snug"
                  style={{ color: theme.ink }}
                >
                  <span
                    className="w-4.5 h-4.5 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                    style={{
                      backgroundColor: theme.badgeBg,
                      color: theme.badgeText,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span>{renderInlineMarkdown(line)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {/* LAYER 3: How a Round Plays (Uniform Bold-Labeled Steps + Worked Example + Golden Rules) */}
      <section
        className="rounded-2xl p-4 sm:p-5 border-2 shadow-xs space-y-4"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
        }}
      >
        <RulebookSectionHeader
          icon={<ClipboardList className="w-4 h-4" />}
          title="How a Round Plays"
          handNote="Follow the steps in order"
          theme={theme}
          badgeText={`${(canonical?.turnSteps || game.cardRules.howToPlay).length} Steps`}
        />

        {canonical?.turnSteps ? (
          <ol className="space-y-2.5">
            {canonical.turnSteps.map((step, i) => {
              const prevGroup = i > 0 ? canonical.turnSteps[i - 1].group : undefined;
              const showGroupHeader = Boolean(step.group && step.group !== prevGroup);
              const isLast = i === canonical.turnSteps.length - 1;
              const numBg = isLast
                ? theme.secondary
                : i % 2 === 1
                  ? theme.primaryDark
                  : theme.primary;

              return (
                <React.Fragment key={i}>
                  {showGroupHeader && (
                    <li
                      aria-hidden="false"
                      className="pt-1.5 pb-0.5 flex items-center gap-2 list-none"
                    >
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border"
                        style={{
                          backgroundColor: theme.badgeBg,
                          color: theme.badgeText,
                          borderColor: theme.border,
                        }}
                      >
                        {step.group}
                      </span>
                      <span
                        className="h-px flex-1"
                        style={{ backgroundColor: theme.border }}
                        aria-hidden="true"
                      />
                    </li>
                  )}
                  <li
                    className="flex items-start gap-3 rounded-2xl p-3 sm:p-3.5 border"
                    style={{
                      backgroundColor: i % 2 === 1 ? theme.pageBg : '#FFFFFF',
                      borderColor: theme.border,
                    }}
                  >
                    <span
                      className="w-8 h-8 rounded-xl font-playful text-sm font-bold flex items-center justify-center shadow-xs tabular-nums shrink-0 mt-0.5"
                      style={{
                        backgroundColor: numBg,
                        color: '#FFFFFF',
                      }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-sm sm:text-[15px] leading-relaxed"
                        style={{ color: theme.ink }}
                      >
                        <strong
                          className="font-extrabold tracking-tight"
                          style={{ color: theme.primaryDark }}
                        >
                          {step.label}:
                        </strong>{' '}
                        <span>{renderInlineMarkdown(step.text)}</span>
                      </p>
                      {step.detail && (
                        <p className="mt-1 text-xs sm:text-[13px] text-[#5C5249] leading-snug">
                          {renderInlineMarkdown(step.detail)}
                        </p>
                      )}
                    </div>
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
        ) : (
          <ol className="space-y-2.5">
            {game.cardRules.howToPlay.map((step, i) => {
              const isLast = i === game.cardRules.howToPlay.length - 1;
              const numBg = isLast
                ? theme.secondary
                : i % 2 === 1
                  ? theme.primaryDark
                  : theme.primary;

              return (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-2xl p-3 sm:p-3.5 border"
                  style={{
                    backgroundColor: i % 2 === 1 ? theme.pageBg : '#FFFFFF',
                    borderColor: theme.border,
                  }}
                >
                  <span
                    className="w-8 h-8 rounded-xl font-playful text-sm font-bold flex items-center justify-center shadow-xs tabular-nums shrink-0 mt-0.5"
                    style={{
                      backgroundColor: numBg,
                      color: '#FFFFFF',
                    }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div
                    className="flex-1 text-sm sm:text-[15px] leading-relaxed pt-0.5"
                    style={{ color: theme.ink }}
                  >
                    {renderBoldLeadIn(step, renderInlineMarkdown, theme.primaryDark)}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {/* Semantic Dry-Erase Worked Example */}
        <div aria-label={`${game.title} worked whiteboard example`}>
          <WhiteboardExampleCard
            eyebrow={whiteboardExample.eyebrow}
            title={whiteboardExample.title}
            lines={whiteboardExample.lines}
            footnote={whiteboardExample.footnote}
            primary={theme.primary}
            accent={theme.accent}
            ink={theme.ink}
          />
        </div>

        {/* Explicit Watch Out — Golden Rules Strip (Zero regex scraping or misleading fallbacks!) */}
        {goldenRules.length > 0 && (
          <div className="rounded-2xl border-2 border-[#FDBA74] bg-[#FFF7ED] p-3.5 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-7 h-7 rounded-lg bg-[#C2410C] text-white flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <h4 className="font-display text-sm sm:text-base font-extrabold text-[#9A3412]">
                Watch Out — Golden Rules
              </h4>
            </div>
            <ul className="space-y-1.5">
              {goldenRules.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs sm:text-sm font-medium text-[#431407] leading-relaxed"
                >
                  <span className="font-black text-[#C2410C] shrink-0" aria-hidden="true">
                    ⚡
                  </span>
                  <span>{renderInlineMarkdown(rule)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* LAYER 4: Scoring, Winning, Co-op & App Handoff */}
      <div className="space-y-4">
        <ScorepadWinningCard
          endTrigger={canonical?.endTrigger}
          winCondition={canonical?.winCondition}
          scoringRules={scoringBullets}
          inlineScoringTable={inlineScoringTable}
          theme={theme}
          renderInline={renderInlineMarkdown}
        />

        <CoopTwistBanner game={game} renderInline={renderInlineMarkdown} />

        {/* Clean App Handoff Card (Pass-the-Phone vs Live Table split) */}
        <section
          className="rounded-2xl border-2 p-4 shadow-xs"
          style={{
            backgroundColor: '#F0F9FF',
            borderColor: '#BAE6FD',
          }}
        >
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-[#0369A1] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Smartphone className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0C4A6E]">
                What the Companion App Handles
              </h4>
              <p className="text-xs sm:text-sm font-medium text-[#075985] leading-relaxed mt-0.5">
                {renderInlineMarkdown(appCardSummary)}
              </p>

              {(soloNote || liveTableNote) && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {soloNote && (
                    <div className="rounded-xl bg-[#FFFDF9] border border-[#BAE6FD] px-3 py-2">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0369A1] mb-0.5">
                        <Smartphone className="w-3 h-3" />
                        <span>Pass-the-Phone (1 Device)</span>
                      </div>
                      <p className="text-xs text-[#221D1A] leading-snug">
                        {renderInlineMarkdown(soloNote)}
                      </p>
                    </div>
                  )}
                  {liveTableNote && (
                    <div className="rounded-xl bg-[#FFFDF9] border border-[#BAE6FD] px-3 py-2">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#047857] mb-0.5">
                        <Radio className="w-3 h-3" />
                        <span>Live Table (Multi-Phone)</span>
                      </div>
                      <p className="text-xs text-[#221D1A] leading-snug">
                        {renderInlineMarkdown(liveTableNote)}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* LAYER 5: Tables, Edge Cases & Variants (Delta-Only Structured Appendix) */}
      {canonical ? (
        hasReferenceContent && ref && (
          <details
            className="rounded-2xl border-2 overflow-hidden shadow-xs"
            style={{
              borderColor: theme.border,
              backgroundColor: '#FFFDF9',
            }}
          >
            <summary
              className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 transition select-none"
              style={{ backgroundColor: theme.badgeBg }}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <BookOpen className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span
                    className="block font-display text-base font-extrabold leading-tight"
                    style={{ color: theme.ink }}
                  >
                    Tables, Edge Cases &amp; Variants
                  </span>
                  <span
                    className="block text-xs font-semibold truncate"
                    style={{ color: theme.badgeText }}
                  >
                    Extra rules only — zero repeats of the main guide
                  </span>
                </span>
              </span>
              <ChevronDown
                className="details-chevron w-5 h-5 shrink-0 transition-transform duration-200"
                style={{ color: theme.badgeText }}
              />
            </summary>

            <div
              className="p-4 sm:p-5 border-t bg-[#FFFDF9] space-y-4"
              style={{ borderColor: theme.border }}
            >
              {/* Allowed vs Not Allowed 2-Column Cheat Box */}
              {ref.clueOrAnswerRules &&
                (ref.clueOrAnswerRules.allowed.length > 0 ||
                  ref.clueOrAnswerRules.notAllowed.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ref.clueOrAnswerRules.allowed.length > 0 && (
                      <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/70 p-3.5">
                        <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Allowed</span>
                        </h4>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-[#064E3B]">
                          {ref.clueOrAnswerRules.allowed.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2 leading-snug">
                              <span className="font-black text-[#059669] shrink-0">✓</span>
                              <span>{renderInlineMarkdown(item)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {ref.clueOrAnswerRules.notAllowed.length > 0 && (
                      <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/75 p-3.5">
                        <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#9F1239] mb-2">
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>Not Allowed</span>
                        </h4>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-[#881337]">
                          {ref.clueOrAnswerRules.notAllowed.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2 leading-snug">
                              <span className="font-black text-[#E11D48] shrink-0">✕</span>
                              <span>{renderInlineMarkdown(item)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

              {/* Appendix Scoring / Rank Table */}
              {appendixScoringTable && (
                <CanonicalScoringTableView
                  table={appendixScoringTable}
                  theme={theme}
                  renderInline={renderInlineMarkdown}
                />
              )}

              {/* Player-Count Tweaks */}
              {ref.playerCountTweaks && ref.playerCountTweaks.length > 0 && (
                <div>
                  <h4
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider mb-2"
                    style={{ color: theme.primaryDark }}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Player-Count Adjustments</span>
                  </h4>
                  <ul className="space-y-1.5 text-sm text-[#3D332B]">
                    {ref.playerCountTweaks.map((tweak, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <span style={{ color: theme.primary }} className="font-black shrink-0">
                          •
                        </span>
                        <span>{renderInlineMarkdown(tweak)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Edge Cases */}
              {ref.edgeCases && ref.edgeCases.length > 0 && (
                <div>
                  <h4
                    className="text-xs font-extrabold uppercase tracking-wider mb-2"
                    style={{ color: theme.primaryDark }}
                  >
                    Edge Cases &amp; Tiebreakers
                  </h4>
                  <ul className="space-y-1.5 text-sm text-[#3D332B]">
                    {ref.edgeCases.map((edge, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <span style={{ color: theme.primary }} className="font-black shrink-0">
                          •
                        </span>
                        <span>{renderInlineMarkdown(edge)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Variants */}
              {ref.variants && ref.variants.length > 0 && (
                <div>
                  <h4
                    className="text-xs font-extrabold uppercase tracking-wider mb-2"
                    style={{ color: theme.primaryDark }}
                  >
                    Optional House Variants
                  </h4>
                  <div className="space-y-2">
                    {ref.variants.map((v, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border px-3.5 py-2.5 text-sm"
                        style={{
                          backgroundColor: theme.pageBg,
                          borderColor: theme.border,
                          color: theme.ink,
                        }}
                      >
                        <strong className="font-extrabold" style={{ color: theme.primaryDark }}>
                          {v.name}:
                        </strong>{' '}
                        <span>{renderInlineMarkdown(v.description)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </details>
        )
      ) : (
        game.fullRulesMarkdown && (
          <details
            className="rounded-2xl border-2 overflow-hidden shadow-xs"
            style={{
              borderColor: theme.border,
              backgroundColor: '#FFFDF9',
            }}
          >
            <summary
              className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 transition select-none"
              style={{ backgroundColor: theme.badgeBg }}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <BookOpen className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span
                    className="block font-display text-base font-extrabold leading-tight"
                    style={{ color: theme.ink }}
                  >
                    Tables, Edge Cases &amp; Variants
                  </span>
                  <span
                    className="block text-xs font-semibold truncate"
                    style={{ color: theme.badgeText }}
                  >
                    Complete rules, edge cases, scoring tables &amp; variants
                  </span>
                </span>
              </span>
              <ChevronDown
                className="details-chevron w-5 h-5 shrink-0 transition-transform duration-200"
                style={{ color: theme.badgeText }}
              />
            </summary>

            <div
              className="p-4 sm:p-6 border-t bg-[#FFFDF9]"
              style={{ borderColor: theme.border }}
            >
              <MarkdownBlocks content={game.fullRulesMarkdown} theme={theme} />
            </div>
          </details>
        )
      )}

      {/* Back to Play CTA */}
      {onBackToGame && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              onBackToGame();
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="btn-tactile w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-sm sm:text-base font-extrabold transition active:scale-[0.985]"
            style={{
              backgroundColor: theme.primary,
              color: theme.primaryText,
            }}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to {game.title}</span>
            <Sparkles className="w-4 h-4 shrink-0 opacity-85" />
          </button>
        </div>
      )}
    </div>
  );
}
