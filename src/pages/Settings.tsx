import { useState } from 'react';
import { Settings as SettingsIcon, Bell, Shield, User, Smartphone, Info } from 'lucide-react';

export function Settings({ user }: { user: any }) {
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    'إشعارات النظام': true,
    'إشعارات المجموعات': true,
    'المصادقة الثنائية': false,
  });

  const handleToggle = (label: string) => {
    setToggles(prev => ({ ...prev, [label]: !prev[label] }));
  };

  const sections = [
    { 
      title: 'الحساب والملف الشخصي', 
      icon: User, 
      items: [
        { label: 'تعديل البيانات الشخصية', desc: 'الاسم، اللقب، الرتبة' },
        { label: 'تغيير كلمة المرور', desc: 'تحديث كلمة المرور الخاصة بك' }
      ]
    },
    { 
      title: 'الإشعارات', 
      icon: Bell, 
      items: [
        { label: 'إشعارات النظام', desc: 'تنبيهات المهام والراحة الأسبوعية', isToggle: true },
        { label: 'إشعارات المجموعات', desc: 'تنبيهات خاصة بمجموعتك', isToggle: true }
      ]
    },
    { 
      title: 'الأمان', 
      icon: Shield, 
      items: [
        { label: 'المصادقة الثنائية', desc: 'زيادة أمان حسابك', isToggle: true },
        { label: 'سجل الأجهزة', desc: 'الأجهزة التي سجلت الدخول منها' }
      ]
    },
    { 
      title: 'عن التطبيق', 
      icon: Info, 
      items: [
        { label: 'الإصدار', desc: 'v1.0.0 (Beta)' },
        { label: 'سياسة الخصوصية', desc: 'كيفية التعامل مع بياناتك' }
      ]
    }
  ];

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900">الإعدادات</h1>
        <p className="text-zinc-500">تخصيص تفضيلات التطبيق والحساب.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {sections.map((section) => (
          <div key={section.title} className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-zinc-100 bg-zinc-50/50 flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg border border-zinc-200 text-zinc-600">
                <section.icon size={20} />
              </div>
              <h3 className="font-bold text-zinc-900">{section.title}</h3>
            </div>
            <div className="divide-y divide-zinc-100">
              {section.items.map((item) => (
                <button 
                  key={item.label} 
                  onClick={() => item.isToggle && handleToggle(item.label)}
                  className="w-full p-6 flex items-center justify-between hover:bg-zinc-50 transition-colors text-right"
                >
                  <div>
                    <p className="font-bold text-zinc-900 text-sm">{item.label}</p>
                    <p className="text-xs text-zinc-500 mt-1">{item.desc}</p>
                  </div>
                  {item.isToggle ? (
                    <div className={`w-12 h-6 rounded-full p-1 transition-colors ${toggles[item.label] ? 'bg-emerald-600' : 'bg-zinc-200'}`}>
                      <div className={`w-4 h-4 bg-white rounded-full transition-transform ${toggles[item.label] ? '-translate-x-6' : 'translate-x-0'}`} />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-400">
                      <Smartphone size={16} />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
