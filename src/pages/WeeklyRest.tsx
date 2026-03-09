import { useState, useEffect } from 'react';
import { Calendar, Sparkles, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, addDays, startOfWeek, subWeeks } from 'date-fns';
import { arDZ } from 'date-fns/locale';
import { collection, onSnapshot, query, where, doc, setDoc, deleteDoc, addDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, WeeklyRest as WeeklyRestType } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { Toast } from '../components/Toast';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function WeeklyRest({ user }: { user: any }) {
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [restAssignments, setRestAssignments] = useState<WeeklyRestType[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  
  // Current week start (Thursday to Thursday logic)
  const today = new Date();
  const weekStart = startOfWeek(today, { weekStartsOn: 4 }); // Thursday
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');

  useEffect(() => {
    if (!user) return;

    const qEmp = query(collection(db, 'users'), where('status', '==', 'approved'));
    const unsubscribeEmp = onSnapshot(qEmp, (snapshot) => {
      const emps: UserProfile[] = [];
      snapshot.forEach((doc) => {
        emps.push({ uid: doc.id, ...doc.data() } as UserProfile);
      });
      setEmployees(emps);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'users'));

    const qRest = query(collection(db, 'weekly_rest'), where('weekStart', '==', weekStartStr));
    const unsubscribeRest = onSnapshot(qRest, (snapshot) => {
      const rests: WeeklyRestType[] = [];
      snapshot.forEach((doc) => {
        rests.push({ id: doc.id, ...doc.data() } as WeeklyRestType);
      });
      setRestAssignments(rests);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'weekly_rest');
      setLoading(false);
    });

    return () => {
      unsubscribeEmp();
      unsubscribeRest();
    };
  }, [weekStartStr, user]);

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

  const handleAssign = async (emp: UserProfile, day: 'Friday' | 'Saturday' | 'Both') => {
    if (user.role !== 'admin') return;
    
    const assignmentId = `${emp.uid}_${weekStartStr}`;
    const dayName = day === 'Friday' ? 'الجمعة' : day === 'Saturday' ? 'السبت' : 'الجمعة والسبت';
    
    try {
      await setDoc(doc(db, 'weekly_rest', assignmentId), {
        employeeId: emp.uid,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        weekStart: weekStartStr,
        restDay: day,
        assignedBy: user.uid,
        createdAt: new Date().toISOString()
      });
      setToast({ message: `تم تحديد ${dayName} لـ ${emp.firstName}`, type: 'success' });
    } catch (err) {
      console.error("Error assigning rest:", err);
      handleFirestoreError(err, OperationType.WRITE, `weekly_rest/${assignmentId}`);
      setToast({ message: 'فشل تحديد يوم الراحة', type: 'error' });
    }
  };

  const handleRemove = async (empId: string) => {
    if (user.role !== 'admin') return;
    const assignmentId = `${empId}_${weekStartStr}`;
    try {
      await deleteDoc(doc(db, 'weekly_rest', assignmentId));
    } catch (err) {
      console.error("Error removing assignment:", err);
      handleFirestoreError(err, OperationType.DELETE, `weekly_rest/${assignmentId}`);
    }
  };

  const handleSmartSuggest = async () => {
    if (user.role !== 'admin') return;
    setIsGenerating(true);
    try {
      // Fetch historical data (last 4 weeks) to ensure fairness
      const fourWeeksAgo = format(subWeeks(weekStart, 4), 'yyyy-MM-dd');
      const qHistory = query(collection(db, 'weekly_rest'), where('weekStart', '>=', fourWeeksAgo));
      const historySnap = await getDocs(qHistory);
      
      const historyCounts: Record<string, { Friday: number, Saturday: number }> = {};
      historySnap.forEach(doc => {
        const data = doc.data();
        if (!historyCounts[data.employeeId]) historyCounts[data.employeeId] = { Friday: 0, Saturday: 0 };
        if (data.restDay === 'Friday' || data.restDay === 'Both') historyCounts[data.employeeId].Friday++;
        if (data.restDay === 'Saturday' || data.restDay === 'Both') historyCounts[data.employeeId].Saturday++;
      });

      const batch = writeBatch(db);
      
      // Group employees by their working group to balance each group
      const groups: Record<string, UserProfile[]> = {};
      employees.forEach(emp => {
        const g = emp.group || 'بدون مجموعة';
        if (!groups[g]) groups[g] = [];
        groups[g].push(emp);
      });

      for (const groupName in groups) {
        const emps = groups[groupName];
        
        // Sort employees: those who had more Fridays recently will be pushed to the bottom (to get Saturday)
        emps.sort((a, b) => {
          const aFridays = historyCounts[a.uid]?.Friday || 0;
          const bFridays = historyCounts[b.uid]?.Friday || 0;
          return bFridays - aFridays; 
        });
        
        emps.forEach((emp, index) => {
          // Half gets Saturday, half gets Friday to balance the group
          const assignedDay = index < emps.length / 2 ? 'Saturday' : 'Friday';
          const assignmentId = `${emp.uid}_${weekStartStr}`;
          const docRef = doc(db, 'weekly_rest', assignmentId);
          
          batch.set(docRef, {
            employeeId: emp.uid,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            weekStart: weekStartStr,
            restDay: assignedDay,
            assignedBy: user.uid,
            createdAt: new Date().toISOString(),
            isAutoGenerated: true
          });
        });
      }

      await batch.commit();
      await logActivity('توزيع ذكي', `تم استخدام التوزيع الذكي لأيام الراحة لأسبوع ${weekStartStr}`);
      setToast({ message: 'تم التوزيع الذكي بنجاح بناءً على العدالة والتوازن', type: 'success' });
    } catch (error) {
      console.error("Smart suggest error:", error);
      setToast({ message: 'حدث خطأ أثناء التوزيع الذكي', type: 'error' });
    } finally {
      setIsGenerating(false);
    }
  };

  const getAssignment = (empId: string) => restAssignments.find(a => a.employeeId === empId);

  const stats = {
    friday: restAssignments.filter(a => a.restDay === 'Friday' || a.restDay === 'Both').length,
    saturday: restAssignments.filter(a => a.restDay === 'Saturday' || a.restDay === 'Both').length,
    both: restAssignments.filter(a => a.restDay === 'Both').length,
    unassigned: employees.length - restAssignments.length
  };

  return (
    <div className="space-y-6 pb-24 max-w-3xl mx-auto" dir="rtl">
      {/* Modern Header */}
      <header className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-black text-zinc-900 tracking-tight">الراحة الأسبوعية</h1>
          <p className="text-zinc-500 font-medium mt-1">تنظيم وتوزيع أيام الراحة بذكاء وعدل.</p>
        </div>
        
        {/* Date Card */}
        <div className="bg-gradient-to-l from-emerald-500 to-teal-600 rounded-[24px] p-6 text-white shadow-lg shadow-emerald-200 flex items-center justify-between">
          <div>
            <p className="text-emerald-100 text-sm font-bold mb-1">الأسبوع الحالي</p>
            <h2 className="text-xl font-black">
              {format(weekStart, 'dd MMMM', { locale: arDZ })} - {format(addDays(weekStart, 6), 'dd MMMM', { locale: arDZ })}
            </h2>
          </div>
          <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center">
            <Calendar size={24} className="text-white" />
          </div>
        </div>
      </header>

      {/* Smart Suggestion Button */}
      {user.role === 'admin' && (
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={handleSmartSuggest}
          disabled={isGenerating || employees.length === 0}
          className="w-full bg-zinc-900 text-white rounded-[24px] p-5 font-bold flex items-center justify-center gap-3 shadow-xl shadow-zinc-200 disabled:opacity-70 transition-all"
        >
          {isGenerating ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            <Sparkles size={24} className="text-amber-400" />
          )}
          <span className="text-lg">توزيع ذكي (تلقائي)</span>
        </motion.button>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white rounded-[20px] p-4 border border-zinc-100 shadow-sm text-center">
          <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">الجمعة</p>
          <p className="text-xl font-black text-emerald-600">{stats.friday}</p>
        </div>
        <div className="bg-white rounded-[20px] p-4 border border-zinc-100 shadow-sm text-center">
          <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">السبت</p>
          <p className="text-xl font-black text-blue-600">{stats.saturday}</p>
        </div>
        <div className="bg-white rounded-[20px] p-4 border border-zinc-100 shadow-sm text-center">
          <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">كلاهما</p>
          <p className="text-xl font-black text-purple-600">{stats.both}</p>
        </div>
        <div className="bg-white rounded-[20px] p-4 border border-zinc-100 shadow-sm text-center">
          <p className="text-[10px] font-bold text-zinc-400 uppercase mb-1">متبقي</p>
          <p className="text-xl font-black text-amber-500">{stats.unassigned}</p>
        </div>
      </div>

      {/* Employee List */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-12 text-center text-zinc-500 font-medium">جاري التحميل...</div>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 font-medium bg-white rounded-[24px] border border-zinc-100">لا يوجد موظفون مفعلون حالياً.</div>
        ) : (
          employees.map((emp) => {
            const assignment = getAssignment(emp.uid);
            return (
              <motion.div 
                key={emp.uid} 
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-5 rounded-[24px] border border-zinc-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-[16px] bg-zinc-100 flex items-center justify-center font-black text-zinc-600 text-lg">
                      {emp.firstName?.[0]}
                    </div>
                    <div>
                      <p className="font-bold text-zinc-900 text-lg leading-tight">{emp.firstName} {emp.lastName}</p>
                      <p className="text-xs font-medium text-zinc-500 mt-0.5">{emp.group || 'بدون مجموعة'}</p>
                    </div>
                  </div>
                  {assignment && user.role === 'admin' && (
                    <button 
                      onClick={() => handleRemove(emp.uid)}
                      className="w-10 h-10 rounded-full bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
                
                {/* Modern Segmented Control for Selection */}
                <div className="flex bg-zinc-100/80 p-1.5 rounded-[20px]">
                  {(['Friday', 'Saturday', 'Both'] as const).map(day => {
                    const isSelected = assignment?.restDay === day;
                    const isDisabled = user.role !== 'admin';
                    
                    return (
                      <button
                        key={day}
                        disabled={isDisabled}
                        onClick={() => isSelected ? handleRemove(emp.uid) : handleAssign(emp, day)}
                        className={cn(
                          "flex-1 py-3 text-sm font-bold rounded-[16px] transition-all duration-300",
                          isSelected 
                            ? (day === 'Friday' ? 'bg-emerald-500 text-white shadow-md' 
                             : day === 'Saturday' ? 'bg-blue-500 text-white shadow-md' 
                             : 'bg-purple-500 text-white shadow-md')
                            : "text-zinc-500 hover:text-zinc-700",
                          isDisabled && !isSelected && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        {day === 'Friday' ? 'الجمعة' : day === 'Saturday' ? 'السبت' : 'الجمعة والسبت'}
                      </button>
                    )
                  })}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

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
