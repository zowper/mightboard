import { Sparkles, X } from 'lucide-react';
import { usePartyRoster } from '../context/PartyContext';

export function HolidayBanner() {
  const { holidayBannerVisible, dismissHolidayBanner } = usePartyRoster();

  if (!holidayBannerVisible) return null;

  return (
    <div className="mb-5 rounded-2xl border-2 border-[#D9B87A] bg-gradient-to-r from-[#FFFDF7] via-[#FDF3DC] to-[#EEF8F2] px-4 py-3.5 sm:px-5 sm:py-4 shadow-[0_4px_0_#DFC79C,0_12px_24px_-12px_rgba(34,29,26,0.18)] relative overflow-hidden">
      {/* Subtle festive confetti motif wash */}
      <div
        className="pointer-events-none absolute inset-0 motif-confetti-burst opacity-80"
        aria-hidden="true"
      />

      {/* Festive gift-ribbon trim along top */}
      <div
        className="absolute top-0 left-0 right-0 h-1.5"
        style={{
          background:
            'repeating-linear-gradient(90deg, #047857 0 28px, #D97706 28px 56px, #BE123C 56px 84px)',
        }}
        aria-hidden="true"
      />

      {/* Subtle decorative corner ribbon bow glow */}
      <div
        className="pointer-events-none absolute -right-10 -bottom-10 w-36 h-36 rounded-full bg-[#F59E0B]/15 blur-xl"
        aria-hidden="true"
      />

      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          {/* Bespoke illustrated gift-box SVG emblem */}
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#FFFDF9] border-2 border-[#047857] shadow-[0_3px_0_rgba(4,120,87,0.22)] flex items-center justify-center shrink-0 -rotate-2">
            <svg
              viewBox="0 0 40 40"
              className="w-8 h-8"
              aria-hidden="true"
              fill="none"
            >
              {/* Gift box body */}
              <rect x="7" y="17" width="26" height="17" rx="3" fill="#FEF3C7" stroke="#221D1A" strokeWidth="2" />
              {/* Gift lid */}
              <rect x="5" y="12" width="30" height="6" rx="2" fill="#E11D48" stroke="#221D1A" strokeWidth="2" />
              {/* Vertical ribbon */}
              <rect x="17.5" y="12" width="5" height="22" fill="#059669" stroke="#221D1A" strokeWidth="1.5" />
              {/* Ribbon bow loops */}
              <path
                d="M20 12C16.5 6 10 7.5 11.5 11.5C12.5 13 17 12.5 20 12Z"
                fill="#F59E0B"
                stroke="#221D1A"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M20 12C23.5 6 30 7.5 28.5 11.5C27.5 13 23 12.5 20 12Z"
                fill="#F59E0B"
                stroke="#221D1A"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Sparkle star */}
              <path d="M33 6l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#D97706" />
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-extrabold text-base sm:text-xl text-[#221D1A] leading-tight">
                Merry Christmas, Melinda!
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#047857] text-white shadow-2xs">
                <Sparkles className="w-3 h-3" />
                33 Games Unwrapped
              </span>
            </div>
            <p className="font-hand text-sm sm:text-base font-bold text-[#78350F] mt-0.5 leading-snug">
              Grab the whiteboards &amp; dry-erase markers — your whole tabletop game shelf is ready to play!
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissHolidayBanner}
          className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] bg-[#FFFDF9]/90 hover:bg-[#FFFDF9] border-2 border-[#E5D9C5] hover:border-[#CEBFA7] shadow-2xs transition shrink-0"
          aria-label="Dismiss Christmas welcome note"
          title="Dismiss note"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
