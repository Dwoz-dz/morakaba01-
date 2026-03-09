import { Clock, ShieldAlert, LogOut, ArrowRight } from 'lucide-react';
import { auth } from '../firebase';
import { useNavigate } from 'react-router-dom';

export function PendingApproval() {
  const navigate = useNavigate();

  const handleGoBack = async () => {
    try {
      await auth.signOut();
      navigate('/login');
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-4 font-sans" dir="rtl">
      <div className="w-full max-w-md mb-4 flex justify-start">
        <button 
          onClick={handleGoBack}
          className="flex items-center gap-2 text-zinc-500 hover:text-zinc-800 font-bold transition-colors bg-white px-4 py-2 rounded-xl shadow-sm border border-zinc-200"
        >
          <ArrowRight size={18} />
          <span>الرجوع وتسجيل الخروج</span>
        </button>
      </div>

      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100 p-8 text-center space-y-6">
        <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto animate-pulse">
          <Clock size={40} />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-zinc-900">طلبك قيد المراجعة</h1>
          <p className="text-zinc-500 leading-relaxed">
            تم استلام بياناتك بنجاح. يرجى الانتظار حتى يقوم رئيس الفرقة بالموافقة على حسابك لتتمكن من استخدام التطبيق.
          </p>
        </div>

        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 flex items-start gap-3 text-right">
          <ShieldAlert className="text-amber-600 shrink-0" size={20} />
          <p className="text-xs text-amber-700 leading-relaxed">
            إذا استغرق الأمر وقتاً طويلاً، يرجى التواصل مع الإدارة مباشرة.
          </p>
        </div>

        <button
          onClick={() => window.location.reload()}
          className="w-full bg-zinc-900 text-white font-bold py-4 rounded-xl hover:bg-zinc-800 transition-all"
        >
          تحديث الحالة
        </button>

        <button
          onClick={handleGoBack}
          className="w-full flex items-center justify-center gap-2 text-zinc-500 font-bold py-2 hover:text-red-600 transition-all"
        >
          <LogOut size={18} />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );
}
