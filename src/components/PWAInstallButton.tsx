import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {Download, X, Share, QrCode, Copy, Check} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

const DEFAULT_SHARE_URL =
  'https://ais-pre-v4o6qbj24vvl6ahphuu6kq-1043002936640.asia-northeast1.run.app';

function getInitialInstallUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_SHARE_URL;
  const origin = window.location.origin;
  if (origin.includes('ais-dev-')) return DEFAULT_SHARE_URL;
  if (origin.includes('localhost') || origin.includes('127.0.0.1')) return DEFAULT_SHARE_URL;
  return origin;
}

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>(getInitialInstallUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!showQrModal) return;
    const trimmed = shareUrl.trim();
    if (!trimmed) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(trimmed, {
      width: 320,
      margin: 2,
      color: {
        dark: '#14532D',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [showQrModal, shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'fleetsync-driver-install-qr.png';
    a.click();
  };

  return (
    <>
      <div className={compact ? 'flex items-center gap-2' : 'flex flex-col sm:flex-row gap-2.5 w-full'}>
        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={install}
            className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] text-white font-semibold hover:bg-[#0F3F22] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer ${
              compact ? 'min-h-[40px] px-3.5 text-xs' : 'flex-1 min-h-[48px] px-4 text-sm'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Install FleetSync App</span>
          </button>
        )}

        {!isInstalled && !isInstallable && (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DFD7] bg-white text-[#14532D] font-semibold hover:bg-[#F0FDF4] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer ${
              compact ? 'min-h-[40px] px-3.5 text-xs' : 'flex-1 min-h-[48px] px-4 text-sm'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{isIOS ? 'Install on iPhone' : 'Install on Phone'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DFD7] bg-[#F8FAF9] text-[#111C16] font-semibold hover:bg-[#EBF1EC] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[48px] px-4 text-sm'
          }`}
        >
          <QrCode className="w-4 h-4 text-[#14532D] shrink-0" />
          <span>QR Code &amp; Link</span>
        </button>
      </div>

      {/* Install instructions modal */}
      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2E8E4]">
            <div className="flex items-start justify-between gap-4">
              <h3 id="install-guide-title" className="text-lg font-bold text-[#111C16]">
                {isIOS ? 'Add FleetSync to iPhone' : 'Install FleetSync on Android'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-[#35463D] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#14532D] tabular-nums">1.</span>
                  <span>
                    Open the link in Safari and tap the{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#111C16]">
                      <Share className="w-3.5 h-3.5" /> Share
                    </span>{' '}
                    button.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#14532D] tabular-nums">2.</span>
                  <span>
                    Tap <strong className="text-[#111C16]">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#14532D] tabular-nums">3.</span>
                  <span>Tap <strong className="text-[#111C16]">Add</strong> to launch FleetSync full-screen.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-[#35463D] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#14532D] tabular-nums">1.</span>
                  <span>Open the link in Google Chrome on your Android phone.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#14532D] tabular-nums">2.</span>
                  <span>Tap the menu icon (three dots) in the top-right corner.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#14532D] tabular-nums">3.</span>
                  <span>
                    Select <strong className="text-[#111C16]">Install app</strong> or{' '}
                    <strong className="text-[#111C16]">Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Scannable QR Code & Shareable Link modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2E8E4]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="qr-modal-title" className="text-lg font-bold text-[#111C16]">
                  Scan to Install
                </h3>
                <p className="text-xs text-[#526359] mt-0.5">
                  Point any Android or iPhone camera at this code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="min-w-[40px] min-h-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer"
                aria-label="Close QR code modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 flex justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR code to open and install FleetSync Driver App"
                  className="w-56 h-56 rounded-xl border border-[#E2E8E4] bg-white p-2"
                />
              ) : (
                <div className="w-56 h-56 rounded-xl border border-[#E2E8E4] bg-[#F8FAF9] flex items-center justify-center text-xs text-[#526359]">
                  Enter a valid URL below
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2">
              <label htmlFor="qr-install-url" className="block text-xs font-semibold text-[#35463D]">
                Install Link
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="qr-install-url"
                  type="url"
                  value={shareUrl}
                  onChange={(e) => setShareUrl(e.target.value)}
                  className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#D4DFD7] bg-[#F8FAF9] px-3 text-xs font-mono text-[#111C16] focus:outline-none focus:border-[#14532D]"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-w-[42px] min-h-[42px] rounded-xl border border-[#D4DFD7] bg-white flex items-center justify-center text-[#14532D] hover:bg-[#F0FDF4] cursor-pointer shrink-0"
                  aria-label="Copy install link"
                >
                  {copied ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              {copied && <p className="text-xs font-semibold text-[#15803D]">Link copied to clipboard.</p>}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="min-h-[44px] rounded-xl bg-[#14532D] text-white text-xs font-semibold hover:bg-[#0F3F22] transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save QR PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="min-h-[44px] rounded-xl border border-[#D4DFD7] text-xs font-semibold text-[#35463D] hover:bg-[#F1F5F2] transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
