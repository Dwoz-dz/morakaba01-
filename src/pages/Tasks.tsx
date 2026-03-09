import { useState, useEffect, FormEvent } from 'react';
import { CheckSquare, ShieldCheck, Fuel, Clock, CheckCircle2, AlertCircle, Filter, Plus, X, CalendarDays, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, onSnapshot, query, orderBy, addDoc, updateDoc, doc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { Toast } from '../components/Toast';

export function Tasks({ user }: { user: any }) {
  const [filter, setFilter] = useState<'all' | 'weapon_check' | 'fuel_voucher'>('all');
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  
  const [newTask, setNewTask] = useState({
    type: 'weapon_check',
    targetType: 'individual', // 'individual', 'group', 'all'
    targetValue: '',
    dueDate: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    if (!user) return;

    // Fetch employees for the dropdown
    if (user.role === 'admin') {
      const qEmps = query(collection(db, 'users'), where('status', '==', 'approved'));
      const unsubscribeEmps = onSnapshot(qEmps, (snap) => {
        const emps: any[] = [];
        snap.forEach(doc => emps.push({ id: doc.id, ...doc.data() }));
        setEmployees(emps);
      });
      
      // Fetch all tasks for admin
      const qTasks = query(collection(db, 'tasks'), orderBy('dueDate', 'asc'));
      const unsubscribeTasks = onSnapshot(qTasks, (snap) => {
        const t: any[] = [];
        snap.forEach(doc => t.push({ id: doc.id, ...doc.data() }));
        setTasks(t);
        setLoading(false);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, 'tasks');
        setLoading(false);
      });

      return () => {
        unsubscribeEmps();
        unsubscribeTasks();
      };
    } else {
      // Fetch only user's tasks
      const qTasks = query(collection(db, 'tasks'), where('employeeId', '==', user.uid), orderBy('dueDate', 'asc'));
      const unsubscribeTasks = onSnapshot(qTasks, (snap) => {
        const t: any[] = [];
        snap.forEach(doc => t.push({ id: doc.id, ...doc.data() }));
        setTasks(t);
        setLoading(false);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, 'tasks');
        setLoading(false);
      });
      return () => unsubscribeTasks();
    }
  }, [user]);

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (newTask.targetType === 'individual' && !newTask.targetValue) {
      setToast({ message: 'يرجى اختيار الموظف', type: 'error' });
      return;
    }
    if (newTask.targetType === 'group' && !newTask.targetValue) {
      setToast({ message: 'يرجى اختيار المجموعة', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      let targetEmployees = [];
      if (newTask.targetType === 'all') {
        targetEmployees = employees;
      } else if (newTask.targetType === 'group') {
        targetEmployees = employees.filter(emp => emp.group === newTask.targetValue);
      } else {
        targetEmployees = employees.filter(emp => emp.id === newTask.targetValue);
      }

      const taskName = newTask.type === 'weapon_check' ? 'مراقبة السلاح' : 'وصل بنزين';
      const notifMessage = newTask.type === 'weapon_check' 
        ? 'يرجى التقدم إلى الفرقة لمراقبة سلاحك الشهري.' 
        : 'يرجى التقدم لاستلام وصل البنزين الخاص بك.';

      const promises = targetEmployees.map(async (emp) => {
        const empName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.username;
        
        // Create task
        await addDoc(collection(db, 'tasks'), {
          type: newTask.type,
          employeeId: emp.id,
          employeeName: empName,
          dueDate: newTask.dueDate,
          status: 'pending',
          createdAt: new Date().toISOString(),
          createdBy: user.uid
        });

        // Create notification
        await addDoc(collection(db, 'notifications'), {
          title: `تذكير: ${taskName}`,
          message: notifMessage,
          targetType: 'individual',
          targetValue: emp.id,
          senderId: user.uid,
          createdAt: new Date().toISOString(),
          readBy: []
        });
      });

      await Promise.all(promises);
      
      // Log activity
      await addDoc(collection(db, 'activity_logs'), {
        action: 'إضافة مهمة',
        details: `تم إضافة مهمة ${taskName} لـ ${newTask.targetType === 'individual' ? 'موظف' : newTask.targetType === 'group' ? 'مجموعة' : 'الجميع'}`,
        user: `${user.firstName || 'Admin'} ${user.lastName || ''}`,
        userId: user.uid,
        createdAt: new Date().toISOString()
      });

      setToast({ message: 'تم إضافة المهام وإرسال الإشعارات بنجاح', type: 'success' });
      setShowNewModal(false);
      setNewTask({
        type: 'weapon_check',
        targetType: 'individual',
        targetValue: '',
        dueDate: new Date().toISOString().split('T')[0]
      });
    } catch (err) {
      console.error("Error adding task:", err);
      handleFirestoreError(err, OperationType.WRITE, 'tasks');
      setToast({ message: 'فشل إضافة المهام', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateMonthlyTasks = async () => {
    setIsSubmitting(true);
    try {
      const promises = employees.flatMap(emp => {
        const empName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.username;
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 7); // Due in 7 days
        const dueDateStr = dueDate.toISOString().split('T')[0];

        return [
          // Weapon Check Task
          addDoc(collection(db, 'tasks'), {
            type: 'weapon_check',
            employeeId: emp.id,
            employeeName: empName,
            dueDate: dueDateStr,
            status: 'pending',
            createdAt: new Date().toISOString(),
            createdBy: user.uid
          }),
          // Weapon Check Notification
          addDoc(collection(db, 'notifications'), {
            title: 'تذكير شهري: مراقبة السلاح',
            message: 'يرجى التقدم إلى الفرقة لمراقبة سلاحك الشهري في أقرب وقت.',
            targetType: 'individual',
            targetValue: emp.id,
            senderId: user.uid,
            createdAt: new Date().toISOString(),
            readBy: []
          }),
          // Fuel Voucher Task
          addDoc(collection(db, 'tasks'), {
            type: 'fuel_voucher',
            employeeId: emp.id,
            employeeName: empName,
            dueDate: dueDateStr,
            status: 'pending',
            createdAt: new Date().toISOString(),
            createdBy: user.uid
          }),
          // Fuel Voucher Notification
          addDoc(collection(db, 'notifications'), {
            title: 'تذكير شهري: وصل البنزين',
            message: 'يرجى التقدم لاستلام وصل البنزين الخاص بك لهذا الشهر.',
            targetType: 'individual',
            targetValue: emp.id,
            senderId: user.uid,
            createdAt: new Date().toISOString(),
            readBy: []
          })
        ];
      });

      await Promise.all(promises);

      await addDoc(collection(db, 'activity_logs'), {
        action: 'توليد مهام الشهر',
        details: `تم توليد مهام المراقبة والبنزين لجميع الموظفين (${employees.length} موظف)`,
        user: `${user.firstName || 'Admin'} ${user.lastName || ''}`,
        userId: user.uid,
        createdAt: new Date().toISOString()
      });

      setToast({ message: 'تم توليد مهام الشهر وإرسال الإشعارات بنجاح', type: 'success' });
      setShowGenerateConfirm(false);
    } catch (err) {
      console.error("Error generating monthly tasks:", err);
      setToast({ message: 'فشل توليد المهام', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteTask = async (taskId: string, employeeName: string, taskType: string) => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), {
        status: 'completed',
        completedAt: new Date().toISOString(),
        completedBy: user.uid
      });
      
      // Log activity
      await addDoc(collection(db, 'activity_logs'), {
        action: 'إنجاز مهمة',
        details: `تم إنجاز مهمة ${taskType === 'weapon_check' ? 'مراقبة سلاح' : 'وصل بنزين'} للموظف ${employeeName}`,
        user: `${user.firstName || 'Admin'} ${user.lastName || ''}`,
        userId: user.uid,
        createdAt: new Date().toISOString()
      });

      setToast({ message: 'تم تأكيد إنجاز المهمة', type: 'success' });
    } catch (err) {
      console.error("Error completing task:", err);
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
      setToast({ message: 'فشل تأكيد المهمة', type: 'error' });
    }
  };

  const filteredTasks = tasks.filter(task => filter === 'all' || task.type === filter);
  
  // Calculate stats
  const weaponTasks = tasks.filter(t => t.type === 'weapon_check');
  const fuelTasks = tasks.filter(t => t.type === 'fuel_voucher');
  const weaponCompleted = weaponTasks.filter(t => t.status === 'completed').length;
  const fuelCompleted = fuelTasks.filter(t => t.status === 'completed').length;
  const overdueTasks = tasks.filter(t => t.status === 'pending' && new Date(t.dueDate) < new Date()).length;

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 tracking-tight">المهام الشهرية</h1>
          <p className="text-sm text-zinc-500 mt-1 font-medium">متابعة مراقبة السلاح وتسليم وصولات البنزين.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select 
            className="bg-white text-zinc-700 border border-zinc-200 px-4 py-2 rounded-xl font-bold text-sm outline-none focus:border-emerald-500 shadow-sm"
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
          >
            <option value="all">الكل</option>
            <option value="weapon_check">مراقبة السلاح</option>
            <option value="fuel_voucher">وصولات البنزين</option>
          </select>
          {user.role === 'admin' && (
            <>
              <button 
                onClick={() => setShowGenerateConfirm(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-sm"
              >
                <CalendarDays size={18} />
                <span className="hidden sm:inline">توليد مهام الشهر</span>
              </button>
              <button 
                onClick={() => setShowNewModal(true)}
                className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <Plus size={18} />
                <span className="hidden sm:inline">إضافة مهمة</span>
              </button>
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-50 p-5 md:p-6 rounded-3xl border border-emerald-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-emerald-100 text-emerald-600 rounded-xl">
              <ShieldCheck size={22} />
            </div>
            <h3 className="font-bold text-emerald-900">مراقبة السلاح</h3>
          </div>
          <p className="text-3xl font-black text-emerald-700 mt-2">{weaponCompleted} <span className="text-lg text-emerald-600/60 font-medium">/ {weaponTasks.length}</span></p>
          <p className="text-xs text-emerald-600 mt-2 font-medium bg-emerald-100/50 inline-block px-2 py-1 rounded-lg">
            {weaponTasks.length > 0 ? `تم إنجاز ${Math.round((weaponCompleted / weaponTasks.length) * 100)}% من المراقبة الشهرية` : 'لا توجد مهام'}
          </p>
        </div>

        <div className="bg-blue-50 p-5 md:p-6 rounded-3xl border border-blue-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
              <Fuel size={22} />
            </div>
            <h3 className="font-bold text-blue-900">Bon d'essence</h3>
          </div>
          <p className="text-3xl font-black text-blue-700 mt-2">{fuelCompleted} <span className="text-lg text-blue-600/60 font-medium">/ {fuelTasks.length}</span></p>
          <p className="text-xs text-blue-600 mt-2 font-medium bg-blue-100/50 inline-block px-2 py-1 rounded-lg">
            {fuelTasks.length > 0 ? `تم تسليم ${Math.round((fuelCompleted / fuelTasks.length) * 100)}% من الوصولات` : 'لا توجد مهام'}
          </p>
        </div>

        <div className="bg-amber-50 p-5 md:p-6 rounded-3xl border border-amber-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-amber-100 text-amber-600 rounded-xl">
              <Clock size={22} />
            </div>
            <h3 className="font-bold text-amber-900">مهام متأخرة</h3>
          </div>
          <p className="text-3xl font-black text-amber-700 mt-2">{overdueTasks}</p>
          <p className="text-xs text-amber-600 mt-2 font-medium bg-amber-100/50 inline-block px-2 py-1 rounded-lg">يرجى المتابعة مع الموظفين المعنيين</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden">
        <div className="p-5 md:p-6 border-b border-zinc-100 flex items-center justify-between">
          <h3 className="font-bold text-zinc-900">قائمة المهام</h3>
          <span className="text-xs font-medium text-zinc-500 bg-zinc-100 px-3 py-1 rounded-full">{filteredTasks.length} مهمة</span>
        </div>
        <div className="divide-y divide-zinc-100">
          {loading ? (
            <div className="p-12 text-center text-zinc-500 font-medium">جاري التحميل...</div>
          ) : filteredTasks.length === 0 ? (
            <div className="p-12 flex flex-col items-center justify-center text-zinc-400">
              <CheckSquare size={48} className="mb-4 opacity-20" />
              <p className="font-medium">لا توجد مهام حالياً.</p>
            </div>
          ) : filteredTasks.map((task) => (
            <div key={task.id} className="p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/80 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${task.type === 'weapon_check' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-blue-50 text-blue-600 border border-blue-100'}`}>
                  {task.type === 'weapon_check' ? <ShieldCheck size={24} /> : <Fuel size={24} />}
                </div>
                <div>
                  <p className="font-bold text-zinc-900 text-sm md:text-base">{task.employeeName}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">{task.type === 'weapon_check' ? 'مراقبة السلاح الشهرية' : 'تسليم bon d\'essence'}</p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto mt-2 sm:mt-0 pt-4 sm:pt-0 border-t sm:border-0 border-zinc-100">
                <div className="text-right">
                  <p className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider mb-0.5">الاستحقاق</p>
                  <p className="text-sm font-bold text-zinc-700">{task.dueDate}</p>
                </div>
                
                {task.status === 'completed' ? (
                  <div className="flex items-center gap-1.5 text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                    <CheckCircle2 size={16} />
                    <span className="text-xs font-bold">مكتمل</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-amber-600 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-100">
                    <AlertCircle size={16} />
                    <span className="text-xs font-bold">معلق</span>
                  </div>
                )}
                
                {user.role === 'admin' && task.status === 'pending' && (
                  <button 
                    onClick={() => handleCompleteTask(task.id, task.employeeName, task.type)}
                    className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm active:scale-95"
                  >
                    تأكيد
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Generate Monthly Tasks Confirm Modal */}
      <AnimatePresence>
        {showGenerateConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowGenerateConfirm(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] p-8 w-full max-w-md relative z-10 shadow-2xl text-center"
              dir="rtl"
            >
              <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                <Bell size={40} />
              </div>
              <h2 className="text-2xl font-black text-zinc-900 mb-3">توليد مهام الشهر</h2>
              <p className="text-sm text-zinc-600 mb-8 leading-relaxed font-medium">
                هل أنت متأكد من رغبتك في توليد مهام "مراقبة السلاح" و "وصولات البنزين" لجميع الموظفين وإرسال إشعارات تنبيهية لهم؟
              </p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowGenerateConfirm(false)}
                  className="flex-1 bg-zinc-100 text-zinc-700 font-bold py-4 rounded-2xl hover:bg-zinc-200 transition-all active:scale-95"
                >
                  إلغاء
                </button>
                <button 
                  onClick={handleGenerateMonthlyTasks}
                  disabled={isSubmitting}
                  className="flex-1 bg-blue-600 text-white font-bold py-4 rounded-2xl hover:bg-blue-700 transition-all disabled:opacity-50 flex items-center justify-center shadow-md shadow-blue-200 active:scale-95"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    'تأكيد وإرسال'
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New Task Modal */}
      <AnimatePresence>
        {showNewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowNewModal(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] p-6 md:p-8 w-full max-w-lg relative z-10 shadow-2xl"
              dir="rtl"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-black text-zinc-900">إضافة مهمة جديدة</h2>
                <button onClick={() => setShowNewModal(false)} className="p-2 bg-zinc-100 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddTask} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700 ml-1">نوع المهمة</label>
                  <select 
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                    value={newTask.type}
                    onChange={e => setNewTask({...newTask, type: e.target.value})}
                  >
                    <option value="weapon_check">مراقبة السلاح</option>
                    <option value="fuel_voucher">وصل بنزين</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700 ml-1">المستهدف</label>
                  <select 
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                    value={newTask.targetType}
                    onChange={e => setNewTask({...newTask, targetType: e.target.value, targetValue: ''})}
                  >
                    <option value="individual">موظف محدد</option>
                    <option value="group">مجموعة محددة</option>
                    <option value="all">جميع الموظفين</option>
                  </select>
                </div>

                {newTask.targetType === 'individual' && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 ml-1">الموظف</label>
                    <select 
                      required
                      className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                      value={newTask.targetValue}
                      onChange={e => setNewTask({...newTask, targetValue: e.target.value})}
                    >
                      <option value="">اختر الموظف...</option>
                      {employees.map(emp => (
                        <option key={emp.id} value={emp.id}>
                          {emp.firstName} {emp.lastName} ({emp.username})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {newTask.targetType === 'group' && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 ml-1">اختر المجموعة</label>
                    <select 
                      required
                      className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                      value={newTask.targetValue}
                      onChange={e => setNewTask({...newTask, targetValue: e.target.value})}
                    >
                      <option value="">اختر...</option>
                      <option value="خليل 21">مجموعة خليل 21</option>
                      <option value="خليل 29">مجموعة خليل 29</option>
                      <option value="فرقة البحث والوقاية">فرقة البحث والوقاية</option>
                    </select>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700 ml-1">تاريخ الاستحقاق</label>
                  <input 
                    type="date" 
                    required
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                    value={newTask.dueDate}
                    onChange={e => setNewTask({...newTask, dueDate: e.target.value})}
                  />
                </div>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl hover:bg-emerald-700 transition-all mt-6 disabled:opacity-50 flex items-center justify-center shadow-md shadow-emerald-200 active:scale-95"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    'إضافة المهمة وإرسال إشعار'
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
