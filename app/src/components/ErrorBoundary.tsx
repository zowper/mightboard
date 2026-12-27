import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string | number;
  title?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Warm-tabletop class ErrorBoundary for lazy-loaded game modules,
 * RulesView, and LeaderboardPanel chunks.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught error:', error, info);
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleTryAgain = (): void => {
    this.setState({ hasError: false, error: null });
  };

  private handleReloadPage = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const heading = this.props.title ?? 'Something tripped on the tabletop';
    const message =
      this.state.error?.message?.trim() ||
      'This view had trouble loading. Try again or reload the page.';

    return (
      <div
        role="alert"
        className="rounded-2xl border-2 border-[#E5D9C5] bg-[#FFFDF9] p-5 sm:p-6 shadow-[0_4px_14px_-6px_rgba(34,29,26,0.14)] text-center max-w-lg mx-auto my-4"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] flex items-center justify-center mx-auto mb-3 shadow-2xs">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A]">
          {heading}
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-[#5C5249] leading-relaxed break-words">
          {message}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={this.handleTryAgain}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-extrabold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border border-[#1D4ED8] btn-tactile"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Try Again</span>
          </button>

          <button
            type="button"
            onClick={this.handleReloadPage}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#FFFDF9] text-[#221D1A] border border-[#CEBFA7] hover:bg-[#F5ECDC] transition"
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            <span>Reload Page</span>
          </button>
        </div>
      </div>
    );
  }
}
