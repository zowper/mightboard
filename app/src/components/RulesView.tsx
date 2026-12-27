import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Lightbulb,
  PenTool,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameDefinition } from '../types/game';
import { getAccessibleBadgeBg } from '../utils/colors';

interface RulesViewProps {
  game: GameDefinition;
  onBackToGame?: () => void;
}

/**
 * Lightweight, safe inline markdown renderer for fullRulesMarkdown
 * (supports headings H2-H4, bold, italic, inline code, bullet & numbered lists,
 * markdown tables, and paragraphs).
 */
function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#1F2430]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#F5EFE6] border border-[#E5DFD3] text-[12px] font-mono font-semibold text-[#1F2430]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#1F2430]">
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

function MarkdownBlocks({ content }: { content: string }) {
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
        className={`space-y-1.5 my-3 pl-5 text-sm text-[#374151] leading-relaxed ${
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
        className="my-4 overflow-x-auto rounded-xl border border-[#E5DFD3]"
      >
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3]">
              {header.map((cell, cIdx) => (
                <th
                  key={cIdx}
                  className="py-2.5 px-3.5 text-xs font-extrabold uppercase tracking-wider text-[#1F2430]"
                >
                  {renderInlineMarkdown(cell)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE7DC] bg-white">
            {body.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="py-2.5 px-3.5 text-[#374151]">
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
          className="font-display text-sm font-bold text-[#1F2430] mt-4 mb-1.5 uppercase tracking-wide"
        >
          {renderInlineMarkdown(line.slice(5))}
        </h5>
      );
    } else if (line.startsWith('### ')) {
      flushList(`h3-${idx}`);
      blocks.push(
        <h4
          key={`h3-${idx}`}
          className="font-display text-base font-bold text-[#1F2430] mt-5 mb-2"
        >
          {renderInlineMarkdown(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      flushList(`h2-${idx}`);
      blocks.push(
        <h3
          key={`h2-${idx}`}
          className="font-display text-lg font-bold text-[#1F2430] mt-6 mb-2 pb-1 border-b border-[#EDE7DC]"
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
        <p key={`p-${idx}`} className="text-sm text-[#374151] leading-relaxed my-2.5">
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
  const badgeBg = getAccessibleBadgeBg(game.accentColor);
  const [artFailed, setArtFailed] = useState(false);
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.png`;

  const quickBullets = game.cardRules.howToPlay.slice(0, 3);
  const remainingSteps = game.cardRules.howToPlay.slice(3);

  return (
    <div className="space-y-3.5">
      {/* Compact Game Metadata Header (tucked out of the Play header, cleanly surfaced here) */}
      <section className="cardstock-card rounded-2xl p-4 flex items-start gap-3.5">
        {!artFailed && (
          <div className="w-12 h-16 sm:w-14 sm:h-18 shrink-0 overflow-hidden rounded-xl border border-[#E5DFD3] bg-[#FAF7F2]">
            <img
              src={artworkSrc}
              alt={`${game.title} cover art`}
              onError={() => setArtFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white"
              style={{ backgroundColor: badgeBg }}
            >
              Game #{String(game.number).padStart(2, '0')}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3]">
              {game.mode}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#525B6E] border border-[#E5DFD3]">
              {game.difficulty}
            </span>
          </div>
          <p className="text-sm text-[#374151] leading-snug">{game.tagline}</p>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs font-semibold text-[#1F2430]">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#2563EB]" />
              {game.players} Players
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#047857]" />
              {game.playTime}
            </span>
          </div>
        </div>
      </section>

      {/* Always-Visible Ultra-Short Quick Start (3 Scannable Bullets) */}
      <section className="cardstock-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-2">
          <ClipboardList className="w-4 h-4" style={{ color: badgeBg }} />
          <h2 className="font-display text-lg font-extrabold text-[#1F2430]">Quick Start</h2>
        </div>

        <p className="text-sm text-[#374151] leading-relaxed mb-3.5">
          {renderInlineMarkdown(game.cardRules.overview)}
        </p>

        <ol className="space-y-2.5">
          {quickBullets.map((step, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm text-[#1F2430]">
              <span
                className="w-5 h-5 rounded-full text-[11px] font-extrabold text-white flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                style={{ backgroundColor: badgeBg }}
              >
                {i + 1}
              </span>
              <span className="leading-snug">{renderInlineMarkdown(step)}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Progressive Disclosure Accordion 1: Supplies, Setup & App Tip */}
      <details className="cardstock-card rounded-2xl overflow-hidden">
        <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 bg-[#FAF7F2] hover:bg-[#F5EFE6] transition select-none">
          <span className="flex items-center gap-2 min-w-0">
            <PenTool className="w-4 h-4 shrink-0" style={{ color: badgeBg }} />
            <span className="font-display text-base font-bold text-[#1F2430]">
              Whiteboard Supplies &amp; Setup
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#525B6E] border border-[#E5DFD3] truncate">
              {game.cardRules.setup.length} steps
            </span>
          </span>
          <ChevronDown className="details-chevron w-4 h-4 text-[#525B6E] shrink-0 transition-transform duration-200" />
        </summary>

        <div className="p-4 sm:p-5 border-t border-[#EDE7DC] space-y-4 bg-white">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-3">
              <dt className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Whiteboards
              </dt>
              <dd className="font-semibold text-[#1F2430] mt-0.5">{game.supplies.whiteboards}</dd>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-3">
              <dt className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Dry-Erase Markers
              </dt>
              <dd className="font-semibold text-[#1F2430] mt-0.5">{game.supplies.markers}</dd>
            </div>
          </dl>

          {game.supplies.extras.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                Extras:
              </span>
              {game.supplies.extras.map((extra) => (
                <span
                  key={extra}
                  className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430]"
                >
                  {extra}
                </span>
              ))}
            </div>
          )}

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
              Table Setup
            </h3>
            <ul className="space-y-2">
              {game.cardRules.setup.map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-[#1F2430]">
                  <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                  <span>{renderInlineMarkdown(step)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 flex gap-2.5">
            <Lightbulb className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                Companion App Tip
              </p>
              <p className="text-xs text-[#1E3A8A] mt-0.5 leading-relaxed">
                {renderInlineMarkdown(game.cardRules.appCompanionTip)}
              </p>
            </div>
          </div>
        </div>
      </details>

      {/* Progressive Disclosure Accordion 2: Scoring & Remaining Turn Steps */}
      <details className="cardstock-card rounded-2xl overflow-hidden">
        <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 bg-[#FAF7F2] hover:bg-[#F5EFE6] transition select-none">
          <span className="flex items-center gap-2 min-w-0">
            <Trophy className="w-4 h-4 text-[#B45309] shrink-0" />
            <span className="font-display text-base font-bold text-[#1F2430]">
              {remainingSteps.length > 0 ? 'More Play Steps & Scoring' : 'Scoring & Winning'}
            </span>
          </span>
          <ChevronDown className="details-chevron w-4 h-4 text-[#525B6E] shrink-0 transition-transform duration-200" />
        </summary>

        <div className="p-4 sm:p-5 border-t border-[#EDE7DC] space-y-4 bg-white">
          {remainingSteps.length > 0 && (
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                Continued Turn Flow
              </h3>
              <ol className="space-y-2">
                {remainingSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[#1F2430]">
                    <span
                      className="w-5 h-5 rounded-full text-[11px] font-extrabold text-white flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                      style={{ backgroundColor: badgeBg }}
                    >
                      {i + 4}
                    </span>
                    <span className="leading-snug">{renderInlineMarkdown(step)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#92400E] mb-2">
              Scoring &amp; Winning
            </h3>
            <ul className="space-y-1.5 text-sm text-[#78350F] list-disc pl-5">
              {game.cardRules.scoringAndWin.map((rule, i) => (
                <li key={i}>{renderInlineMarkdown(rule)}</li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      {/* Progressive Disclosure Accordion 3: Full Reference Rules */}
      {game.fullRulesMarkdown && (
        <details className="cardstock-card rounded-2xl overflow-hidden">
          <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 bg-[#FAF7F2] hover:bg-[#F5EFE6] transition select-none">
            <span className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span className="font-display text-base font-bold text-[#1F2430]">
                Full Reference Rules
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#525B6E] border border-[#E5DFD3]">
                Edge cases &amp; variants
              </span>
            </span>
            <ChevronDown className="details-chevron w-4 h-4 text-[#525B6E] shrink-0 transition-transform duration-200" />
          </summary>

          <div className="p-4 sm:p-5 border-t border-[#EDE7DC] bg-white">
            <MarkdownBlocks content={game.fullRulesMarkdown} />
          </div>
        </details>
      )}

      {/* Bottom Back to Game CTA so mobile users don't have to scroll back to the top */}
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
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm sm:text-base font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition active:scale-[0.985]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Game</span>
          </button>
        </div>
      )}
    </div>
  );
}
