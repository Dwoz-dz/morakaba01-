import React, { useState, useEffect } from 'react';
import { RefreshCw, Copy, Check, ShieldCheck, UserCircle, Trash2, Search, ExternalLink, Filter, Send, Printer, Share2 } from 'lucide-react';
import { collection, onSnapshot, query, doc, writeBatch, getDocs, deleteDoc, updateDoc, addDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { Toast } from '../components/Toast';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface GeneratedAccount {
  id: string;
  username: string;
  password: string;
  status: 'unused' | 'used' | 'given';
  createdAt: string;
  givenTo?: string;
}

export function AccountGeneration({ user }: { user: any }) {
  const [accounts, setAccounts] = useState<GeneratedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unused' | 'used' | 'given'>('all');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showGiveModal, setShowGiveModal] = useState<{ id: string, username: string } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<{ id: string, username: string } | null>(null);
  const [giveToName, setGiveToName] = useState('');
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (user?.role !== 'admin') return;

    const q = query(collection(db, 'pre_generated_accounts'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const accs: GeneratedAccount[] = [];
      snapshot.forEach((doc) => {
        accs.push({ id: doc.id, ...doc.data() } as GeneratedAccount);
      });
      accs.sort((a, b) => {
        const numA = parseInt(a.username.replace('membre', '')) || 0;
        const numB = parseInt(b.username.replace('membre', '')) || 0;
        return numA - numB;
      });
      setAccounts(accs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'pre_generated_accounts');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  const logActivity = async (action: string, details: string) => {
    try {
      await addDoc(collection(db, 'activity_logs'), {
        action,
        details,
        user: `${user.firstName || 'Admin'} ${user.lastName || ''}`,
        userId: user.uid,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      console.error("Error logging activity:", err);
    }
  };

  const generatePassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let pass = '';
    for (let i = 0; i < 8; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pass;
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setShowConfirmModal(false);
    try {
      // Fetch latest accounts directly from Firestore to ensure correct numbering
      const snapshot = await getDocs(collection(db, 'pre_generated_accounts'));
      const existingAccounts = snapshot.docs.map(doc => doc.data() as GeneratedAccount);
      const existingNumbers = existingAccounts.map(a => parseInt(a.username.replace('membre', '')) || 0);
      let nextNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;

      const batch = writeBatch(db);
      for (let i = 0; i < 60; i++) {
        const username = `membre${nextNum + i}`;
        const password = generatePassword();
        const newDocRef = doc(collection(db, 'pre_generated_accounts'));
        batch.set(newDocRef, {
          username,
          password,
          status: 'unused',
          createdAt: new Date().toISOString()
        });
      }

      await batch.commit();
      await logActivity('توليد حسابات', `تم توليد 60 حساباً جديداً تبدأ من ${nextNum}`);
      setToast({ message: 'تم توليد 60 حساباً بنجاح', type: 'success' });
    } catch (err) {
      console.error("Error generating accounts:", err);
      handleFirestoreError(err, OperationType.WRITE, 'pre_generated_accounts');
      setToast({ message: 'فشل توليد الحسابات', type: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteModal) return;
    try {
      await deleteDoc(doc(db, 'pre_generated_accounts', showDeleteModal.id));
      await logActivity('حذف حساب مولد', `تم حذف الحساب ${showDeleteModal.username}`);
      setToast({ message: 'تم حذف الحساب بنجاح', type: 'success' });
      setShowDeleteModal(null);
    } catch (err) {
      console.error("Error deleting account:", err);
      handleFirestoreError(err, OperationType.DELETE, `pre_generated_accounts/${showDeleteModal.id}`);
      setToast({ message: 'فشل حذف الحساب', type: 'error' });
    }
  };

  const handleMarkAsGiven = async () => {
    if (!showGiveModal) return;
    try {
      await updateDoc(doc(db, 'pre_generated_accounts', showGiveModal.id), {
        status: 'given',
        givenTo: giveToName || 'موظف غير مسمى'
      });
      await logActivity('تسليم حساب', `تم تسليم الحساب ${showGiveModal.username} إلى ${giveToName || 'موظف غير مسمى'}`);
      setToast({ message: 'تم تسليم الحساب بنجاح', type: 'success' });
      setShowGiveModal(null);
      setGiveToName('');
    } catch (err) {
      console.error("Error updating account:", err);
      handleFirestoreError(err, OperationType.UPDATE, `pre_generated_accounts/${showGiveModal.id}`);
      setToast({ message: 'فشل تحديث الحساب', type: 'error' });
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const shareViaWhatsApp = (acc: GeneratedAccount) => {
    const text = `*نظام BRP Manager*\n\nبيانات الدخول الخاصة بك:\n\n*اسم المستخدم:* ${acc.username}\n*كلمة المرور:* ${acc.password}\n\nيرجى تسجيل الدخول وإكمال ملفك الشخصي.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const printAccount = (acc: GeneratedAccount) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html dir="rtl">
        <head>
          <title>وصل حساب - ${acc.username}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; text-align: center; }
            .card { border: 2px dashed #000; padding: 30px; border-radius: 15px; display: inline-block; }
            h1 { color: #059669; margin-bottom: 5px; }
            .label { font-size: 12px; color: #666; margin-top: 15px; }
            .value { font-size: 24px; font-weight: bold; font-family: monospace; }
            .footer { margin-top: 20px; font-size: 10px; color: #999; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>BRP Manager</h1>
            <p>فرقة البحث والوقاية</p>
            <hr>
            <div class="label">اسم المستخدم</div>
            <div class="value">${acc.username}</div>
            <div class="label">كلمة المرور</div>
            <div class="value">${acc.password}</div>
            <div class="footer">تم التوليد في: ${new Date(acc.createdAt).toLocaleDateString('ar-DZ')}</div>
          </div>
          <script>window.print(); window.close();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePrintAll = () => {
    const unused = accounts.filter(a => a.status === 'unused');
    if (unused.length === 0) return alert('لا توجد حسابات جاهزة للطباعة');

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html dir="rtl">
        <head>
          <title>طباعة الحسابات الجاهزة</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
            .card { border: 1px dashed #ccc; padding: 15px; text-align: center; page-break-inside: avoid; }
            .title { font-size: 14px; font-weight: bold; color: #059669; }
            .value { font-size: 18px; font-weight: bold; font-family: monospace; }
            .label { font-size: 10px; color: #666; }
          </style>
        </head>
        <body>
          <h2 style="text-align: center">قائمة الحسابات الجاهزة للتوزيع</h2>
          <div class="grid">
            ${unused.map(acc => `
              <div class="card">
                <div class="title">BRP Manager</div>
                <div class="label">المستخدم</div>
                <div class="value">${acc.username}</div>
                <div class="label">كلمة المرور</div>
                <div class="value">${acc.password}</div>
              </div>
            `).join('')}
          </div>
          <script>window.print(); window.close();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const filteredAccounts = accounts.filter(acc => {
    const matchesSearch = acc.username.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         (acc.givenTo?.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = filterStatus === 'all' || acc.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: accounts.length,
    unused: accounts.filter(a => a.status === 'unused').length,
    used: accounts.filter(a => a.status === 'used').length,
    given: accounts.filter(a => a.status === 'given').length,
  };

  return (
    <div className="space-y-8 font-sans pb-12" dir="rtl">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
              <ShieldCheck size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-zinc-900 tracking-tight">توليد حسابات الموظفين</h1>
              <p className="text-zinc-500 font-medium">نظام التوزيع الآمن والمنظم للولوج إلى التطبيق</p>
            </div>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={handlePrintAll}
            className="flex-1 lg:flex-none bg-white text-zinc-700 border border-zinc-200 px-6 py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-zinc-50 transition-all"
          >
            <Printer size={20} />
            <span>طباعة الكل (الجاهزة)</span>
          </button>
          <button 
            onClick={() => setShowConfirmModal(true)}
            disabled={generating}
            className="flex-1 lg:flex-none bg-emerald-600 text-white px-8 py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-xl shadow-emerald-100 disabled:opacity-50"
          >
            <RefreshCw size={20} className={generating ? 'animate-spin' : ''} />
            <span>توليد 60 حساباً إضافياً</span>
          </button>
        </div>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'إجمالي الحسابات', value: stats.total, color: 'zinc' },
          { label: 'جاهزة للتوزيع', value: stats.unused, color: 'emerald' },
          { label: 'تم تسليمها', value: stats.given, color: 'blue' },
          { label: 'مفعلة حالياً', value: stats.used, color: 'purple' },
        ].map((stat, i) => (
          <div key={i} className={cn(
            "p-5 rounded-3xl border shadow-sm",
            stat.color === 'emerald' ? "bg-emerald-50 border-emerald-100" :
            stat.color === 'blue' ? "bg-blue-50 border-blue-100" :
            stat.color === 'purple' ? "bg-purple-50 border-purple-100" : "bg-white border-zinc-100"
          )}>
            <p className="text-xs font-bold text-zinc-500 mb-1 uppercase tracking-wider">{stat.label}</p>
            <p className={cn(
              "text-3xl font-black",
              stat.color === 'emerald' ? "text-emerald-700" :
              stat.color === 'blue' ? "text-blue-700" :
              stat.color === 'purple' ? "text-purple-700" : "text-zinc-900"
            )}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-3xl border border-zinc-200 shadow-sm flex flex-col lg:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
          <input
            type="text"
            placeholder="بحث عن حساب أو موظف..."
            className="w-full pr-12 pl-4 py-4 rounded-2xl border border-zinc-100 bg-zinc-50 focus:bg-white focus:border-emerald-500 transition-all outline-none font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 lg:pb-0">
          {(['all', 'unused', 'given', 'used'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={cn(
                "px-6 py-4 rounded-2xl font-bold text-sm whitespace-nowrap transition-all border",
                filterStatus === status 
                  ? "bg-zinc-900 text-white border-zinc-900 shadow-lg shadow-zinc-200" 
                  : "bg-white text-zinc-500 border-zinc-200 hover:border-zinc-300"
              )}
            >
              {status === 'all' ? 'الكل' : 
               status === 'unused' ? 'جاهز' : 
               status === 'given' ? 'تم التسليم' : 'مفعل'}
            </button>
          ))}
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white rounded-[32px] border border-zinc-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-bottom border-zinc-200">
                <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">اسم المستخدم</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">كلمة المرور</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">الحالة</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">المستلم</th>
                <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center text-zinc-400 font-medium">جاري مزامنة البيانات...</td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-24 text-center">
                    <UserCircle size={48} className="mx-auto text-zinc-200 mb-4" />
                    <p className="text-zinc-400 font-bold">لا توجد حسابات تطابق بحثك</p>
                  </td>
                </tr>
              ) : filteredAccounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-zinc-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <span className="font-mono font-black text-zinc-900">{acc.username}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-zinc-600 tracking-wider">{acc.password}</span>
                      <button 
                        onClick={() => copyToClipboard(acc.password, acc.id)}
                        className="p-2 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                      >
                        {copiedId === acc.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border",
                      acc.status === 'used' ? "bg-purple-100 text-purple-700 border-purple-200" :
                      acc.status === 'given' ? "bg-blue-100 text-blue-700 border-blue-200" :
                      "bg-emerald-100 text-emerald-700 border-emerald-200"
                    )}>
                      {acc.status === 'used' ? 'مفعل' : 
                       acc.status === 'given' ? 'تم التسليم' : 'جاهز'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {acc.givenTo ? (
                      <span className="text-sm font-bold text-blue-600 flex items-center gap-1">
                        <Send size={12} />
                        {acc.givenTo}
                      </span>
                    ) : (
                      <span className="text-zinc-300 text-xs">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-left">
                    <div className="flex items-center justify-end gap-2">
                      {acc.status === 'unused' && (
                        <button 
                          onClick={() => setShowGiveModal({ id: acc.id, username: acc.username })}
                          className="p-2 text-zinc-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                          title="تحديد مستلم"
                        >
                          <ExternalLink size={18} />
                        </button>
                      )}
                      <button 
                        onClick={() => printAccount(acc)}
                        className="p-2 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                        title="طباعة"
                      >
                        <Printer size={18} />
                      </button>
                      <button 
                        onClick={() => shareViaWhatsApp(acc)}
                        className="p-2 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                        title="واتساب"
                      >
                        <Share2 size={18} />
                      </button>
                      <button 
                        onClick={() => setShowDeleteModal({ id: acc.id, username: acc.username })}
                        className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        title="حذف"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Generation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] p-8 max-w-md w-full shadow-2xl border border-zinc-100"
          >
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
              <RefreshCw size={32} />
            </div>
            <h2 className="text-2xl font-black text-zinc-900 mb-2">توليد حسابات جديدة</h2>
            <p className="text-zinc-500 font-medium mb-8">هل أنت متأكد من توليد 60 حساباً إضافياً؟ سيتم إضافة هذه الحسابات إلى القائمة الحالية.</p>
            <div className="flex gap-3">
              <button 
                onClick={handleGenerate}
                disabled={generating}
                className="flex-1 bg-emerald-600 text-white py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
              >
                {generating ? 'جاري التوليد...' : 'نعم، قم بالتوليد'}
              </button>
              <button 
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 bg-zinc-100 text-zinc-600 py-4 rounded-2xl font-bold hover:bg-zinc-200 transition-all"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] p-8 max-w-md w-full shadow-2xl border border-zinc-100"
          >
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mb-6">
              <Trash2 size={32} />
            </div>
            <h2 className="text-2xl font-black text-zinc-900 mb-2">حذف الحساب</h2>
            <p className="text-zinc-500 font-medium mb-8">هل أنت متأكد من حذف الحساب <span className="font-mono font-bold text-zinc-900">{showDeleteModal.username}</span>؟ لا يمكن التراجع عن هذا الإجراء.</p>
            <div className="flex gap-3">
              <button 
                onClick={handleDelete}
                className="flex-1 bg-red-600 text-white py-4 rounded-2xl font-bold hover:bg-red-700 transition-all"
              >
                حذف نهائي
              </button>
              <button 
                onClick={() => setShowDeleteModal(null)}
                className="flex-1 bg-zinc-100 text-zinc-600 py-4 rounded-2xl font-bold hover:bg-zinc-200 transition-all"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Give Account Modal */}
      {showGiveModal && (
        <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] p-8 max-w-md w-full shadow-2xl border border-zinc-100"
          >
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
              <ExternalLink size={32} />
            </div>
            <h2 className="text-2xl font-black text-zinc-900 mb-2">تسليم حساب</h2>
            <p className="text-zinc-500 font-medium mb-6">أدخل اسم الموظف الذي سيستلم الحساب <span className="font-mono font-bold text-zinc-900">{showGiveModal.username}</span></p>
            
            <input 
              type="text"
              placeholder="اسم الموظف..."
              className="w-full px-6 py-4 rounded-2xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-blue-500 transition-all outline-none font-bold mb-8"
              value={giveToName}
              onChange={(e) => setGiveToName(e.target.value)}
              autoFocus
            />

            <div className="flex gap-3">
              <button 
                onClick={handleMarkAsGiven}
                className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all"
              >
                تأكيد التسليم
              </button>
              <button 
                onClick={() => { setShowGiveModal(null); setGiveToName(''); }}
                className="flex-1 bg-zinc-100 text-zinc-600 py-4 rounded-2xl font-bold hover:bg-zinc-200 transition-all"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <AnimatePresence>
        {toast && (
          <Toast 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToast(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
