import React, { useState, useEffect, useRef } from 'react';
import { UserPlus, Search, Filter, Edit2, Trash2, CheckCircle, XCircle, UserCheck, X, Save, Upload, FileSpreadsheet } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, onSnapshot, query, doc, updateDoc, deleteDoc, addDoc, serverTimestamp, orderBy, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile } from '../types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { Toast } from '../components/Toast';
import * as XLSX from 'xlsx';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Employees({ user }: { user: any }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<{ id: string, name: string } | null>(null);
  const [showImportPreview, setShowImportPreview] = useState<any[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState({
    username: '',
    firstName: '',
    lastName: '',
    rank: '',
    group: 'فرقة البحث والوقاية',
    phone: ''
  });

  useEffect(() => {
    if (user?.role !== 'admin') return;

    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const emps: UserProfile[] = [];
      snapshot.forEach((doc) => {
        emps.push({ uid: doc.id, ...doc.data() } as UserProfile);
      });
      setEmployees(emps);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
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

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'users'), {
        ...formData,
        role: 'member',
        status: 'pending',
        createdAt: new Date().toISOString(),
        manualEntry: true
      });
      await logActivity('إضافة موظف', `تم إضافة الموظف ${formData.firstName} ${formData.lastName} يدوياً`);
      setToast({ message: 'تم إضافة الموظف بنجاح', type: 'success' });
      setIsModalOpen(false);
      setFormData({
        username: '',
        firstName: '',
        lastName: '',
        rank: '',
        group: 'فرقة البحث والوقاية',
        phone: ''
      });
    } catch (err) {
      console.error("Error adding employee:", err);
      handleFirestoreError(err, OperationType.WRITE, 'users');
      setToast({ message: 'فشل إضافة الموظف', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        
        // Map Excel columns to our format
        const mappedData = data.map((row: any, index: number) => {
          const firstName = row['الاسم'] || row['First Name'] || row['firstname'] || '';
          const lastName = row['اللقب'] || row['Last Name'] || row['lastname'] || '';
          const username = row['اسم المستخدم'] || row['Username'] || row['username'] || '';
          
          const errors: string[] = [];
          if (!firstName) errors.push('الاسم مفقود');
          if (!lastName) errors.push('اللقب مفقود');
          if (!username) errors.push('اسم المستخدم مفقود');

          return {
            id: `temp_${index}`,
            firstName,
            lastName,
            rank: row['الرتبة'] || row['Rank'] || row['rank'] || '',
            group: row['المجموعة'] || row['Group'] || row['group'] || 'فرقة البحث والوقاية',
            phone: row['رقم الهاتف'] || row['Phone'] || row['phone'] || '',
            username,
            errors,
            isValid: errors.length === 0
          };
        }).filter(row => row.firstName || row.lastName || row.username); // Filter out completely empty rows

        // Check for duplicate usernames
        const existingUsernames = new Set(employees.map(emp => emp.username));
        const importedUsernames = new Set();

        mappedData.forEach(row => {
          if (row.username) {
            if (existingUsernames.has(row.username)) {
              row.errors.push('موجود مسبقاً في النظام');
              row.isValid = false;
            } else if (importedUsernames.has(row.username)) {
              row.errors.push('مكرر في الملف');
              row.isValid = false;
            } else {
              importedUsernames.add(row.username);
            }
          }
        });

        if (mappedData.length > 0) {
          setShowImportPreview(mappedData);
        } else {
          setToast({ message: 'الملف فارغ أو لا يحتوي على الأعمدة المطلوبة (الاسم، اللقب، الرتبة)', type: 'error' });
        }
      } catch (error) {
        console.error("Error parsing Excel:", error);
        setToast({ message: 'حدث خطأ أثناء قراءة الملف', type: 'error' });
      }
    };
    reader.readAsBinaryString(file);
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImportConfirm = async () => {
    if (!showImportPreview) return;
    
    const validRows = showImportPreview.filter(row => row.isValid);
    if (validRows.length === 0) {
      setToast({ message: 'لا توجد بيانات صالحة للاستيراد', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      
      validRows.forEach((emp) => {
        const newDocRef = doc(collection(db, 'users'));
        batch.set(newDocRef, {
          firstName: emp.firstName,
          lastName: emp.lastName,
          rank: emp.rank,
          group: emp.group,
          phone: emp.phone,
          username: emp.username,
          role: 'member',
          status: 'pending',
          createdAt: new Date().toISOString(),
          imported: true
        });
      });

      await batch.commit();
      await logActivity('استيراد موظفين', `تم استيراد ${validRows.length} موظف من ملف Excel`);
      setToast({ message: `تم استيراد ${validRows.length} موظف بنجاح`, type: 'success' });
      setShowImportPreview(null);
    } catch (err) {
      console.error("Error importing employees:", err);
      handleFirestoreError(err, OperationType.WRITE, 'users');
      setToast({ message: 'فشل استيراد الموظفين', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async (empId: string, name: string) => {
    try {
      await updateDoc(doc(db, 'users', empId), { status: 'approved' });
      await logActivity('قبول موظف', `تم قبول الموظف ${name}`);
      setToast({ message: `تم قبول ${name} بنجاح`, type: 'success' });
    } catch (err) {
      console.error("Error approving employee:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${empId}`);
      setToast({ message: 'فشل قبول الموظف', type: 'error' });
    }
  };

  const handleReject = async (empId: string, name: string) => {
    try {
      await updateDoc(doc(db, 'users', empId), { status: 'rejected' });
      await logActivity('رفض موظف', `تم رفض الموظف ${name}`);
      setToast({ message: `تم رفض ${name}`, type: 'success' });
    } catch (err) {
      console.error("Error rejecting employee:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${empId}`);
      setToast({ message: 'فشل رفض الموظف', type: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!showDeleteModal) return;
    try {
      await deleteDoc(doc(db, 'users', showDeleteModal.id));
      await logActivity('حذف موظف', `تم حذف الموظف ${showDeleteModal.name}`);
      setToast({ message: 'تم حذف الموظف بنجاح', type: 'success' });
      setShowDeleteModal(null);
    } catch (err) {
      console.error("Error deleting employee:", err);
      handleFirestoreError(err, OperationType.DELETE, `users/${showDeleteModal.id}`);
      setToast({ message: 'فشل حذف الموظف', type: 'error' });
    }
  };

  const filteredEmployees = employees.filter(emp => 
    (emp.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
     emp.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
     emp.username.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">إدارة الموظفين</h1>
          <p className="text-zinc-500">عرض وإدارة جميع موظفي الفرقة.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <input 
            type="file" 
            accept=".xlsx, .xls, .csv" 
            className="hidden" 
            ref={fileInputRef}
            onChange={handleFileUpload}
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-white text-zinc-700 border border-zinc-200 px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-zinc-50 transition-colors shadow-sm"
          >
            <FileSpreadsheet size={20} className="text-emerald-600" />
            <span>استيراد Excel</span>
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100"
          >
            <UserPlus size={20} />
            <span>إضافة موظف جديد</span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
              dir="rtl"
            >
              <div className="p-6 bg-emerald-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserPlus size={24} />
                  <h2 className="text-xl font-bold">إضافة موظف جديد يدوياً</h2>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddEmployee} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 block">اسم المستخدم</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
                      value={formData.username}
                      onChange={(e) => setFormData({...formData, username: e.target.value})}
                      placeholder="مثال: mohamed88"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 block">رقم الهاتف</label>
                    <input
                      type="tel"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      placeholder="06XXXXXXXX"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 block">الاسم</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
                      value={formData.firstName}
                      onChange={(e) => setFormData({...formData, firstName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 block">اللقب</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
                      value={formData.lastName}
                      onChange={(e) => setFormData({...formData, lastName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 block">الرتبة</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none"
                      value={formData.rank}
                      onChange={(e) => setFormData({...formData, rank: e.target.value})}
                      placeholder="مثال: رقيب أول"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 block">المجموعة</label>
                    <select
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none bg-white"
                      value={formData.group}
                      onChange={(e) => setFormData({...formData, group: e.target.value})}
                    >
                      <option value="خليل 21">مجموعة خليل 21</option>
                      <option value="خليل 29">مجموعة خليل 29</option>
                      <option value="فرقة البحث والوقاية">فرقة البحث والوقاية</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-4">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 bg-emerald-600 text-white font-bold py-4 rounded-xl hover:bg-emerald-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-200 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <Save size={20} />
                    )}
                    <span>حفظ الموظف</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 bg-zinc-100 text-zinc-600 font-bold py-4 rounded-xl hover:bg-zinc-200 active:scale-[0.98] transition-all"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
          <input
            type="text"
            placeholder="بحث عن موظف بالاسم أو اللقب..."
            className="w-full pr-12 pl-4 py-3 rounded-xl border border-zinc-100 bg-zinc-50 focus:bg-white focus:border-emerald-500 transition-all outline-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button className="px-6 py-3 rounded-xl border border-zinc-200 text-zinc-600 font-bold flex items-center gap-2 hover:bg-zinc-50 transition-colors">
          <Filter size={20} />
          <span>تصفية</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-500">جاري تحميل البيانات...</div>
        ) : filteredEmployees.length === 0 ? (
          <div className="col-span-full py-12 text-center text-zinc-500">لا يوجد موظفون مطابقون للبحث.</div>
        ) : filteredEmployees.map((emp, index) => (
          <motion.div
            key={emp.uid}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="bg-white rounded-3xl border border-zinc-200 shadow-sm hover:shadow-md transition-all overflow-hidden group"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl font-bold border border-emerald-100">
                    {emp.firstName?.[0] || '?'}{emp.lastName?.[0] || ''}
                  </div>
                  <div className={cn(
                    "absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center",
                    emp.status === 'approved' ? "bg-emerald-500" : 
                    emp.status === 'pending' ? "bg-amber-500" : "bg-red-500"
                  )}>
                    {emp.status === 'approved' ? <CheckCircle size={10} className="text-white" /> : 
                     emp.status === 'pending' ? <Clock size={10} className="text-white" /> : 
                     <XCircle size={10} className="text-white" />}
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button className="p-2 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors">
                    <Edit2 size={16} />
                  </button>
                  <button 
                    onClick={() => setShowDeleteModal({ id: emp.uid, name: `${emp.firstName} ${emp.lastName}` })}
                    className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-zinc-900 text-lg leading-tight">
                  {emp.firstName || emp.username} {emp.lastName || ''}
                </h3>
                <p className="text-sm text-zinc-500 font-medium">@{emp.username}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="bg-zinc-50 p-2 rounded-xl border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">الرتبة</p>
                  <p className="text-sm font-bold text-zinc-700 truncate">{emp.rank || '-'}</p>
                </div>
                <div className="bg-zinc-50 p-2 rounded-xl border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">المجموعة</p>
                  <p className="text-sm font-bold text-zinc-700 truncate">{emp.group || 'غير محدد'}</p>
                </div>
              </div>

              {emp.status === 'pending' && user.role === 'admin' && (
                <div className="flex gap-2 pt-2">
                  <button 
                    onClick={() => handleApprove(emp.uid, `${emp.firstName} ${emp.lastName}`)}
                    className="flex-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                  >
                    <UserCheck size={16} />
                    <span>قبول</span>
                  </button>
                  <button 
                    onClick={() => handleReject(emp.uid, `${emp.firstName} ${emp.lastName}`)}
                    className="flex-1 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                  >
                    <XCircle size={16} />
                    <span>رفض</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Import Preview Modal */}
      {showImportPreview && (
        <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] p-8 max-w-4xl w-full shadow-2xl border border-zinc-100 max-h-[90vh] flex flex-col"
            dir="rtl"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center">
                  <FileSpreadsheet size={32} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-zinc-900">معاينة الاستيراد</h2>
                  <p className="text-zinc-500 font-medium">
                    تم العثور على {showImportPreview.length} موظف 
                    ({showImportPreview.filter(r => r.isValid).length} صالح، {showImportPreview.filter(r => !r.isValid).length} به أخطاء)
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowImportPreview(null)}
                className="p-2 hover:bg-zinc-100 rounded-xl transition-colors text-zinc-400"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-zinc-50 rounded-2xl border border-zinc-200 mb-6">
              <table className="w-full text-right border-collapse">
                <thead className="bg-white sticky top-0 shadow-sm z-10">
                  <tr>
                    <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">الحالة</th>
                    <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">الاسم واللقب</th>
                    <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">الرتبة</th>
                    <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">المجموعة</th>
                    <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">اسم المستخدم</th>
                    <th className="px-6 py-4 text-xs font-black text-zinc-500 uppercase tracking-widest">الأخطاء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {showImportPreview.map((emp, idx) => (
                    <tr key={idx} className={cn("transition-colors", emp.isValid ? "hover:bg-white" : "bg-red-50/50 hover:bg-red-50")}>
                      <td className="px-6 py-3">
                        {emp.isValid ? (
                          <CheckCircle className="text-emerald-500" size={20} />
                        ) : (
                          <XCircle className="text-red-500" size={20} />
                        )}
                      </td>
                      <td className="px-6 py-3 font-bold text-zinc-900">{emp.firstName} {emp.lastName}</td>
                      <td className="px-6 py-3 text-sm text-zinc-600">{emp.rank || '-'}</td>
                      <td className="px-6 py-3 text-sm text-zinc-600">{emp.group || '-'}</td>
                      <td className="px-6 py-3 text-sm font-mono font-bold text-zinc-700">{emp.username || '-'}</td>
                      <td className="px-6 py-3 text-sm text-red-600 font-medium">
                        {!emp.isValid && emp.errors.join('، ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3 mt-auto">
              <button 
                onClick={handleImportConfirm}
                disabled={isSubmitting || showImportPreview.filter(r => r.isValid).length === 0}
                className="flex-1 bg-emerald-600 text-white py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Upload size={20} />
                )}
                <span>تأكيد وحفظ الصالحين ({showImportPreview.filter(r => r.isValid).length})</span>
              </button>
              <button 
                onClick={() => setShowImportPreview(null)}
                className="flex-1 bg-zinc-100 text-zinc-600 py-4 rounded-2xl font-bold hover:bg-zinc-200 transition-all"
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] p-8 max-w-md w-full shadow-2xl border border-zinc-100"
            dir="rtl"
          >
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mb-6">
              <Trash2 size={32} />
            </div>
            <h2 className="text-2xl font-black text-zinc-900 mb-2">حذف الموظف</h2>
            <p className="text-zinc-500 font-medium mb-8">هل أنت متأكد من حذف الموظف <span className="font-bold text-zinc-900">{showDeleteModal.name}</span>؟ سيتم إزالة كافة بياناته من النظام.</p>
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

function Clock({ size, className }: { size: number, className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
  );
}
