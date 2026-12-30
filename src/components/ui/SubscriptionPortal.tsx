import React, { useState, useEffect } from 'react';
import { 
  Shield, Key, CreditCard, Sparkles, Check, 
  Copy, Info, AlertTriangle, AlertCircle, Upload, CheckCircle2, RefreshCw, LogOut, ChevronRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { LICENSING_CONFIG } from '../../services/licensing/config';
import { paymentService } from '../../services/licensing/paymentService';
import { licenseService } from '../../services/licensing/licenseService';
import { SubscriptionPlanId } from '../../services/licensing/types';

interface SubscriptionPortalProps {
  email: string;
  uid: string;
  name: string;
  onActivated: (licenseKey: string) => void;
  onLogout: () => void;
}

export default function SubscriptionPortal({
  email,
  uid,
  name,
  onActivated,
  onLogout
}: SubscriptionPortalProps) {
  const [currentStep, setCurrentStep] = useState<'select' | 'pay' | 'submitting' | 'submitted' | 'activate'>('select');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('demo');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  
  // Submission fields
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<string>('');
  
  // Activation Key fields
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [activationMessage, setActivationMessage] = useState('');
  const [activationError, setActivationError] = useState('');
  const [isActivating, setIsActivating] = useState(false);

  // Fetch plan details from config
  const plans = LICENSING_CONFIG.plans;
  const currentPlan = plans.find(p => p.id === selectedPlan) || plans[0];

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(LICENSING_CONFIG.upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleActivateDemoPlan = () => {
    onActivated('DEMO-FREE-REVIEWER-LICENSE');
  };

  const handlePlanSelectSubmit = () => {
    if (selectedPlan === 'demo' || currentPlan?.price === 0) {
      handleActivateDemoPlan();
      return;
    }
    setCurrentStep('pay');
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!utrNumber.trim()) {
      setError('UTR / Transaction ID is required to verify the payment.');
      return;
    }

    if (utrNumber.trim().length < 6) {
      setError('Please enter a valid UTR or Transaction ID.');
      return;
    }

    setCurrentStep('submitting');
    try {
      await paymentService.submitPaymentRequest(
        uid,
        email,
        name,
        selectedPlan,
        currentPlan.price,
        utrNumber.trim(),
        screenshotFile || undefined
      );
      
      // Save local pending status
      localStorage.setItem(`license_status_${uid}`, 'Awaiting Approval');
      localStorage.setItem(`license_plan_${uid}`, selectedPlan);
      
      setCurrentStep('submitted');
    } catch (e: any) {
      console.error(e);
      setError(e.message || 'Submission failed. Please try again.');
      setCurrentStep('pay');
    }
  };

  const handleLicenseActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivationError('');
    setActivationMessage('');

    if (!licenseKeyInput.trim()) {
      setActivationError('Please enter a license key.');
      return;
    }

    setIsActivating(true);
    try {
      const res = await licenseService.validateLicense(licenseKeyInput.trim(), email, uid);
      if (res.isValid && res.licenseData) {
        setActivationMessage('License Activated Successfully! Opening Workspace...');
        
        setTimeout(() => {
          onActivated(res.licenseData!.key);
        }, 1500);
      } else {
        setActivationError(res.error || 'Invalid license key.');
      }
    } catch (e: any) {
      setActivationError(e.message || 'Verification failed. Contact support.');
    } finally {
      setIsActivating(false);
    }
  };

  // Store a bounded JPEG with the request so approval never depends on a separate upload.
  const handleReceiptSelect = () => {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/jpeg,image/png,image/webp';
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      setScreenshotFile('');
      setError('');
      try {
        if (!picker.accept.split(',').includes(file.type) || file.size > 8 * 1024 * 1024)
          throw Error('Choose a PNG, JPEG or WebP receipt up to 8 MB.');
        const image = await createImageBitmap(file);
        try {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1,1600/Math.max(image.width,image.height));
          canvas.width = Math.max(1,Math.round(image.width*scale));
          canvas.height = Math.max(1,Math.round(image.height*scale));
          const context = canvas.getContext('2d');
          if (!context) throw Error('Receipt preview unavailable.');
          context.fillStyle = 'white';
          context.fillRect(0,0,canvas.width,canvas.height);
          context.drawImage(image,0,0,canvas.width,canvas.height);
          const receipt = canvas.toDataURL('image/jpeg',0.85);
          if (receipt.length > 700000) throw Error('Crop the receipt or select a smaller image.');
          setScreenshotFile(receipt);
        } finally { image.close(); }
      } catch (err: any) { setError(err.message || 'Unable to read receipt.'); }
    };
    picker.click();
  };

  // UPI Url generation for QR code
  const upiUrl = paymentService.generateUPIUrl(selectedPlan, currentPlan.price, email);
  const qrCodeUrl = paymentService.generateQRCodeImageUrl(upiUrl);

  const pendingStatus = localStorage.getItem(`license_status_${uid}`) || 'Unlicensed';

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1b2d] via-[#102d4d] to-[#1a4b80] flex items-center justify-center p-4 text-slate-800 relative overflow-hidden font-sans select-none">
      <div className="absolute top-[-25%] left-[-20%] w-[55rem] h-[55rem] rounded-full bg-[#ffd133]/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-25%] right-[-20%] w-[55rem] h-[55rem] rounded-full bg-indigo-500/10 blur-[150px] pointer-events-none" />

      <div className="relative bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/50 p-8 w-full max-w-xl space-y-6 transition-all duration-300 animate-in zoom-in duration-300 text-left">
        
        {/* Header Block */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-5">
          <div className="flex items-center gap-4">
            <div className="relative w-12 h-12 bg-indigo-50 border border-indigo-100 text-[#215893] rounded-2xl flex items-center justify-center shadow-inner shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-900 uppercase">
                Office Boy Workspace License
              </h1>
              <p className="text-slate-400 text-[9px] uppercase tracking-widest font-extrabold mt-0.5">
                Nexus Path Studios Licensing Node
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              if (currentStep !== 'select' && currentStep !== 'activate') {
                setCurrentStep('select');
              } else {
                onLogout();
              }
            }}
            className="text-[10px] font-black text-slate-400 hover:text-slate-600 uppercase tracking-wider py-1.5 px-3 border border-slate-200 hover:bg-slate-50 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
          >
            {currentStep === 'pay' || currentStep === 'activate' ? 'Back' : <><LogOut className="w-3.5 h-3.5" /> Log Out</>}
          </button>
        </div>

        {/* User Card */}
        <div className="bg-indigo-50/30 border border-indigo-100/50 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Authenticated Account:</p>
            <p className="text-xs font-black text-[#215893] font-mono mt-0.5">{email}</p>
          </div>
          {pendingStatus === 'Awaiting Approval' && currentStep === 'select' && (
            <span className="bg-amber-50 border border-amber-200 text-amber-700 px-3 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest animate-pulse">
              Awaiting Approval
            </span>
          )}
        </div>

        {/* 1. SELECT STEP: Choose subscription plan or enter key */}
        {currentStep === 'select' && (
          <div className="space-y-6">
            <div className="text-center md:text-left space-y-1">
              <h2 className="text-base font-bold text-slate-800">Select Subscription Plan</h2>
              <p className="text-xs text-slate-500">Pick a professional plan to unlock unlimited CPA & statutory audit pipelines.</p>
            </div>

            {pendingStatus === 'Awaiting Approval' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs font-semibold text-amber-800 leading-normal flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Payment verification request is pending!</p>
                  <p className="text-[11px] text-amber-700 mt-1 leading-normal font-medium">
                    You have already submitted a payment request. Our administrator is verifying your UTR. Your license key will be delivered to <strong>{email}</strong> once verified.
                  </p>
                </div>
              </div>
            )}

            {/* Free Demo Reviewer Banner */}
            <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-4 flex items-center justify-between text-emerald-950">
              <div>
                <p className="text-xs font-black flex items-center gap-1.5 text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Google Play Reviewer / Testing Mode
                </p>
                <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                  Subscription is completely free for testing. Activate instant lifetime access with 1 click.
                </p>
              </div>
              <button
                type="button"
                onClick={handleActivateDemoPlan}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition-transform shadow-md shadow-emerald-600/20"
              >
                Activate Free
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {plans.map((p) => {
                const isSelected = selectedPlan === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPlan(p.id)}
                    className={cn(
                      "p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between bg-white min-h-[160px] group shadow-sm hover:shadow-md",
                      isSelected 
                        ? "border-[#215893] ring-2 ring-[#215893]/10" 
                        : "border-slate-200 hover:border-slate-300"
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider">
                          {p.name}
                        </span>
                        {isSelected && (
                          <span className="w-5 h-5 bg-[#215893] rounded-full flex items-center justify-center text-white text-xs shadow-md">
                            <Check className="w-3.5 h-3.5 stroke-[3px]" />
                          </span>
                        )}
                      </div>
                      
                      <div className="mt-3">
                        <span className="text-xl font-black text-slate-800">
                          {p.price === 0 ? 'FREE' : `₹${p.price}`}
                        </span>
                        <span className="text-slate-400 text-[10px] font-medium ml-1">/ {p.durationLabel}</span>
                      </div>
                      
                      <p className="text-[10px] text-slate-400 leading-normal mt-2 font-medium">
                        {p.id === 'demo'
                          ? 'Complimentary testing & reviewer license. Full features with zero payment.'
                          : p.id === 'lifetime' 
                            ? 'Zero recurring fees. Unlimited company creation & full access.' 
                            : 'Full statutory compliance modules, GSTR sync & ledger tools for 1 year.'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-4">
              {/* Option to Activate with Key */}
              <button
                type="button"
                onClick={() => setCurrentStep('activate')}
                className="flex-1 py-4 border border-[#215893] hover:bg-blue-50/50 text-[#215893] rounded-2xl font-extrabold text-xs uppercase tracking-widest transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
              >
                <Key className="w-4 h-4" />
                <span>Activate License Key</span>
              </button>

              <button
                type="button"
                onClick={handlePlanSelectSubmit}
                className="flex-1 py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-xl shadow-[#215893]/25 transition-all text-center flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span>{selectedPlan === 'demo' || currentPlan?.price === 0 ? 'Activate Free Demo' : 'Select & Pay'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 2. PAY STEP: UPI checkout page */}
        {currentStep === 'pay' && (
          <div className="space-y-6">
            <div className="text-center md:text-left space-y-1">
              <h2 className="text-base font-bold text-slate-800">Complete UPI Payment</h2>
              <p className="text-xs text-slate-500 font-medium">Scan the QR code using any UPI app (Paytm, GPay, Paytm, BHIM) to complete transfer.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-center">
              {/* QR Code Container */}
              <div className="md:col-span-2 flex flex-col items-center justify-center p-4 bg-white border border-slate-100 rounded-3xl shadow-inner select-none">
                <img 
                  src={qrCodeUrl} 
                  alt="UPI Payment QR Code" 
                  className="w-44 h-44 object-contain shadow-sm border border-slate-50 p-1 bg-white rounded-xl" 
                />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3">Scan to Pay</span>
              </div>

              {/* UPI ID Details and Instructions */}
              <div className="md:col-span-3 space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-500 uppercase">
                    <span>Selected Plan:</span>
                    <span className="text-slate-800 font-extrabold">{currentPlan.name}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-500 uppercase">
                    <span>Payment Cost:</span>
                    <span className="text-[#215893] font-black">₹{currentPlan.price}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col gap-2">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">UPI VPA:</span>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold font-mono text-slate-700">{LICENSING_CONFIG.upiId}</span>
                    <button
                      onClick={handleCopyUPI}
                      className={cn(
                        "py-1.5 px-3 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all border cursor-pointer",
                        copied 
                          ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                          : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                      )}
                    >
                      {copied ? <><Check className="w-3 h-3" /> Copied</> : <><Copy className="w-3 h-3" /> Copy VPA</>}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-blue-50/50 border border-blue-100 rounded-2xl flex gap-2 text-[10px] text-slate-500 leading-normal font-medium">
                  <Info className="w-4 h-4 text-[#215893] shrink-0 mt-0.5" />
                  <span>The QR code includes the amount dynamically. Scan on your phone to open your preferred UPI application.</span>
                </div>
              </div>
            </div>

            {/* Verification Form */}
            <form onSubmit={handlePaymentSubmit} className="space-y-4 border-t border-slate-100 pt-5">
              <div className="text-left space-y-1 mb-2">
                <span className="text-[10px] font-black text-[#215893] uppercase tracking-wider block">Step 2: Submit Payment Verification</span>
                <p className="text-xs text-slate-500">Provide the payment transaction details below for admin approval.</p>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">UTR / UPI Transaction ID *</label>
                <input 
                  type="text"
                  placeholder="Enter 12-digit UTR Number"
                  value={utrNumber}
                  onChange={(e) => {
                    setUtrNumber(e.target.value.replace(/[^0-9]/g, ''));
                    if (error) setError('');
                  }}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold font-mono outline-none focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] focus:bg-white text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Payment Screenshot Receipt (Optional)</label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleReceiptSelect}
                    className="flex-1 py-3 px-4 border border-dashed border-slate-350 hover:bg-slate-50 text-slate-650 rounded-2xl text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-slate-400" />
                    <span>Upload Screenshot</span>
                  </button>
                  {screenshotFile && (
                    <div className="px-3.5 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-2xl text-[10px] font-black flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>Ready</span>
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl text-xs font-semibold text-center leading-normal">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-xl shadow-[#215893]/20 transition-all text-center flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <CheckCircle2 className="w-4.5 h-4.5" />
                <span>I have completed the payment</span>
              </button>
            </form>
          </div>
        )}

        {/* 3. SUBMITTING STEP */}
        {currentStep === 'submitting' && (
          <div className="flex flex-col items-center justify-center py-12 space-y-6 text-center">
            <RefreshCw className="w-10 h-10 text-[#215893] animate-spin" />
            <div className="space-y-1">
              <h3 className="font-bold text-slate-800 text-base uppercase">Submitting Verification Request</h3>
              <p className="text-xs text-slate-400 font-medium">Please wait while we log your UTR and register your company plan.</p>
            </div>
          </div>
        )}

        {/* 4. SUBMITTED SUCCESS STEP */}
        {currentStep === 'submitted' && (
          <div className="space-y-6 text-center">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-full flex items-center justify-center mx-auto shadow-md animate-bounce">
              <Check className="w-8 h-8 stroke-[3px]" />
            </div>

            <div className="space-y-2 max-w-sm mx-auto">
              <h3 className="font-black text-slate-800 text-base uppercase">Request Submitted Successfully</h3>
              <p className="text-xs text-slate-500 leading-normal font-semibold">
                Your payment request has been logged. We have sent a confirmation email to <strong>{email}</strong>.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 text-left space-y-2">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Verifying Transaction:</p>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-450">UTR Number:</span>
                <span className="text-slate-800 font-mono font-bold">{utrNumber}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-450">Subscription Cost:</span>
                <span className="text-[#215893] font-bold">₹{currentPlan.price} ({currentPlan.name})</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-450">Approval Status:</span>
                <span className="text-amber-600 font-bold uppercase tracking-wide">Awaiting Approval</span>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setCurrentStep('activate')}
                className="flex-1 py-4 border border-slate-200 hover:bg-slate-50 rounded-2xl font-extrabold text-xs uppercase tracking-widest text-slate-500 transition-all cursor-pointer"
              >
                Activate Key Manually
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentStep('select');
                }}
                className="flex-1 py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest transition-all cursor-pointer border-none"
              >
                Workspace Registry
              </button>
            </div>
          </div>
        )}

        {/* 5. ACTIVATE LICENSE KEY STEP */}
        {currentStep === 'activate' && (
          <div className="space-y-6">
            <div className="text-center md:text-left space-y-1">
              <h2 className="text-base font-bold text-slate-800">Activate Workspace Key</h2>
              <p className="text-xs text-slate-500">Paste your cryptographically secure Office Boy license key to unlock your premium account.</p>
            </div>

            <form onSubmit={handleLicenseActivateSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">License Key *</label>
                <div className="relative">
                  <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text"
                    placeholder="e.g. OBSS-XXXX-XXXX-XXXX-XXXX"
                    value={licenseKeyInput}
                    onChange={(e) => {
                      setLicenseKeyInput(e.target.value.toUpperCase());
                      if (activationError) setActivationError('');
                      if (activationMessage) setActivationMessage('');
                    }}
                    className="w-full pl-11 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold font-mono outline-none focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] focus:bg-white text-slate-800 tracking-wider"
                    required
                  />
                </div>
              </div>

              {activationError && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl text-xs font-semibold text-center leading-normal">
                  {activationError}
                </div>
              )}

              {activationMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-2xl text-xs font-bold text-center leading-normal">
                  {activationMessage}
                </div>
              )}

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setCurrentStep('select')}
                  className="flex-1 py-4 border border-slate-200 hover:bg-slate-50 rounded-2xl font-extrabold text-xs uppercase tracking-widest text-slate-500 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActivating || !licenseKeyInput.trim()}
                  className="flex-1 py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-xl shadow-[#215893]/25 transition-all text-center flex items-center justify-center gap-2 cursor-pointer border-none disabled:opacity-50"
                >
                  {isActivating ? 'Verifying Key...' : 'Activate License'}
                </button>
              </div>
            </form>

            <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl space-y-2">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Licensing Note:</span>
              <p className="text-[10px] text-slate-500 leading-normal font-medium">
                The key verifies matching user email context (<strong>{email}</strong>) and Google account mapping. Keys cannot be transferred across accounts once associated.
              </p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
