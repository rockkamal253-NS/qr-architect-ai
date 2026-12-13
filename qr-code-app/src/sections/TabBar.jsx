import { memo } from 'react';
import { Link, Type, UserSquare2, Mail, Wifi, Calendar, Bitcoin, Smartphone, Layers } from 'lucide-react';
import { cx } from '../utils';

const ICON_MAP = { Link, Type, UserSquare2, Mail, Wifi, Calendar, Bitcoin, Smartphone, Layers };

export const TabBar = memo(function TabBar({ activeTab, onChange }) {
  
  const tabs = [
    { id: 'url', label: 'Link', icon: 'Link' },
    { id: 'social', label: 'Social', icon: 'Layers' },
    { id: 'vcard', label: 'Contact', icon: 'UserSquare2' },
    { id: 'appstore', label: 'App', icon: 'Smartphone' },
    { id: 'email', label: 'Email', icon: 'Mail' },
    { id: 'wifi', label: 'Wi-Fi', icon: 'Wifi' },
    { id: 'crypto', label: 'Crypto', icon: 'Bitcoin' },
    { id: 'event', label: 'Event', icon: 'Calendar' },
    { id: 'text', label: 'Text', icon: 'Type' },
  ];

  return (
    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="QR code type">
      {tabs.map((t) => {
        const TabIcon = ICON_MAP[t.icon];
        const active = activeTab === t.id;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            aria-controls={`panel-${t.id}`}
            onClick={() => onChange(t.id)}
            className={cx(
              'flex items-center gap-1.5 h-9 px-3.5 rounded-full border text-sm font-medium transition-colors whitespace-nowrap',
              active
                ? 'bg-ink border-ink text-paper'
                : 'bg-surface border-line text-muted hover:text-ink hover:border-line-strong'
            )}
          >
            <TabIcon size={15} aria-hidden="true" />
            {t.label}
          </button>
        );
      })}
    </div>
  );
});
