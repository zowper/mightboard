import React from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  PenTool,
  Trophy,
  BookOpen,
} from 'lucide-react';
import type { GameDefinition } from '../types/game';
import { getAccessibleBadgeBg } from '../utils/colors';

interface RulesViewProps {
  game: GameDefinition;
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

export function RulesView({ game }: RulesViewProps) {
  const badgeBg = getAccessibleBadgeBg(game.accentColor);

  return (
    <div className="space-y-6">
      {/* Top 2-column grid: Supplies & Quick Whiteboard Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Supplies Card */}
        <section className="lg:col-span-5 cardstock-card rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <PenTool className="w-4 h-4" style={{ color: badgeBg }} />
            <h2 className="font-display text-lg font-bold text-[#1F2430]">
              Whiteboard Supplies
            </h2>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-3">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                Whiteboards
              </dt>
              <dd className="font-semibold text-[#1F2430] mt-0.5">
                {game.supplies.whiteboards}
              </dd>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-3">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                Dry-Erase Markers
              </dt>
              <dd className="font-semibold text-[#1F2430] mt-0.5">
                {game.supplies.markers}
              </dd>
            </div>
            {game.supplies.extras.length > 0 && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-3">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                  Helpful Extras
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {game.supplies.extras.map((extra) => (
                    <span
                      key={extra}
                      className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-white border border-[#D3C9B8] text-[#1F2430]"
                    >
                      {extra}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>

          {/* Companion App Tip */}
          <div className="mt-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 flex gap-2.5">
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
        </section>

        {/* Quick-Start Card Rules */}
        <section className="lg:col-span-7 cardstock-card rounded-2xl p-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <ClipboardList className="w-4 h-4" style={{ color: badgeBg }} />
              <h2 className="font-display text-lg font-bold text-[#1F2430]">
                Quick Start &amp; Overview
              </h2>
            </div>
            <p className="text-sm text-[#374151] leading-relaxed">
              {renderInlineMarkdown(game.cardRules.overview)}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
              1. Setup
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

          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
              2. How to Play
            </h3>
            <ol className="space-y-2">
              {game.cardRules.howToPlay.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-[#1F2430]">
                  <span
                    className="w-5 h-5 rounded-full text-[11px] font-extrabold text-white flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: badgeBg }}
                  >
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{renderInlineMarkdown(step)}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <Trophy className="w-4 h-4 text-[#B45309]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                Scoring &amp; Winning
              </h3>
            </div>
            <ul className="space-y-1.5 text-sm text-[#78350F] list-disc pl-5">
              {game.cardRules.scoringAndWin.map((rule, i) => (
                <li key={i}>{renderInlineMarkdown(rule)}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Full Reference Rules */}
      {game.fullRulesMarkdown && (
        <section className="cardstock-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-2">
            <BookOpen className="w-4 h-4 text-[#2563EB]" />
            <h2 className="font-display text-lg font-bold text-[#1F2430]">
              Full Reference Rules
            </h2>
          </div>
          <MarkdownBlocks content={game.fullRulesMarkdown} />
        </section>
      )}
    </div>
  );
}
