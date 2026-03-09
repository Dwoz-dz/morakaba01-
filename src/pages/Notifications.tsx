import { useState, useEffect, FormEvent } from 'react';
import { Bell, Send, Users, User, MessageSquare, Eye, Clock, X, CheckCircle2, CheckSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, onSnapshot, query, orderBy, addDoc, updateDoc, doc, arrayUnion, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { AppNotification, UserProfile } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';

export function Notifications({ user }: { user: any }) {
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent'>('inbox');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newNotif, setNewNotif] = useState({ title: '', message: '', targetType: 'all' as any, targetValue: '' });
  const [loading, setLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs: AppNotification[] = [];
      snapshot.forEach((doc) => {
        notifs.push({ id: doc.id, ...doc.data() } as AppNotification);
      });
      setNotifications(notifs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const emps: UserProfile[] = [];
      snapshot.forEach((doc) => {
        emps.push({ uid: doc.id, ...doc.data() } as UserProfile);
      });
      setEmployees(emps);
    }, (error) => {
      console.error("Error fetching employees:", error);
    });
    return () => unsubscribe();
  }, [user]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'notifications'), {
        ...newNotif,
        senderId: user.uid,
        createdAt: new Date().toISOString(),
        readBy: []
      });
      setShowNewModal(false);
      setNewNotif({ title: '', message: '', targetType: 'all', targetValue: '' });
    } catch (err) {
      console.error("Error sending notification:", err);
    }
  };

  const markAsRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), {
        readBy: arrayUnion(user.uid)
      });
    } catch (err) {
      console.error("Error marking notification as read:", err);
    }
  };

  const markAllAsRead = async () => {
    setIsMarkingAll(true);
    try {
      const batch = writeBatch(db);
      let count = 0;
      
      notifications.forEach(notif => {
        const isTargeted = 
          notif.targetType === 'all' || 
          (notif.targetType === 'group' && notif.targetValue === user.group) ||
          (notif.targetType === 'individual' && notif.targetValue === user.uid);
          
        const isUnread = !notif.readBy || !notif.readBy.includes(user.uid);
        
        if (isTargeted && isUnread) {
          const notifRef = doc(db, 'notifications', notif.id);
          batch.update(notifRef, {
            readBy: arrayUnion(user.uid)
          });
          count++;
        }
      });

      if (count > 0) {
        await batch.commit();
      }
    } catch (err) {
      console.error("Error marking all as read:", err);
    } finally {
      setIsMarkingAll(false);
    }
  };

  const filteredNotifs = activeTab === 'sent' 
    ? notifications.filter(n => n.senderId === user.uid)
    : notifications.filter(n => {
        if (n.targetType === 'all') return true;
        if (n.targetType === 'group' && n.targetValue === user.group) return true;
        if (n.targetType === 'individual' && n.targetValue === user.uid) return true;
        return false;
      });

  const unreadCount = notifications.filter(n => {
    const isTargeted = 
      n.targetType === 'all' || 
      (n.targetType === 'group' && n.targetValue === user.group) ||
      (n.targetType === 'individual' && n.targetValue === user.uid);
    return isTargeted && (!n.readBy || !n.readBy.includes(user.uid));
  }).length;

  const getReadStats = (notif: AppNotification) => {
    if (notif.targetType === 'individual') {
      return { total: 1, read: notif.readBy?.length || 0 };
    } else if (notif.targetType === 'group') {
      const groupEmps = employees.filter(e => e.group === notif.targetValue).length;
      return { total: groupEmps, read: notif.readBy?.length || 0 };
    } else {
      return { total: employees.length, read: notif.readBy?.length || 0 };
    }
  };

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-zinc-900 tracking-tight">مركز الإشعارات</h1>
          <p className="text-sm text-zinc-500 mt-1 font-medium">إرسال ومتابعة التنبيهات الإدارية.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          {activeTab === 'inbox' && unreadCount > 0 && (
            <button 
              onClick={markAllAsRead}
              disabled={isMarkingAll}
              className="bg-white text-emerald-700 border border-emerald-200 px-6 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-50 transition-colors shadow-sm active:scale-95 w-full sm:w-auto disabled:opacity-50"
            >
              {isMarkingAll ? (
                <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <CheckSquare size={20} />
              )}
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
          {user.role === 'admin' && (
            <button 
              onClick={() => setShowNewModal(true)}
              className="bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200 active:scale-95 w-full sm:w-auto"
            >
              <Send size={20} />
              <span>إرسال إشعار جديد</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex gap-2 p-1.5 bg-zinc-100/80 rounded-2xl w-full md:w-fit overflow-x-auto hide-scrollbar">
        <button 
          onClick={() => setActiveTab('inbox')}
          className={`flex-1 md:flex-none px-6 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${activeTab === 'inbox' ? 'bg-white text-emerald-700 shadow-sm' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200/50'}`}
        >
          الواردة {unreadCount > 0 && <span className="ml-1 bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full text-xs">{unreadCount}</span>}
        </button>
        {user.role === 'admin' && (
          <button 
            onClick={() => setActiveTab('sent')}
            className={`flex-1 md:flex-none px-6 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${activeTab === 'sent' ? 'bg-white text-emerald-700 shadow-sm' : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200/50'}`}
          >
            المرسلة
          </button>
        )}
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-12 text-zinc-500 font-medium">جاري التحميل...</div>
        ) : filteredNotifs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-zinc-400 bg-white rounded-3xl border border-zinc-100 border-dashed">
            <Bell size={48} className="mb-4 opacity-20" />
            <p className="font-medium">لا توجد إشعارات حالياً.</p>
          </div>
        ) : (
          filteredNotifs.map((notif, i) => {
            const isUnread = activeTab === 'inbox' && (!notif.readBy || !notif.readBy.includes(user.uid));
            const stats = activeTab === 'sent' ? getReadStats(notif) : null;
            
            return (
              <motion.div
                key={notif.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`bg-white p-5 md:p-6 rounded-3xl border ${isUnread ? 'border-emerald-200 shadow-md shadow-emerald-100/50 bg-emerald-50/10' : 'border-zinc-200 shadow-sm'} hover:border-emerald-300 transition-all group`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 md:gap-6">
                  <div className="flex items-start gap-4 flex-1">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${isUnread ? 'bg-emerald-100 text-emerald-600 border border-emerald-200' : 'bg-zinc-100 text-zinc-500 border border-zinc-200'}`}>
                      <Bell size={24} />
                    </div>
                    <div className="space-y-1.5 pt-0.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`font-bold text-base md:text-lg ${isUnread ? 'text-emerald-900' : 'text-zinc-900'}`}>{notif.title}</h3>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"></span>
                        )}
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-500 text-[10px] font-bold tracking-wider mr-auto md:mr-2">
                          {notif.targetType === 'all' ? 'الجميع' : notif.targetType === 'individual' ? 'موظف محدد' : notif.targetValue}
                        </span>
                      </div>
                      <p className="text-zinc-600 text-sm leading-relaxed">{notif.message}</p>
                      <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-zinc-400 font-medium">
                        <span className="flex items-center gap-1.5 bg-zinc-50 px-2 py-1 rounded-md">
                          <Clock size={14} />
                          {new Date(notif.createdAt).toLocaleString('ar-DZ')}
                        </span>
                        
                        {activeTab === 'sent' && stats && (
                          <span className="flex items-center gap-1.5 bg-blue-50 text-blue-600 px-2 py-1 rounded-md">
                            <Eye size={14} />
                            قرأها {stats.read} من {stats.total}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isUnread && (
                    <button
                      onClick={() => markAsRead(notif.id)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-50 text-emerald-700 rounded-xl hover:bg-emerald-100 border border-emerald-100 transition-colors text-sm font-bold shrink-0 w-full md:w-auto mt-2 md:mt-0 active:scale-95"
                    >
                      <CheckCircle2 size={18} />
                      تحديد كمقروء
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* New Notification Modal */}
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
                <h2 className="text-2xl font-black text-zinc-900">إرسال إشعار جديد</h2>
                <button onClick={() => setShowNewModal(false)} className="p-2 bg-zinc-100 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSend} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700 ml-1">العنوان</label>
                  <input 
                    type="text" 
                    required
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                    value={newNotif.title}
                    onChange={e => setNewNotif({...newNotif, title: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700 ml-1">الرسالة</label>
                  <textarea 
                    required
                    rows={4}
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none resize-none bg-zinc-50/50 transition-all font-medium"
                    value={newNotif.message}
                    onChange={e => setNewNotif({...newNotif, message: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-zinc-700 ml-1">المستهدف</label>
                  <select 
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                    value={newNotif.targetType}
                    onChange={e => setNewNotif({...newNotif, targetType: e.target.value as any, targetValue: ''})}
                  >
                    <option value="all">الجميع</option>
                    <option value="group">مجموعة محددة</option>
                    <option value="individual">موظف محدد</option>
                  </select>
                </div>
                {newNotif.targetType === 'group' && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 ml-1">اختر المجموعة</label>
                    <select 
                      className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                      value={newNotif.targetValue}
                      onChange={e => setNewNotif({...newNotif, targetValue: e.target.value})}
                      required
                    >
                      <option value="">اختر...</option>
                      <option value="خليل 21">مجموعة خليل 21</option>
                      <option value="خليل 29">مجموعة خليل 29</option>
                      <option value="فرقة البحث والوقاية">فرقة البحث والوقاية</option>
                    </select>
                  </div>
                )}
                {newNotif.targetType === 'individual' && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 ml-1">اختر الموظف</label>
                    <select 
                      className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-zinc-50/50 transition-all font-medium"
                      value={newNotif.targetValue}
                      onChange={e => setNewNotif({...newNotif, targetValue: e.target.value})}
                      required
                    >
                      <option value="">اختر موظفاً...</option>
                      {employees.map(emp => (
                        <option key={emp.uid} value={emp.uid}>
                          {emp.firstName} {emp.lastName} ({emp.group})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button 
                  type="submit"
                  className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl hover:bg-emerald-700 transition-all mt-6 shadow-md shadow-emerald-200 active:scale-95"
                >
                  إرسال الآن
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
