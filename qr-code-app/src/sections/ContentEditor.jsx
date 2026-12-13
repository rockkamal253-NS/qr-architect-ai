import { memo, useState } from 'react';
import { Link, Type, UserSquare2, Mail, Wifi, Calendar, Bitcoin, Smartphone, Layers, Globe, MessageCircle, Camera, MessageSquare, Briefcase, Video, User, Building2, MapPin, Phone, Check, AlertCircle, ShieldCheck } from 'lucide-react';
import { useTheme } from '../contexts';
import { cx } from '../utils';
import { Field, Pill } from '../ui-components';
import { TABS } from '../store';

import { safeHttpUrl } from '../constants';

const ICON_MAP = { Link, Type, UserSquare2, Mail, Wifi, Calendar, Bitcoin, Smartphone, Layers };

// Tab field components
const UrlFields = memo(function UrlFields({ inputs, onChange }) {
  return (
    <>
      <Field label="Web address" name="url" placeholder="https://your-brand.com" icon={Globe} colSpan={2}
        value={inputs.url} onChange={onChange} />
      <div className="md:col-span-2 pt-4 mt-2 border-t border-line">
        <h4 className="text-sm font-semibold text-muted mb-4">Campaign tracking (optional)</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Source" name="utmSource" placeholder="newsletter" value={inputs.utmSource} onChange={onChange} />
          <Field label="Medium" name="utmMedium" placeholder="email" value={inputs.utmMedium} onChange={onChange} />
          <Field label="Campaign" name="utmCampaign" placeholder="spring_sale" value={inputs.utmCampaign} onChange={onChange} />
        </div>
      </div>
    </>
  );
});

const TextFields = memo(function TextFields({ inputs, onChange }) {
  return (
    <Field label="Message" name="text" placeholder="Any text, in English or Arabic…" multiline colSpan={2}
      helpText="Limit: 2,331 bytes (1,273 with a logo). English letters use 1 byte, Arabic letters 2."
      value={inputs.text} onChange={onChange} />
  );
});

const EmailFields = memo(function EmailFields({ inputs, onChange }) {
  return (
    <>
      <Field label="Recipient" name="email" placeholder="hello@company.com" icon={Mail} value={inputs.email} onChange={onChange} />
      <Field label="Subject" name="subject" placeholder="Inquiry" icon={Type} value={inputs.subject} onChange={onChange} />
      <Field label="Body" name="body" placeholder="Hi there…" multiline colSpan={2} value={inputs.body} onChange={onChange} />
    </>
  );
});

const WifiFields = memo(function WifiFields({ inputs, onChange }) {
  const { textMuted } = useTheme();
  return (
    <>
      <Field label="Network name (SSID)" name="ssid" placeholder="Office_Guest" icon={Wifi} value={inputs.ssid} onChange={onChange} />
      <Field label="Password" name="password" type="password" placeholder="••••••••" value={inputs.password} onChange={onChange} />
      <Field label="Encryption" name="encryption" value={inputs.encryption} onChange={onChange}
        options={[
          { label: 'WPA / WPA2', value: 'WPA' },
          { label: 'WEP', value: 'WEP' },
          { label: 'None (open)', value: 'nopass' },
        ]} />
      <div className="flex items-center gap-2 mt-7">
        <input type="checkbox" id="hidden" name="hidden" checked={inputs.hidden} onChange={onChange}
          className="w-4 h-4 rounded accent-accent" />
        <label htmlFor="hidden" className={cx('text-sm', textMuted)}>Hidden network</label>
      </div>
    </>
  );
});

const VcardFields = memo(function VcardFields({ inputs, onChange }) {
  return (
    <>
      <Field label="First name" name="firstName" placeholder="Alex" value={inputs.firstName} onChange={onChange} />
      <Field label="Last name" name="lastName" placeholder="Vance" value={inputs.lastName} onChange={onChange} />
      <Field label="Company" name="company" placeholder="Acme Studio" icon={Building2} value={inputs.company} onChange={onChange} />
      <Field label="Job title" name="jobTitle" placeholder="Creative Director" icon={Briefcase} value={inputs.jobTitle} onChange={onChange} />
      <Field label="Work phone" name="workPhone" placeholder="+1 555 0100" icon={Phone} value={inputs.workPhone} onChange={onChange} />
      <Field label="Mobile" name="cellPhone" placeholder="+1 555 0199" icon={Smartphone} value={inputs.cellPhone} onChange={onChange} />
      <Field label="Email" name="email" placeholder="alex@acme.co" icon={Mail} value={inputs.email} onChange={onChange} />
      <Field label="Website" name="website" placeholder="https://acme.co" icon={Globe} value={inputs.website} onChange={onChange} />
      <Field label="Street" name="street" placeholder="123 Market St" icon={MapPin} colSpan={2} value={inputs.street} onChange={onChange} />
      <Field label="City" name="city" placeholder="Brooklyn" value={inputs.city} onChange={onChange} />
      <Field label="State / Region" name="state" placeholder="NY" value={inputs.state} onChange={onChange} />
      <Field label="Postal code" name="zip" placeholder="11201" value={inputs.zip} onChange={onChange} />
      <Field label="Country" name="country" placeholder="USA" value={inputs.country} onChange={onChange} />
    </>
  );
});

