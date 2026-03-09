import React, { useState } from 'react';
import { User, Shield, Check, ArrowRight, LogOut } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useNavigate } from 'react-router-dom';

export function ProfileSetup({ user }: { user: any }) {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    rank: '',
    group: 'فرقة البحث والوقاية',
    phone: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const isSuperAdmin = user.email === 'mohcenneddam@gmail.com';
      await setDoc(doc(db, 'users', user.uid), {
        ...user,
        ...formData,
        role: isSuperAdmin ? 'admin' : 'member',
        status: isSuperAdmin ? 'approved' : 'pending',
        createdAt: new Date().toISOString()
      });
      // App.tsx will pick up the change via onSnapshot
    } catch (err) {
      console.error("Error saving profile:", err);
      alert("حدث خطأ أثناء حفظ البيانات. يرجى المحاولة لاحقاً");
    } finally {
      setLoading(false);
    }
  };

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
      <div className="w-full max-w-xl mb-4 flex justify-start">
        <button 
          onClick={handleGoBack}
          className="flex items-center gap-2 text-zinc-500 hover:text-zinc-800 font-bold transition-colors bg-white px-4 py-2 rounded-xl shadow-sm border border-zinc-200"
        >
          <ArrowRight size={18} />
          <span>الرجوع وتسجيل الخروج</span>
        </button>
      </div>

      <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100 overflow-hidden">
        <div className="p-8 bg-emerald-600 text-white text-center">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
            <User size={32} />
          </div>
          <h1 className="text-2xl font-bold">إكمال الملف الشخصي</h1>
          <p className="text-emerald-100 mt-1">يرجى إدخال بياناتك للمرة الأولى</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-zinc-700 block">الاسم</label>
              <input
                type="text"
                required
                disabled={loading}
                className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none disabled:opacity-50"
                value={formData.firstName}
                onChange={(e) => setFormData({...formData, firstName: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-zinc-700 block">اللقب</label>
              <input
                type="text"
                required
                disabled={loading}
                className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none disabled:opacity-50"
                value={formData.lastName}
                onChange={(e) => setFormData({...formData, lastName: e.target.value})}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">الرتبة</label>
            <input
              type="text"
              required
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none disabled:opacity-50"
              value={formData.rank}
              onChange={(e) => setFormData({...formData, rank: e.target.value})}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">المجموعة</label>
            <select
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none bg-white disabled:opacity-50"
              value={formData.group}
              onChange={(e) => setFormData({...formData, group: e.target.value})}
            >
              <option value="خليل 21">مجموعة خليل 21</option>
              <option value="خليل 29">مجموعة خليل 29</option>
              <option value="فرقة البحث والوقاية">فرقة البحث والوقاية</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">رقم الهاتف</label>
            <input
              type="tel"
              required
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none disabled:opacity-50"
              value={formData.phone}
              onChange={(e) => setFormData({...formData, phone: e.target.value})}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 text-white font-bold py-4 rounded-xl hover:bg-emerald-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-200 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <Check size={20} />
            )}
            <span>إرسال الطلب للموافقة</span>
          </button>
        </form>
      </div>
    </div>
  );
}
