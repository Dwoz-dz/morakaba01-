import { useState, useEffect } from 'react';
import { History, Search, Download, Clock } from 'lucide-react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { motion } from 'motion/react';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';

interface ActivityLog {
  id: string;
  action: string;
  user: string;
  details: string;
  createdAt: string;
}

export function Logs({ user }: { user: any }) {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') return;

    const q = query(
      collection(db, 'activity_logs'), 
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedLogs: ActivityLog[] = [];
      snapshot.forEach((doc) => {
        fetchedLogs.push({ id: doc.id, ...doc.data() } as ActivityLog);
      });
      setLogs(fetchedLogs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'activity_logs');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const filteredLogs = logs.filter(log => 
    log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.details.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExport = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + "Action,User,Details,Date\n"
      + logs.map(l => `"${l.action}","${l.user}","${l.details}","${l.createdAt}"`).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `BRP_Logs_${new Date().toISOString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">سجل النشاطات</h1>
          <p className="text-zinc-500">تتبع جميع العمليات التي تمت داخل النظام.</p>
        </div>
        <button 
          onClick={handleExport}
          className="bg-white text-zinc-700 border border-zinc-200 px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-zinc-50 transition-colors"
        >
          <Download size={20} />
          <span>تصدير السجل</span>
        </button>
      </header>

      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
          <input
            type="text"
            placeholder="بحث في السجل..."
            className="w-full pr-12 pl-4 py-3 rounded-xl border border-zinc-100 bg-zinc-50 focus:bg-white focus:border-emerald-500 transition-all outline-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
        <div className="divide-y divide-zinc-100">
          {loading ? (
            <div className="p-12 text-center text-zinc-500">جاري تحميل السجل...</div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center text-zinc-500">لا توجد نشاطات مسجلة حالياً.</div>
          ) : filteredLogs.map((log, i) => (
            <motion.div 
              key={log.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-zinc-50/50 transition-colors"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-zinc-100 text-zinc-500 rounded-xl flex items-center justify-center shrink-0">
                  <History size={20} />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                      {log.action}
                    </span>
                    <span className="text-xs text-zinc-400 font-medium flex items-center gap-1">
                      <Clock size={12} />
                      {new Date(log.createdAt).toLocaleString('ar-DZ')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-zinc-900">{log.user}</p>
                  <p className="text-sm text-zinc-500">{log.details}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
