import React from 'react';
import { AlertTriangle, RefreshCw, Home } from './icons/AdaptiveIcon';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Beklenmeyen bir arayüz hatası oluştu.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  handleRetry = () => {
    const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(
      this.state.errorMessage
    );
    if (isChunkError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--app-bg,#f6f7f9)] text-stone-900 dark:text-white flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--app-card,#ffffff)] border border-[var(--app-border,#e2e8f0)] shadow-xl p-6 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-display font-extrabold tracking-tight text-stone-900 dark:text-white">
                Bir Sorun Oluştu
              </h1>
              <p className="text-sm text-stone-600 dark:text-white/70 leading-relaxed">
                Bu bölüm görüntülenirken beklenmeyen bir hata meydana geldi. Aşağıdaki seçeneklerden biriyle devam edebilirsiniz.
              </p>
            </div>

            {this.state.errorMessage && (
              <div className="px-3.5 py-2.5 rounded-xl bg-stone-100 dark:bg-black/25 border border-stone-200 dark:border-white/10 text-xs text-stone-600 dark:text-white/60 break-words">
                {this.state.errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleRetry}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg,#8a2a43)] text-[var(--brand-active-text,#ffffff)] font-bold text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Tekrar Dene</span>
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-800 dark:text-white font-bold text-sm flex items-center justify-center gap-2 border border-stone-200 dark:border-white/10 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Ana Sayfa</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
