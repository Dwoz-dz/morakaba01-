import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Bell, 
  ClipboardList, 
  History, 
  Settings, 
  LogOut,
  Menu,
  X,
  ShieldCheck,
  MoreHorizontal
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { Toast } from './Toast';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LayoutProps {
  children: React.ReactNode;
  user: any;
  onLogout: () => void;
}

export function Layout({ children, user, onLogout }: LayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [pendingTasksCount, setPendingTasksCount] = useState(0);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(0);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const location = useLocation();
  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (!user) return;
    
    // Tasks listener
    const qTasks = user.role === 'admin'
      ? query(collection(db, 'tasks'), where('status', '==', 'pending'))
      : query(collection(db, 'tasks'), where('employeeId', '==', user.uid), where('status', '==', 'pending'));

    const unsubscribeTasks = onSnapshot(qTasks, (snap) => {
      setPendingTasksCount(snap.size);
    });

    // Notifications listener
    const qNotifs = query(collection(db, 'notifications'));
    const unsubscribeNotifs = onSnapshot(qNotifs, (snap) => {
      let unread = 0;
      
      snap.docChanges().forEach(change => {
        const notif = change.doc.data();
        const isTargeted = 
          notif.targetType === 'all' || 
          (notif.targetType === 'group' && notif.targetValue === user.group) ||
          (notif.targetType === 'individual' && notif.targetValue === user.uid);
          
        if (change.type === 'added' && isTargeted && !isInitialLoad.current && notif.senderId !== user.uid) {
          // Show pop-up for new notifications
          setToast({ message: `إشعار جديد: ${notif.title}`, type: 'success' });
        }
      });

      snap.forEach(doc => {
        const notif = doc.data();
        const isTargeted = 
          notif.targetType === 'all' || 
          (notif.targetType === 'group' && notif.targetValue === user.group) ||
          (notif.targetType === 'individual' && notif.targetValue === user.uid);
        
        const hasRead = notif.readBy && notif.readBy.includes(user.uid);
        
        if (isTargeted && !hasRead) {
          unread++;
        }
      });
      setUnreadNotifsCount(unread);
      
      if (isInitialLoad.current) {
        isInitialLoad.current = false;
      }
    });

    return () => {
      unsubscribeTasks();
      unsubscribeNotifs();
    };
  }, [user]);

  const menuItems = [
    { icon: LayoutDashboard, label: 'الرئيسية', path: '/' },
    { icon: ClipboardList, label: 'المهام', path: '/tasks', badge: pendingTasksCount },
    { icon: Bell, label: 'الإشعارات', path: '/notifications', badge: unreadNotifsCount },
    { icon: Calendar, label: 'الراحة', path: '/weekly-rest' },
    { icon: Users, label: 'الموظفون', path: '/employees', adminOnly: true },
    { icon: History, label: 'السجل', path: '/logs', adminOnly: true },
    { icon: ShieldCheck, label: 'الحسابات', path: '/generation', adminOnly: true },
    { icon: Settings, label: 'الإعدادات', path: '/settings' },
  ];

  const filteredItems = menuItems.filter(item => !item.adminOnly || user.role === 'admin');
  
  // For mobile bottom nav, take first 3 items + "More" button
  const bottomNavItems = filteredItems.slice(0, 3);
  const moreItems = filteredItems.slice(3);

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col md:flex-row font-sans" dir="rtl">
      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-zinc-200 p-4 flex items-center justify-between sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center text-white font-bold shadow-md shadow-emerald-200">B</div>
          <div>
            <h1 className="font-bold text-zinc-900 leading-none">BRP Manager</h1>
            <p className="text-[10px] text-zinc-500 font-medium mt-1">إدارة فرقة البحث والوقاية</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 font-bold border border-zinc-200">
            {user.firstName?.[0] || user.username?.[0]}
          </div>
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 right-0 z-40 w-64 bg-white border-l border-zinc-200 flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-zinc-100">
          <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-emerald-200">B</div>
          <div>
            <h1 className="font-bold text-zinc-900 leading-tight">BRP Manager</h1>
            <p className="text-xs text-zinc-500 font-medium">إدارة فرقة البحث والوقاية</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {filteredItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group",
                  isActive 
                    ? "bg-emerald-50 text-emerald-700 font-semibold" 
                    : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                )}
              >
                <div className="flex items-center gap-3">
                  <item.icon size={20} className={cn(isActive ? "text-emerald-600" : "text-zinc-400 group-hover:text-zinc-600")} />
                  <span>{item.label}</span>
                </div>
                {item.badge ? (
                  <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-100">
          <div className="flex items-center gap-3 px-4 py-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 font-bold border border-zinc-200">
              {user.firstName?.[0]}{user.lastName?.[0]}
            </div>
            <div className="flex-1 min-w-0 text-right">
              <p className="text-sm font-bold text-zinc-900 truncate">{user.firstName} {user.lastName}</p>
              <p className="text-xs text-zinc-500 truncate">{user.rank || 'موظف'}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-xl transition-colors font-medium"
          >
            <LogOut size={20} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8 pb-24 md:pb-12 md:mr-64 w-full">
        <div className="max-w-6xl mx-auto w-full">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 z-40 pb-safe">
        <div className="flex items-center justify-around p-2">
          {bottomNavItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={cn(
                  "flex flex-col items-center justify-center w-16 h-14 rounded-xl relative transition-colors",
                  isActive ? "text-emerald-600" : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50"
                )}
              >
                <item.icon size={22} className={cn("mb-1", isActive && "fill-emerald-50")} />
                <span className="text-[10px] font-medium">{item.label}</span>
                {item.badge ? (
                  <span className="absolute top-1 right-2 w-4 h-4 bg-red-500 text-white text-[9px] font-bold flex items-center justify-center rounded-full border-2 border-white">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
          
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className={cn(
              "flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-colors",
              isMobileMenuOpen ? "text-emerald-600" : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50"
            )}
          >
            <MoreHorizontal size={22} className="mb-1" />
            <span className="text-[10px] font-medium">المزيد</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Menu Bottom Sheet */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="md:hidden fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="md:hidden fixed bottom-[72px] left-0 right-0 bg-white rounded-t-3xl z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] overflow-hidden"
            >
              <div className="w-12 h-1.5 bg-zinc-200 rounded-full mx-auto mt-3 mb-2" />
              
              <div className="p-4 max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {moreItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={cn(
                          "flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all",
                          isActive 
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700" 
                            : "bg-white border-zinc-100 text-zinc-600 hover:border-zinc-200 hover:bg-zinc-50"
                        )}
                      >
                        <item.icon size={24} className={isActive ? "text-emerald-600" : "text-zinc-400"} />
                        <span className="text-sm font-bold">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
                
                <div className="border-t border-zinc-100 pt-4 mt-2">
                  <button
                    onClick={onLogout}
                    className="w-full flex items-center justify-center gap-2 p-4 bg-red-50 text-red-600 rounded-2xl font-bold hover:bg-red-100 transition-colors"
                  >
                    <LogOut size={20} />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Global Toast Notification */}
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
