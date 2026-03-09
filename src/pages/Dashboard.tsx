import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Bell, 
  ClipboardList, 
  History, 
  ShieldCheck,
  Settings,
  UserCircle
} from 'lucide-react';

interface DashboardProps {
  user: any;
}

export function Dashboard({ user }: DashboardProps) {
  const navigate = useNavigate();

  const menuItems = [
    { icon: LayoutDashboard, label: 'لوحة التحكم', path: '/', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
    { icon: Users, label: 'الموظفون', path: '/employees', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100', adminOnly: true },
    { icon: Calendar, label: 'الراحة الأسبوعية', path: '/weekly-rest', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
    { icon: Bell, label: 'الإشعارات', path: '/notifications', color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-100' },
    { icon: ClipboardList, label: 'المهام', path: '/tasks', color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-100' },
    { icon: History, label: 'سجل النشاطات', path: '/logs', color: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-100', adminOnly: true },
    { icon: ShieldCheck, label: 'توليد الحسابات', path: '/generation', color: 'text-teal-600', bg: 'bg-teal-50', border: 'border-teal-100', adminOnly: true },
    { icon: Settings, label: 'الإعدادات', path: '/settings', color: 'text-zinc-600', bg: 'bg-zinc-100', border: 'border-zinc-200' },
  ];

  const visibleItems = menuItems.filter(item => !item.adminOnly || user?.role === 'admin');

  return (
    <div className="max-w-md mx-auto md:max-w-5xl space-y-6 md:space-y-8 pb-6" dir="rtl">
      {/* Header Section */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-br from-emerald-600 to-teal-800 rounded-3xl p-6 md:p-8 text-white shadow-lg relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M0 40L40 0H20L0 20M40 40V20L20 40" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#pattern)" />
          </svg>
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-emerald-100 text-sm md:text-lg font-medium mb-1">مرحباً بك مجدداً،</p>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight">{user?.firstName} {user?.lastName}</h2>
            <div className="mt-3 md:mt-4 inline-flex items-center gap-2 md:gap-3 bg-white/20 backdrop-blur-md px-3 py-1.5 md:px-4 md:py-2 rounded-xl text-xs md:text-sm border border-white/20 shadow-sm">
              <span className="font-bold">{user?.rank || 'موظف'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300"></span>
              <span className="font-medium">{user?.group || 'فرقة البحث والوقاية'}</span>
            </div>
          </div>
          <div className="w-16 h-16 md:w-20 md:h-20 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/30 shadow-inner">
            <UserCircle size={40} className="text-white md:w-12 md:h-12" />
          </div>
        </div>
      </motion.div>

      {/* Grid Section */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6">
        {visibleItems.map((item, index) => (
          <motion.button
            key={item.path}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            onClick={() => navigate(item.path)}
            className="bg-white p-4 md:p-8 rounded-3xl shadow-sm border border-zinc-100 flex flex-col items-center justify-center gap-3 md:gap-4 hover:shadow-md hover:-translate-y-1 transition-all active:scale-95 group"
          >
            <div className={`w-14 h-14 md:w-20 md:h-20 rounded-2xl flex items-center justify-center ${item.bg} ${item.color} ${item.border} border mb-1 md:mb-2 group-hover:scale-110 transition-transform duration-300`}>
              <item.icon size={28} strokeWidth={1.5} className="md:w-9 md:h-9" />
            </div>
            <span className="font-bold text-zinc-700 text-xs md:text-base text-center">{item.label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
