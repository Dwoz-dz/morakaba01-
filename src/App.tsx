import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { WeeklyRest } from './pages/WeeklyRest';
import { Notifications } from './pages/Notifications';
import { Tasks } from './pages/Tasks';
import { Logs } from './pages/Logs';
import { AccountGeneration } from './pages/AccountGeneration';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ProfileSetup } from './pages/ProfileSetup';
import { PendingApproval } from './pages/PendingApproval';
import { UserProfile } from './types';
import { handleFirestoreError, OperationType } from './utils/firestoreError';
import { WifiOff } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (firebaseUser) {
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        unsubscribeProfile = onSnapshot(userDocRef, (docSnap) => {
          const isSuperAdmin = firebaseUser.email === 'mohcenneddam@gmail.com';
          if (docSnap.exists()) {
            const data = docSnap.data() as UserProfile;
            if (isSuperAdmin) {
              setUser({ 
                ...data, 
                role: 'admin', 
                status: 'approved',
                firstName: data.firstName || 'المدير',
                lastName: data.lastName || 'العام'
              });
            } else {
              setUser(data);
            }
          } else {
            setUser({
              uid: firebaseUser.uid,
              username: firebaseUser.email?.split('@')[0] || 'user',
              role: isSuperAdmin ? 'admin' : 'member',
              status: isSuperAdmin ? 'approved' : 'pending',
              firstName: isSuperAdmin ? 'المدير' : undefined,
              lastName: isSuperAdmin ? 'العام' : undefined,
              createdAt: new Date().toISOString()
            } as UserProfile);
          }
          setLoading(false);
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
          setLoading(false);
        });
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-zinc-500 font-medium">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {!isOnline && (
        <div className="fixed top-0 left-0 right-0 bg-red-500 text-white p-2 text-center text-sm font-bold z-[100] flex items-center justify-center gap-2 shadow-md" dir="rtl">
          <WifiOff size={16} />
          <span>لا يوجد اتصال بالإنترنت. التطبيق يتطلب اتصالاً بالإنترنت ليعمل بشكل صحيح.</span>
        </div>
      )}
      <div className={!isOnline ? "pt-10" : ""}>
        <Routes>
          <Route path="/login" element={!auth.currentUser ? <Login /> : <Navigate to="/" replace />} />
          <Route path="/register" element={!auth.currentUser ? <Register /> : <Navigate to="/" replace />} />
          
          <Route path="/*" element={
            !auth.currentUser ? <Navigate to="/login" replace /> :
            !user?.firstName ? <ProfileSetup user={user} /> :
            user?.status === 'pending' ? <PendingApproval /> :
            <Layout user={user} onLogout={() => auth.signOut()}>
              <Routes>
                <Route path="/" element={<Dashboard user={user} />} />
                <Route path="/employees" element={<Employees user={user} />} />
                <Route path="/weekly-rest" element={<WeeklyRest user={user} />} />
                <Route path="/notifications" element={<Notifications user={user} />} />
                <Route path="/tasks" element={<Tasks user={user} />} />
                <Route path="/logs" element={<Logs user={user} />} />
                <Route path="/generation" element={<AccountGeneration user={user} />} />
                <Route path="/settings" element={<Settings user={user} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          } />
        </Routes>
      </div>
    </Router>
  );
}
