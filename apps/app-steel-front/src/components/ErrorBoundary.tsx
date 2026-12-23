import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '일시적인 오류가 발생했습니다.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[Vera Defense: Steel Front ErrorBoundary]:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] text-[#2D2A26] flex flex-col justify-between items-center p-6 text-center select-none">
          <div className="w-full max-w-sm my-auto bg-white rounded-3xl p-6 border border-[#EBE6DD] shadow-sm space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-black text-[#2D2A26]">
                베라 디펜스 전술 화면을 복구할까요?
              </h2>
              <p className="text-xs text-[#7A756D] leading-relaxed">
                일시적인 렌더링 오류가 감지되었습니다. 보상 코어와 전초기지 강화 기록은 로컬에 안전하게 보관되어 있습니다.
              </p>
              {this.state.errorMessage && (
                <p className="text-[11px] font-mono text-[#7A756D] bg-[#F7F4EE] rounded-lg px-2.5 py-1.5 break-all">
                  {this.state.errorMessage}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>전장 복구 및 다시 시작</span>
            </button>
          </div>
          <p className="text-[10px] text-[#7A756D]">
            © 2026 VeraNex. All rights reserved.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
