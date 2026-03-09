import React, { useState } from 'react';
import { UserPlus, Shield, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { Link, useNavigate } from 'react-router-dom';

export function Register() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (password !== confirmPassword) {
      setError('كلمات المرور غير متطابقة');
      return;
    }

    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }

    setLoading(true);

    try {
      // Firebase requires email, so we append a dummy domain if it's just a username
      const email = username.includes('@') ? username : `${username}@brp-manager.local`;
      
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Create initial profile in Firestore
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        username: username,
        role: 'member',
        status: 'pending',
        createdAt: new Date().toISOString()
      });

      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (err: any) {
      console.error("Registration error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setError('اسم المستخدم هذا مستخدم بالفعل');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('⚠️ خدمة التسجيل غير مفعلة في Firebase Console.');
      } else {
        setError('حدث خطأ أثناء التسجيل: ' + err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 text-center space-y-6 border border-zinc-100">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle size={48} />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900">تم إنشاء الحساب بنجاح!</h1>
          <p className="text-zinc-600">
            لقد تم إرسال طلبك للمدير. يرجى الانتظار حتى تتم الموافقة على حسابك لتتمكن من الدخول.
          </p>
          <p className="text-sm text-zinc-400 italic">سيتم تحويلك لصفحة الدخول خلال لحظات...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-4 font-sans" dir="rtl">
      <div className="w-full max-w-md mb-4 flex justify-start">
        <button 
          onClick={() => navigate('/login')}
          className="flex items-center gap-2 text-zinc-500 hover:text-zinc-800 font-bold transition-colors bg-white px-4 py-2 rounded-xl shadow-sm border border-zinc-200"
        >
          <ArrowRight size={18} />
          <span>الرجوع لتسجيل الدخول</span>
        </button>
      </div>

      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100 overflow-hidden">
        <div className="p-8 bg-emerald-600 text-white text-center">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
            <UserPlus size={32} />
          </div>
          <h1 className="text-2xl font-bold">إنشاء حساب جديد</h1>
          <p className="text-emerald-100 mt-1">انضم إلى نظام إدارة الفرقة</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3 text-sm font-medium border border-red-100">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">اسم المستخدم</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
              placeholder="اختر اسم مستخدم"
              required
              disabled={loading}
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">كلمة المرور</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
              placeholder="••••••••"
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">تأكيد كلمة المرور</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
              placeholder="••••••••"
              required
              disabled={loading}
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
              <UserPlus size={20} />
            )}
            <span>إنشاء الحساب</span>
          </button>

          <div className="text-center pt-2">
            <Link to="/login" className="text-emerald-600 text-sm font-bold hover:underline flex items-center justify-center gap-1">
              <span>لديك حساب بالفعل؟ سجل دخولك</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
