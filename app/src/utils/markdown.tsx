import React from 'react';

/**
 * Lightweight, safe inline markdown renderer for rules text
 * (supports bold, italic, and inline code).
 *
 * Kept in its own small utility module so lightweight consumers like
 * QuickRulesSheet do not pull RulesView and ~230 KB of rulebook SVG
 * illustrations into the main entry bundle.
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