const AppstoreFields = memo(function AppstoreFields({ inputs, onChange }) {
  const { textMuted, borderSoft, glassSoft } = useTheme();
  return (
    <>
      <Field label="App Store link (iPhone)" name="iosUrl" placeholder="https://apps.apple.com/..." icon={Smartphone} value={inputs.iosUrl} onChange={onChange} />
      <Field label="Google Play link (Android)" name="androidUrl" placeholder="https://play.google.com/..." icon={Smartphone} value={inputs.androidUrl} onChange={onChange} />
      <div className={cx('md:col-span-2 rounded-lg border px-4 py-3 text-xs flex items-start gap-2', borderSoft, glassSoft, textMuted)}>
        <ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent" />
        <span>With both links, the code opens a small page on this site that sends iPhones to the App Store and Android phones to Google Play.</span>
      </div>
      <div className="md:col-span-2 pt-4 mt-2 border-t border-line">
        <h4 className="text-sm font-semibold text-muted mb-4">Campaign tracking (optional)</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Source" name="utmSource" placeholder="newsletter" value={inputs.utmSource} onChange={onChange} />
          <Field label="Medium" name="utmMedium" placeholder="email" value={inputs.utmMedium} onChange={onChange} />
          <Field label="Campaign" name="utmCampaign" placeholder="spring_sale" value={inputs.utmCampaign} onChange={onChange} />
        </div>
      </div>
    </>
  );
});

const CryptoFields = memo(function CryptoFields({ inputs, onChange }) {
  return (
    <>
      <Field label="Currency" name="coin" value={inputs.coin} onChange={onChange}
        options={[
          { label: 'Bitcoin (BTC)', value: 'bitcoin' },
          { label: 'Ethereum (ETH)', value: 'ethereum' },
          { label: 'Litecoin (LTC)', value: 'litecoin' },
        ]} />
      <Field label={`Amount in ${inputs.coin === 'ethereum' ? 'ETH' : inputs.coin === 'litecoin' ? 'LTC' : 'BTC'} (optional)`} name="amount" placeholder="0.001"
        helpText={inputs.coin === 'ethereum' ? 'Converted to wei for wallets automatically.' : undefined}
        value={inputs.amount} onChange={onChange} />
      <Field label="Wallet address" name="address"
        placeholder={inputs.coin === 'ethereum' ? '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2' : 'bc1q...'}
        icon={Bitcoin} colSpan={2} value={inputs.address} onChange={onChange} />
    </>
  );
});

// A date-only value ("2026-12-24") is invalid in a datetime-local input, and the reverse
const dateValue = (v, allDay) => {
  if (!v) return '';
  if (allDay) return v.slice(0, 10);
  return v.length === 10 ? `${v}T00:00` : v;
};

const EventFields = memo(function EventFields({ inputs, onChange }) {
  const { textMuted } = useTheme();
  return (
    <>
      <Field label="Event title" name="summary" placeholder="Product Launch" icon={Calendar} value={inputs.summary} onChange={onChange} />
      <Field label="Location" name="location" placeholder="Brooklyn Navy Yard" icon={MapPin} value={inputs.location} onChange={onChange} />
      <Field label={inputs.eventAllDay ? 'Start date' : 'Starts'} name="eventStart" type={inputs.eventAllDay ? 'date' : 'datetime-local'}
        value={dateValue(inputs.eventStart, inputs.eventAllDay)} onChange={onChange} />
      <Field label={inputs.eventAllDay ? 'End date (optional)' : 'Ends (optional)'} name="eventEnd" type={inputs.eventAllDay ? 'date' : 'datetime-local'}
        helpText={inputs.eventAllDay ? 'Leave empty for a one-day event.' : 'Leave empty for a 1-hour event.'}
        value={dateValue(inputs.eventEnd, inputs.eventAllDay)} onChange={onChange} />
      <label className={cx('md:col-span-2 flex items-center gap-2 mb-4 text-sm cursor-pointer', textMuted)}>
        <input type="checkbox" name="eventAllDay" checked={inputs.eventAllDay} onChange={onChange} className="w-4 h-4 rounded accent-accent" />
        All-day event
      </label>
      <p className={cx('md:col-span-2 -mt-2 mb-4 text-[11px]', textMuted)}>Times are saved without a time zone, so phones show them in local time.</p>
      <Field label="Description" name="description" placeholder="Details attendees should know…" multiline colSpan={2} value={inputs.description} onChange={onChange} />
    </>
  );
});

