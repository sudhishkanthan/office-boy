import React, { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("React Error Boundary Caught An Exception:", error, errorInfo);
    this.setState({ errorInfo });
  }

  public handleReset = () => {
    localStorage.clear();
    sessionStorage.clear();
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#ebebf0] flex items-center justify-center p-6 text-slate-900 font-sans">
          <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
              ⚠️
            </div>
            <h2 className="text-lg font-bold text-slate-900">Application Initialisation Error</h2>
            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              A runtime exception occurred while loading workspace components.
            </p>
            {this.state.error && (
              <div className="bg-rose-50 text-rose-700 text-left p-3 rounded-lg text-[11px] font-mono overflow-auto max-h-32 border border-rose-200">
                {this.state.error.toString()}
              </div>
            )}
            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 bg-[#215893] text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-900 transition-all cursor-pointer"
              >
                Reload Application
              </button>
              <button
                onClick={this.handleReset}
                className="w-full py-2 bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Clear Cache & Hard Reset
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
