import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: any;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State;
  props: Props;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
    this.props = props;
  }

  static getDerivedStateFromError(error: any): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  handleReset = () => {
    window.location.reload();
  };

  render() {
    const { hasError, error } = this.state;
    
    if (hasError) {
      let errorMessage = "حدث خطأ غير متوقع في التطبيق.";
      let isPermissionError = false;

      try {
        if (error && error.message) {
          const parsedError = JSON.parse(error.message);
          if (parsedError.error && (parsedError.error.includes('permission-denied') || parsedError.error.includes('insufficient permissions'))) {
            errorMessage = "عذراً، ليس لديك الصلاحيات الكافية للوصول إلى هذه البيانات.";
            isPermissionError = true;
          }
        }
      } catch (e) {
        // Not a JSON error message
      }

      return (
        <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white p-8 rounded-[32px] border border-zinc-200 shadow-xl max-w-md w-full text-center space-y-6">
            <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center mx-auto">
              <AlertTriangle size={40} />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-zinc-900">عذراً، حدث خطأ</h2>
              <p className="text-zinc-500 font-medium leading-relaxed">
                {errorMessage}
              </p>
            </div>

            <button
              onClick={this.handleReset}
              className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-100"
            >
              <RefreshCw size={20} />
              <span>إعادة تحميل التطبيق</span>
            </button>
            
            {isPermissionError && (
              <p className="text-[10px] text-zinc-400">
                إذا كنت تعتقد أن هذا خطأ، يرجى التواصل مع المدير العام.
              </p>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
