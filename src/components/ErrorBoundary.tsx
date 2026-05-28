import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const lang = (localStorage.getItem('lang') || 'th') as 'th' | 'en';
      const s = {
        title:  { th: 'เกิดข้อผิดพลาดบางอย่าง',                        en: 'Something went wrong' },
        desc:   { th: 'ขออภัย ระบบกำลังพบปัญหา กรุณาลองใหม่อีกครั้ง',  en: 'Sorry, the system encountered an issue. Please try again.' },
        reload: { th: 'รีโหลดหน้าเว็บ',                                en: 'Reload page' },
      };
      return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-2">{s.title[lang]}</h2>
          <p className="text-gray-600 mb-4">{s.desc[lang]}</p>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            onClick={() => window.location.reload()}
          >
            {s.reload[lang]}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
