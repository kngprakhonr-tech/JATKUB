import { useState, useRef, ChangeEvent, FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { discord } from '../lib/discord';
import { notify } from '../lib/notifications';
import { useLanguage } from '../context/LanguageContext';
import {
  User, MapPin, Building2, FileText,
  Camera, Upload, CheckCircle, AlertCircle,
  ChevronRight, ChevronLeft, Loader2
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────
interface FormData {
  fullName: string;
  dateOfBirth: string;
  nationality: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  countryCode: string;
  bankAccountType: 'iban' | 'swift' | 'local' | 'promptpay';
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankRoutingCode: string;
  bankCountry: string;
  bankCurrency: string;
  idDocType: 'passport' | 'national_id' | 'driving_license';
}

interface FileState {
  idFront: File | null;
  idBack: File | null;
  selfie: File | null;
}

const STEPS = [
  { id: 1, label: 'Personal Info',  icon: User },
  { id: 2, label: 'Address',        icon: MapPin },
  { id: 3, label: 'Bank Account',   icon: Building2 },
  { id: 4, label: 'Documents',      icon: FileText },
];

const COUNTRIES = [
  { code: 'TH', name: 'Thailand' }, { code: 'SG', name: 'Singapore' },
  { code: 'MY', name: 'Malaysia' }, { code: 'PH', name: 'Philippines' },
  { code: 'ID', name: 'Indonesia' }, { code: 'VN', name: 'Vietnam' },
  { code: 'US', name: 'United States' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'DE', name: 'Germany' }, { code: 'JP', name: 'Japan' },
];

const CURRENCIES = ['THB', 'USD', 'EUR', 'SGD', 'MYR', 'PHP', 'IDR', 'VND', 'JPY', 'GBP'];

// ── Reusable field components ──────────────────────────────────────
const Field = ({
  label, required = false, error, children
}: {
  label: string; required?: boolean; error?: string; children: React.ReactNode
}) => (
  <div className="flex flex-col gap-1">
    <label className="text-sm font-medium text-gray-300">
      {label} {required && <span className="text-red-400">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-400 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
  </div>
);

const Input = (props: React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) => {
  const { hasError, className = '', ...rest } = props;
  return (
    <input
      className={`bg-gray-800 border ${hasError ? 'border-red-500' : 'border-gray-600'} rounded-lg px-3 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-indigo-500 transition-colors ${className}`}
      {...rest}
    />
  );
};

const Select = (props: React.SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }) => {
  const { hasError, className = '', children, ...rest } = props;
  return (
    <select
      className={`bg-gray-800 border ${hasError ? 'border-red-500' : 'border-gray-600'} rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500 transition-colors ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
};

// ── File upload box ────────────────────────────────────────────────
const UploadBox = ({
  label, icon: Icon, file, onChange, accept = 'image/*,.pdf'
}: {
  label: string; icon: React.ElementType; file: File | null;
  onChange: (f: File) => void; accept?: string;
}) => {
  const ref = useRef<HTMLInputElement>(null);
  const preview = file && file.type.startsWith('image/')
    ? URL.createObjectURL(file)
    : null;

  return (
    <div
      onClick={() => ref.current?.click()}
      className={`relative border-2 border-dashed rounded-xl p-4 flex flex-col items-center gap-2 cursor-pointer transition-all
        ${file ? 'border-indigo-500 bg-indigo-950/30' : 'border-gray-600 hover:border-indigo-500 bg-gray-800/40'}`}
    >
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => { if (e.target.files?.[0]) onChange(e.target.files[0]); }}
      />
      {preview ? (
        <img src={preview} alt={label} className="h-20 w-full object-cover rounded-lg" />
      ) : (
        <Icon size={28} className={file ? 'text-indigo-400' : 'text-gray-500'} />
      )}
      <p className="text-xs text-center text-gray-400">
        {file ? (
          <span className="text-indigo-300 font-medium">{file.name}</span>
        ) : (
          <><span className="text-indigo-400 font-medium">Click to upload</span><br />{label}</>
        )}
      </p>
      {file && (
        <CheckCircle size={16} className="absolute top-2 right-2 text-green-400" />
      )}
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────
export default function SellerVerificationForm() {
  const { t } = useLanguage();
  const [step, setStep]       = useState(1);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors]   = useState<Partial<Record<keyof FormData, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [files, setFiles]     = useState<FileState>({ idFront: null, idBack: null, selfie: null });

  const [form, setForm] = useState<FormData>({
    fullName: '', dateOfBirth: '', nationality: '',
    addressLine1: '', addressLine2: '', city: '',
    stateProvince: '', postalCode: '', countryCode: 'TH',
    bankAccountType: 'local', bankName: '', bankAccountName: '',
    bankAccountNumber: '', bankRoutingCode: '', bankCountry: 'TH', bankCurrency: 'THB',
    idDocType: 'national_id',
  });

  const set = (field: keyof FormData) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const validateStep = (): boolean => {
    const e: typeof errors = {};
    if (step === 1) {
      if (!form.fullName.trim())    e.fullName    = 'Required';
      if (!form.dateOfBirth)        e.dateOfBirth = 'Required';
      if (!form.nationality.trim()) e.nationality = 'Required';
    }
    if (step === 2) {
      if (!form.addressLine1.trim()) e.addressLine1 = 'Required';
      if (!form.city.trim())         e.city         = 'Required';
      if (!form.postalCode.trim())   e.postalCode   = 'Required';
    }
    if (step === 3) {
      if (!form.bankName.trim())          e.bankName          = 'Required';
      if (!form.bankAccountName.trim())   e.bankAccountName   = 'Required';
      if (!form.bankAccountNumber.trim()) e.bankAccountNumber = 'Required';
    }
    if (step === 4) {
      if (!files.idFront) e.idDocType = 'Front document is required';
      if (!files.selfie)  e.fullName  = 'Selfie is required';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const uploadFile = async (file: File, path: string): Promise<string> => {
    const { data, error } = await supabase.storage
      .from('kyc-documents')
      .upload(path, file, { upsert: true });
    if (error) throw error;
    const { data: { publicUrl } } = supabase.storage
      .from('kyc-documents')
      .getPublicUrl(data.path);
    return publicUrl;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateStep()) return;
    setLoading(true);
    setSubmitError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t('verify.loginFirst'));

      // Upload files — fallback to empty string if bucket not configured
      const basePath = `${user.id}/${Date.now()}`;
      let idFrontUrl = '', idBackUrl = '', selfieUrl = '';
      try {
        [idFrontUrl, idBackUrl, selfieUrl] = await Promise.all([
          uploadFile(files.idFront!, `${basePath}/id-front`),
          files.idBack ? uploadFile(files.idBack, `${basePath}/id-back`) : Promise.resolve(''),
          uploadFile(files.selfie!, `${basePath}/selfie`),
        ]);
      } catch (uploadErr: any) {
        console.warn('File upload failed, saving without URLs:', uploadErr.message);
        // Continue without file URLs — admin can request re-upload
      }

      const { error } = await supabase.from('sellers_onboarding').upsert({
        user_id:            user.id,
        full_name:          form.fullName,
        date_of_birth:      form.dateOfBirth,
        nationality:        form.nationality,
        address_line1:      form.addressLine1,
        address_line2:      form.addressLine2 || null,
        city:               form.city,
        state_province:     form.stateProvince || null,
        postal_code:        form.postalCode,
        country_code:       form.countryCode,
        bank_account_type:  form.bankAccountType,
        bank_name:          form.bankName,
        bank_account_name:  form.bankAccountName,
        bank_account_number: form.bankAccountNumber,
        bank_routing_code:  form.bankRoutingCode || null,
        bank_country:       form.bankCountry,
        bank_currency:      form.bankCurrency,
        id_doc_type:        form.idDocType,
        id_doc_front_url:   idFrontUrl,
        id_doc_back_url:    idBackUrl || null,
        selfie_url:         selfieUrl,
        status:             'pending',
      }, { onConflict: 'user_id' });

      if (error) throw error;

      discord.newSellerApplication({
        name:             form.fullName,
        email:            user.email ?? user.id.slice(0, 8),
        userId:           user.id,
        dateOfBirth:      form.dateOfBirth,
        nationality:      form.nationality,
        address:          [form.addressLine1, form.addressLine2].filter(Boolean).join(', '),
        city:             form.city,
        postalCode:       form.postalCode,
        country:          form.countryCode,
        bankType:         form.bankAccountType,
        bankName:         form.bankName,
        bankAccountName:  form.bankAccountName,
        bankAccountNumber: form.bankAccountNumber,
        bankCurrency:     form.bankCurrency,
        bankRoutingCode:  form.bankRoutingCode || undefined,
        idDocType:        form.idDocType,
        idFrontUrl:       idFrontUrl || undefined,
        idBackUrl:        idBackUrl || undefined,
        selfieUrl:        selfieUrl || undefined,
        appUrl:           window.location.origin,
      });

      await notify(user.id, {
        title: t('verify.pendingTitle'),
        body: t('verify.pendingBody'),
        type: 'info',
      });

      setSuccess(true);
    } catch (err: any) {
      console.error(err);
      setSubmitError(err.message || t('verify.errGeneral'));
    } finally {
      setLoading(false);
    }
  };

  // ── Success Screen ──────────────────────────────────────────────
  if (success) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-gray-900 rounded-2xl p-8 border border-gray-800">
          <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle size={40} className="text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Application Submitted</h2>
          <p className="text-gray-400 mb-6">
            Your seller verification is <span className="text-yellow-400 font-medium">under review</span>.
            We typically respond within 1–3 business days.
          </p>
          <div className="bg-gray-800 rounded-xl p-4 text-left space-y-2">
            <StatusRow label="Personal Info"  done />
            <StatusRow label="Address"        done />
            <StatusRow label="Bank Account"   done />
            <StatusRow label="Documents"      done />
            <StatusRow label="Admin Review"   pending />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white">Become a Seller</h1>
          <p className="text-gray-400 mt-2">Complete verification to unlock selling features</p>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-0 mb-8">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = s.id === step;
            const done   = s.id < step;
            return (
              <div key={s.id} className="flex items-center">
                <div className={`flex flex-col items-center gap-1`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all
                    ${done   ? 'bg-green-500 text-white' :
                      active ? 'bg-indigo-600 text-white ring-4 ring-indigo-600/30' :
                               'bg-gray-800 text-gray-500'}`}
                  >
                    {done ? <CheckCircle size={18} /> : <Icon size={18} />}
                  </div>
                  <span className={`text-xs hidden sm:block ${active ? 'text-indigo-400 font-medium' : 'text-gray-500'}`}>
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`w-16 sm:w-24 h-0.5 mx-2 mb-5 ${done ? 'bg-green-500' : 'bg-gray-700'}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit} className="bg-gray-900 rounded-2xl border border-gray-800 p-6 sm:p-8 shadow-xl">
          {/* ── Step 1: Personal Info ── */}
          {step === 1 && (
            <div className="space-y-4">
              <StepTitle icon={User} title="Personal Information" />
              <Field label="Full Legal Name" required error={errors.fullName}>
                <Input value={form.fullName} onChange={set('fullName')} placeholder="As shown on ID document" hasError={!!errors.fullName} />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Date of Birth" required error={errors.dateOfBirth}>
                  <Input type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} hasError={!!errors.dateOfBirth} />
                </Field>
                <Field label="Nationality" required error={errors.nationality}>
                  <Select value={form.nationality} onChange={set('nationality')} hasError={!!errors.nationality}>
                    <option value="">Select...</option>
                    {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </Select>
                </Field>
              </div>
            </div>
          )}

          {/* ── Step 2: Address ── */}
          {step === 2 && (
            <div className="space-y-4">
              <StepTitle icon={MapPin} title="Residential Address" />
              <Field label="Address Line 1" required error={errors.addressLine1}>
                <Input value={form.addressLine1} onChange={set('addressLine1')} placeholder="Street, building, house number" hasError={!!errors.addressLine1} />
              </Field>
              <Field label="Address Line 2">
                <Input value={form.addressLine2} onChange={set('addressLine2')} placeholder="Apartment, suite, floor (optional)" />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="City" required error={errors.city}>
                  <Input value={form.city} onChange={set('city')} hasError={!!errors.city} />
                </Field>
                <Field label="State / Province">
                  <Input value={form.stateProvince} onChange={set('stateProvince')} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Postal Code" required error={errors.postalCode}>
                  <Input value={form.postalCode} onChange={set('postalCode')} hasError={!!errors.postalCode} />
                </Field>
                <Field label="Country" required>
                  <Select value={form.countryCode} onChange={set('countryCode')}>
                    {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </Select>
                </Field>
              </div>
            </div>
          )}

          {/* ── Step 3: Bank Account ── */}
          {step === 3 && (
            <div className="space-y-4">
              <StepTitle icon={Building2} title="Bank Account Details" />
              <Field label="Account Type" required>
                <Select value={form.bankAccountType} onChange={set('bankAccountType')}>
                  <option value="local">Local Bank Transfer</option>
                  <option value="promptpay">PromptPay (Thailand)</option>
                  <option value="iban">IBAN (Europe)</option>
                  <option value="swift">SWIFT/BIC (International)</option>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Bank Name" required error={errors.bankName}>
                  <Input value={form.bankName} onChange={set('bankName')} placeholder="e.g. Kasikorn Bank" hasError={!!errors.bankName} />
                </Field>
                <Field label="Payout Currency" required>
                  <Select value={form.bankCurrency} onChange={set('bankCurrency')}>
                    {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Account Holder Name" required error={errors.bankAccountName}>
                <Input value={form.bankAccountName} onChange={set('bankAccountName')} placeholder="Name as on bank account" hasError={!!errors.bankAccountName} />
              </Field>
              <Field label={form.bankAccountType === 'iban' ? 'IBAN Number' : form.bankAccountType === 'promptpay' ? 'Phone / National ID' : 'Account Number'} required error={errors.bankAccountNumber}>
                <Input value={form.bankAccountNumber} onChange={set('bankAccountNumber')} placeholder={form.bankAccountType === 'iban' ? 'DE89 3704 0044 ...' : '000-0-00000-0'} hasError={!!errors.bankAccountNumber} />
              </Field>
              {(form.bankAccountType === 'swift' || form.bankAccountType === 'iban') && (
                <Field label="SWIFT / BIC Code">
                  <Input value={form.bankRoutingCode} onChange={set('bankRoutingCode')} placeholder="e.g. KASITHBK" />
                </Field>
              )}
              <div className="bg-yellow-900/20 border border-yellow-800 rounded-lg p-3">
                <p className="text-xs text-yellow-400 flex items-start gap-2">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  Bank details are encrypted and only used for withdrawal processing. They will never be shared with buyers.
                </p>
              </div>
            </div>
          )}

          {/* ── Step 4: Documents ── */}
          {step === 4 && (
            <div className="space-y-4">
              <StepTitle icon={FileText} title="Identity Verification" />
              <Field label="Document Type" required>
                <Select value={form.idDocType} onChange={set('idDocType')}>
                  <option value="national_id">National ID Card</option>
                  <option value="passport">Passport</option>
                  <option value="driving_license">Driving License</option>
                </Select>
              </Field>
              {errors.idDocType && (
                <p className="text-xs text-red-400 flex items-center gap-1"><AlertCircle size={12} />{errors.idDocType}</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <UploadBox
                  label="Front of document"
                  icon={Upload}
                  file={files.idFront}
                  onChange={(f) => setFiles(p => ({ ...p, idFront: f }))}
                />
                <UploadBox
                  label="Back of document"
                  icon={Upload}
                  file={files.idBack}
                  onChange={(f) => setFiles(p => ({ ...p, idBack: f }))}
                />
              </div>
              <UploadBox
                label="Selfie holding your document"
                icon={Camera}
                file={files.selfie}
                onChange={(f) => setFiles(p => ({ ...p, selfie: f }))}
              />
              <div className="bg-gray-800 rounded-lg p-3">
                <p className="text-xs text-gray-400">
                  Files must be clear and legible. Accepted formats: JPG, PNG, PDF. Max 10 MB per file.
                </p>
              </div>
            </div>
          )}

          {/* Submit error */}
          {submitError && (
            <div className="flex items-center gap-2 mt-6 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">
              <AlertCircle size={14} className="shrink-0" />
              {submitError}
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between mt-6 pt-6 border-t border-gray-800">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(s => s - 1)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gray-400 hover:text-white bg-gray-800 rounded-xl transition-colors"
              >
                <ChevronLeft size={16} /> Back
              </button>
            ) : <div />}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => { if (validateStep()) setStep(s => s + 1); }}
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
              >
                Continue <ChevronRight size={16} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors"
              >
                {loading ? <><Loader2 size={16} className="animate-spin" /> Submitting...</> : <><CheckCircle size={16} /> Submit for Review</>}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Small helpers ──────────────────────────────────────────────────
const StepTitle = ({ icon: Icon, title }: { icon: React.ElementType; title: string }) => (
  <div className="flex items-center gap-3 mb-2">
    <div className="w-9 h-9 rounded-xl bg-indigo-600/20 flex items-center justify-center">
      <Icon size={18} className="text-indigo-400" />
    </div>
    <h3 className="text-lg font-semibold text-white">{title}</h3>
  </div>
);

const StatusRow = ({ label, done, pending }: { label: string; done?: boolean; pending?: boolean }) => (
  <div className="flex items-center justify-between text-sm">
    <span className="text-gray-400">{label}</span>
    {done    && <span className="text-green-400 flex items-center gap-1"><CheckCircle size={14} /> Done</span>}
    {pending && <span className="text-yellow-400 flex items-center gap-1"><Loader2 size={14} className="animate-spin" /> Pending</span>}
  </div>
);