const SocialFields = memo(function SocialFields({ inputs, onChange }) {
  const { textMuted } = useTheme();
  const avatarUrl = safeHttpUrl(inputs.socialAvatarUrl);
  const [failedUrl, setFailedUrl] = useState('');
  const showAvatar = avatarUrl && failedUrl !== avatarUrl;

  return (
    <>
      <div className="md:col-span-2 flex items-start gap-4 mb-2">
        <div className={cx('w-16 h-16 mt-6 rounded-full shrink-0 flex items-center justify-center border overflow-hidden',
          'border-line bg-sunken',
          showAvatar ? '' : textMuted)}>
          {showAvatar
            ? <img src={avatarUrl} alt="Avatar" referrerPolicy="no-referrer" className="w-full h-full object-cover" onError={() => setFailedUrl(avatarUrl)} />
            : <User size={24} />}
        </div>
        <div className="flex-1">
          <Field label="Profile photo link (optional)" name="socialAvatarUrl" icon={Globe}
            placeholder="https://…/photo.jpg"
            helpText="Use a public image link (e.g. your GitHub Pages site). It is shown on the page people open after scanning."
            value={inputs.socialAvatarUrl} onChange={onChange} />
        </div>
      </div>
      <Field label="Name or title" name="socialName" placeholder="John Doe" colSpan={2} value={inputs.socialName} onChange={onChange} />
      <Field label="Short bio" name="socialBio" placeholder="Short description about you..." multiline colSpan={2} value={inputs.socialBio} onChange={onChange} />
      <Field label="Facebook profile link" name="socialFacebook" icon={Globe} placeholder="https://facebook.com/..." value={inputs.socialFacebook} onChange={onChange} />
      <Field label="WhatsApp number" name="socialWhatsapp" icon={MessageCircle} placeholder="1234567890" value={inputs.socialWhatsapp} onChange={onChange} />
      <Field label="Instagram username" name="socialInstagram" icon={Camera} placeholder="@username" value={inputs.socialInstagram} onChange={onChange} />
      <Field label="X username" name="socialTwitter" icon={MessageSquare} placeholder="@username" value={inputs.socialTwitter} onChange={onChange} />
      <Field label="LinkedIn link" name="socialLinkedin" icon={Briefcase} placeholder="https://linkedin.com/in/..." value={inputs.socialLinkedin} onChange={onChange} />
      <Field label="YouTube link" name="socialYoutube" icon={Video} placeholder="https://youtube.com/..." value={inputs.socialYoutube} onChange={onChange} />
    </>
  );
});

const TAB_TITLES = {
  url: 'Link to a web page',
  social: 'Social links page',
  vcard: 'Contact card',
  appstore: 'App download',
  email: 'Email',
  wifi: 'Wi-Fi login',
  crypto: 'Crypto payment',
  event: 'Calendar event',
  text: 'Plain text',
};

const TAB_FIELDS = {
  url: UrlFields,
  text: TextFields,
  email: EmailFields,
  wifi: WifiFields,
  vcard: VcardFields,
  appstore: AppstoreFields,
  crypto: CryptoFields,
  event: EventFields,
  social: SocialFields,
};

export const ContentEditor = memo(function ContentEditor({ activeTab, inputs, onInputChange, validation, capacity }) {
  const { glass, textMuted } = useTheme();
  const ActiveIcon = ICON_MAP[TABS.find(t => t.id === activeTab)?.icon] || Link;
  const TabComponent = TAB_FIELDS[activeTab];
  const ValIcon = validation.state === 'valid' ? Check : validation.state === 'invalid' ? AlertCircle : ShieldCheck;

  return (
    <section id={`panel-${activeTab}`} className={cx('rounded-[14px] border', glass)}>
      <div className="px-6 md:px-8 pt-6 pb-1 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-3">
          <ActiveIcon size={20} className="text-muted" aria-hidden="true" />
          <div>
            <h3 className="text-lg font-semibold">{TAB_TITLES[activeTab] || 'Content'}</h3>
            <p className={cx('text-[13px] tabular', capacity.fits ? textMuted : 'text-bad font-medium')}>
              {capacity.bytes.toLocaleString()} of {capacity.max.toLocaleString()} bytes used
              {capacity.level === 'H' ? ' (less room with a logo)' : ''}
              {capacity.fits ? '' : '. Too much for one QR code; shorten the content.'}
            </p>
          </div>
        </div>
        <Pill tone={validation.state} icon={ValIcon}>{validation.message}</Pill>
      </div>
      <div className="px-6 md:px-8 pt-5 pb-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          <TabComponent inputs={inputs} onChange={onInputChange} />
        </div>
      </div>
    </section>
  );
});
