import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Compass,
  PenTool,
  Sparkles,
} from 'lucide-react';
import type { GameDefinition } from '../types/game';
import {
  getCardStyleClass,
  getGameTheme,
  getGameThemeCssVars,
  type GameTheme,
} from '../utils/gameThemes';
import {
  CoopTwistBanner,
  getWhiteboardExample,
  renderBoldLeadIn,
  RulebookCoverHeader,
  RulebookSectionHeader,
  ScorepadWinningCard,
} from './rules/RulebookChrome';
import { GameRuleIllustrationCard } from './rules/RuleIllustrationRegistry';
import {
  SuppliesVisualStrip,
  TapedStickyNote,
  TurnFlowStrip,
  WhiteboardExampleCard,
} from './rules/RuleVignettes';

interface RulesViewProps {
  game: GameDefinition;
  onBackToGame?: () => void;
}

/**
 * Lightweight, safe inline markdown renderer for card rules and fullRulesMarkdown
 * (supports headings H2-H4, bold, italic, inline code, bullet & numbered lists,
 * markdown tables, and paragraphs).
 */
function renderInlineMarkdown(text: string): React.ReactNode[] {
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

/**
 * Picks a sharp, game-specific "Watch Out / Pro Tip" snippet from the game's
 * full rules or setup so every game gets an inviting sticky-note callout.
 */
function getGameWatchOutTip(game: GameDefinition): {
  title: string;
  text: string;
  variant: 'tip' | 'warning';
} {
  const md = game.fullRulesMarkdown || '';
  const lines = md.split('\n').map((l) => l.trim());

  // Look for explicit Tips / Forbidden / Not allowed / Rule callouts in markdown
  const candidate = lines.find(
    (l) =>
      (l.startsWith('- ') || l.startsWith('* ')) &&
      /not allowed|forbidden|tip:|lucky|watch out|bonus|house rule|never|spice|variant/i.test(l)
  );

  if (candidate) {
    const clean = candidate.replace(/^[-*]\s+/, '');
    const isWarning = /not allowed|forbidden|never|penalty|trapdoor/i.test(clean);
    return {
      title: isWarning ? 'Watch Out — Golden Rule!' : 'Tabletop Pro Tip',
      text: clean,
      variant: isWarning ? 'warning' : 'tip',
    };
  }

  // Fallback based on game mode so every game gets a helpful sticky note
  const modeFallback: Record<string, { title: string; text: string; variant: 'tip' | 'warning' }> = {
    Cooperative: {
      title: 'Team Table Tip',
      text: 'Keep markers uncapped and talk out your reasoning together—clear clues beat rushed guesses every time!',
      variant: 'tip',
    },
    'Hidden Role': {
      title: 'Poker-Face Tip',
      text: 'Keep clues tight enough to prove you belong, yet subtle enough not to hand the secret away to the hidden player!',
      variant: 'warning',
    },
    Teams: {
      title: 'Team Huddle Tip',
      text: 'Rotate who holds the marker or reads clues each round so everyone gets a turn in the spotlight!',
      variant: 'tip',
    },
    Competitive: {
      title: 'Tabletop Pro Tip',
      text: 'Flip whiteboards together on **3… 2… 1…** for maximum laughs and zero last-second peeking!',
      variant: 'tip',
    },
  };

  return modeFallback[game.mode] || modeFallback.Competitive;
}

export function RulesView({ game, onBackToGame }: RulesViewProps) {
  const theme = getGameTheme(game.id);
  const themeVars = getGameThemeCssVars(game.id);
  const cardStyleClass = getCardStyleClass(theme.cardStyle);
  const whiteboardExample = getWhiteboardExample(game);
  const watchOutTip = getGameWatchOutTip(game);

  return (
    <div style={themeVars} className="space-y-5">
      {/* 1. Illustrated Rulebook Cover Header */}
      <RulebookCoverHeader game={game} theme={theme} />

      {/* 2. Featured "How a Round Looks" Bespoke Tabletop SVG Illustration Card */}
      <GameRuleIllustrationCard
        slug={game.id}
        gameTitle={game.title}
        theme={theme}
      />

      {/* 3. The Big Idea + Compact Visual Turn-Loop Strip */}
      <section
        className={`relative rounded-2xl p-4 sm:p-5 border-2 shadow-xs ${cardStyleClass}`}
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
        }}
      >
        <RulebookSectionHeader
          icon={<Compass className="w-4 h-4" />}
          title="The Big Idea"
          handNote="Here is the whole game in one breath"
          theme={theme}
          badgeText={game.categories.slice(0, 2).join(' · ')}
        />

        <p
          className="text-[15px] sm:text-base leading-relaxed font-medium mb-4"
          style={{ color: theme.ink }}
        >
          {renderInlineMarkdown(game.cardRules.overview)}
        </p>

        <TurnFlowStrip
          mode={game.mode}
          hasCoopMode={game.hasCoopMode}
          primary={theme.primary}
          secondary={theme.secondary}
          accent={theme.accent}
          surface={theme.pageBg}
          ink={theme.ink}
        />
      </section>

      {/* 4. What You Need & Table Setup */}
      <section
        className="rounded-2xl p-4 sm:p-5 border-2 shadow-xs"
        style={{
          backgroundColor: '#FFFDF9',
          borderColor: theme.border,
        }}
      >
        <RulebookSectionHeader
          icon={<PenTool className="w-4 h-4" />}
          title="What You Need & Setup"
          handNote="Set the table in under a minute"
          theme={theme}
          badgeText={`${game.cardRules.setup.length} Quick Steps`}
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

        <div
          className="mt-4 pt-4 border-t border-dashed"
          style={{ borderColor: theme.border }}
        >
          <p
            className="text-[11px] font-extrabold uppercase tracking-wider mb-2.5"
            style={{ color: theme.badgeText }}
          >
            Table Setup Checklist
          </p>
          <ul className="space-y-2.5">
            {game.cardRules.setup.map((step, i) => (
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
                  className="w-4.5 h-4.5 shrink-0 mt-0.5"
                  style={{ color: theme.secondary }}
                />
                <span>{renderInlineMarkdown(step)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Visual Step-by-Step Turn Flow (All Steps Visible, Varied Rhythm) */}
      <section
        className="rounded-2xl p-4 sm:p-6 border-2 shadow-xs"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
        }}
      >
        <RulebookSectionHeader
          icon={<ClipboardList className="w-4 h-4" />}
          title="Step-by-Step Turn Flow"
          handNote="Follow the numbers around the table"
          theme={theme}
          badgeText={`${game.cardRules.howToPlay.length} Steps`}
        />

        <ol className="relative space-y-3">
          {game.cardRules.howToPlay.map((step, i) => {
            const isEven = i % 2 === 1;
            const isLast = i === game.cardRules.howToPlay.length - 1;
            const numBg = isLast
              ? theme.secondary
              : i === 0
                ? theme.primary
                : isEven
                  ? theme.primaryDark
                  : theme.primary;

            return (
              <li
                key={i}
                className="relative flex items-start gap-3.5 rounded-2xl p-3.5 sm:p-4 border transition-colors"
                style={{
                  backgroundColor: isEven ? theme.pageBg : '#FFFFFF',
                  borderColor: theme.border,
                }}
              >
                {/* Playful oversized numbered badge */}
                <div className="relative flex flex-col items-center shrink-0">
                  <span
                    className="w-9 h-9 rounded-xl font-playful text-sm sm:text-base font-bold flex items-center justify-center shadow-xs tabular-nums"
                    style={{
                      backgroundColor: numBg,
                      color: '#FFFFFF',
                    }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>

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
      </section>

      {/* 6. Illustrated Dry-Erase Whiteboard Example */}
      <section aria-label={`${game.title} dry-erase whiteboard example`}>
        <WhiteboardExampleCard
          eyebrow={whiteboardExample.eyebrow}
          title={whiteboardExample.title}
          lines={whiteboardExample.lines}
          footnote={whiteboardExample.footnote}
          primary={theme.primary}
          accent={theme.accent}
          ink={theme.ink}
        />
      </section>

      {/* 7. Tactile Scorepad / Winning Card */}
      <ScorepadWinningCard
        scoringRules={game.cardRules.scoringAndWin}
        theme={theme}
        renderInline={renderInlineMarkdown}
      />

      {/* 8. Co-op Twist Banner (whenever game supports Co-op) */}
      <CoopTwistBanner game={game} renderInline={renderInlineMarkdown} />

      {/* 9. Pro Tips & Companion App Sticky Notes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        <TapedStickyNote
          title="Companion App Secret Weapon"
          body={renderInlineMarkdown(game.cardRules.appCompanionTip)}
          variant="app"
          tapeColor={theme.accent}
          tilt="left"
        />
        <TapedStickyNote
          title={watchOutTip.title}
          body={renderInlineMarkdown(watchOutTip.text)}
          variant={watchOutTip.variant}
          tapeColor={theme.primary}
          tilt="right"
        />
      </div>

      {/* 10. Full Reference Rules Appendix (Edge Cases, Scoring Tables & House Variants) */}
      {game.fullRulesMarkdown && (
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
                  Full Reference Booklet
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
      )}

      {/* 11. Themed Tactile Back-to-Game CTA */}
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
