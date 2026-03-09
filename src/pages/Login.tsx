import React, { useState } from 'react';
import { LogIn, Shield, AlertCircle } from 'lucide-react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../firebase';
import { Link } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, doc, limit } from 'firebase/firestore';

export function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const email = username.includes('@') ? username : `${username}@brp-manager.local`;
      
      try {
        // Try standard login first
        await signInWithEmailAndPassword(auth, email, password);
      } catch (loginErr: any) {
        // If standard login fails, check if it's a pre-generated account
        if (loginErr.code === 'auth/user-not-found' || loginErr.code === 'auth/invalid-credential') {
          const q = query(
            collection(db, 'pre_generated_accounts'), 
            where('username', '==', username),
            where('password', '==', password),
            where('status', '==', 'unused'),
            limit(1)
          );
          
          const querySnapshot = await getDocs(q);
          
          if (!querySnapshot.empty) {
            const accDoc = querySnapshot.docs[0];
            // Create real Firebase Auth account
            await createUserWithEmailAndPassword(auth, email, password);
            // Mark as used
            await updateDoc(doc(db, 'pre_generated_accounts', accDoc.id), {
              status: 'used',
              claimedAt: new Date().toISOString()
            });
            return; // Successful login via creation
          }
        }
        throw loginErr; // Re-throw if not a pre-generated account or other error
      }
    } catch (err: any) {
      console.error("Login error:", err);
      if (err.code === 'auth/operation-not-allowed') {
        setError('⚠️ خدمة تسجيل الدخول غير مفعلة. يرجى الذهاب إلى Firebase Console وتفعيل "Email/Password" من قسم Authentication.');
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('اسم المستخدم أو كلمة المرور غير صحيحة');
      } else {
        setError('حدث خطأ أثناء تسجيل الدخول: ' + err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4 font-sans" dir="rtl">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100 overflow-hidden">
        <div className="p-8 bg-emerald-600 text-white text-center">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
            <Shield size={32} />
          </div>
          <h1 className="text-2xl font-bold">BRP Manager</h1>
          <p className="text-emerald-100 mt-1">نظام إدارة فرقة البحث والوقاية</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl flex flex-col gap-2 text-sm font-medium border border-red-100">
              <div className="flex items-center gap-3">
                <AlertCircle size={18} className="shrink-0" />
                <span>{error}</span>
              </div>
              {error.includes('Firebase Console') && (
                <a 
                  href="https://console.firebase.google.com/project/gen-lang-client-0010590396/authentication/providers" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs underline mt-1 text-red-700 hover:text-red-800"
                >
                  اضغط هنا لفتح إعدادات Firebase مباشرة
                </a>
              )}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-bold text-zinc-700 block">اسم المستخدم</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
              placeholder="أدخل اسم المستخدم"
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

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 text-white font-bold py-4 rounded-xl hover:bg-emerald-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <LogIn size={20} />
            )}
            <span>تسجيل الدخول</span>
          </button>

          <div className="text-center pt-2">
            <Link to="/register" className="text-emerald-600 text-sm font-bold hover:underline">
              ليس لديك حساب؟ سجل الآن
            </Link>
          </div>

          <p className="text-center text-xs text-zinc-400">
            إذا لم يكن لديك حساب، يرجى مراجعة رئيس الفرقة.
          </p>
        </form>
      </div>
    </div>
  );
}
