import React, {useRef, useState} from 'react';
import {
  Camera,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Send,
  Crosshair,
} from 'lucide-react';
import {
  REPORT_CATEGORIES,
  type AuthSession,
  type FieldReport,
  type GpsPoint,
  type ReportCategory,
} from '../types';

interface ReportFormProps {
  session: AuthSession;
  initialCategory?: ReportCategory;
  currentLocation: GpsPoint | null;
  onRequestLocation: () => Promise<GpsPoint | null>;
  onSubmitted: (report: FieldReport) => void;
  onUpdateVehicle: (vehicle: string) => void;
}

export const ReportForm: React.FC<ReportFormProps> = ({
  session,
  initialCategory = 'Vehicle Breakdown',
  currentLocation,
  onRequestLocation,
  onSubmitted,
  onUpdateVehicle,
}) => {
  const [vehicleNumber, setVehicleNumber] = useState(session.vehicleNumber || '');
  const [category, setCategory] = useState<ReportCategory>(initialCategory);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<GpsPoint | null>(currentLocation);
  const [locLoading, setLocLoading] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<FieldReport | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const nowFormatted = new Date().toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Photo size must be under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setPhotoName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureGps = async () => {
    setLocLoading(true);
    setError(null);
    const pt = await onRequestLocation();
    if (pt) {
      setLocation(pt);
    } else {
      setError('Could not retrieve GPS coordinates. Allow location permission in your browser settings.');
    }
    setLocLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!vehicleNumber.trim()) {
      setError('Please enter your Truck / Vehicle Number.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Please enter a short report title.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please provide a detailed description (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          category,
          title: title.trim(),
          description: description.trim(),
          location: location || currentLocation,
          photoDataUrl,
          photoOriginalName: photoName || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit report. Please try again.');
        return;
      }
      const created = data.report as FieldReport;
      onUpdateVehicle(vehicleNumber.trim().toUpperCase());
      setConfirmed(created);
      onSubmitted(created);
      setTitle('');
      setDescription('');
      setPhotoDataUrl(null);
      setPhotoName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      setError('Network error while submitting report. Please check your connection and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E8E4] p-6 sm:p-8 max-w-2xl">
        <div className="w-12 h-12 rounded-2xl bg-[#F0FDF4] text-[#14532D] flex items-center justify-center mb-4">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-[#111C16]">Report Submitted Successfully</h2>
        <p className="mt-1.5 text-sm text-[#526359]">
          Your {confirmed.category.toLowerCase()} report has been saved for FleetSync dispatch review.
        </p>

        <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-[#E2E8E4] text-sm">
          <div>
            <dt className="text-xs text-[#526359]">Reference Number</dt>
            <dd className="mt-0.5 font-mono font-semibold text-[#14532D] tabular-nums">
              {confirmed.referenceNumber}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#526359]">Status</dt>
            <dd className="mt-0.5 font-semibold text-[#111C16]">{confirmed.status}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#526359]">Truck / Vehicle</dt>
            <dd className="mt-0.5 font-semibold text-[#111C16]">{confirmed.vehicleNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#526359]">Submitted</dt>
            <dd className="mt-0.5 text-[#111C16] tabular-nums">
              {new Date(confirmed.createdAt).toLocaleString()}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="min-h-[48px] px-5 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition cursor-pointer"
          >
            Submit Another Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-[#E2E8E4] p-5 sm:p-7 max-w-2xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#111C16]">
          {initialCategory === 'Driver Feedback' ? 'Driver Feedback' : 'Submit Field Report'}
        </h2>
        <p className="mt-1 text-sm text-[#526359]">
          Reports are sent immediately to FleetSync management and dispatchers.
        </p>
      </div>

      {/* Auto-populated driver identity */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-[#F8FAF9] border border-[#E2E8E4] p-4 text-sm">
        <div>
          <p className="text-xs text-[#526359]">Driver Name</p>
          <p className="font-semibold text-[#111C16] mt-0.5 truncate">{session.driverName}</p>
        </div>
        <div>
          <p className="text-xs text-[#526359]">Driver ID</p>
          <p className="font-mono font-semibold text-[#111C16] mt-0.5 tabular-nums">{session.driverId}</p>
        </div>
        <div>
          <p className="text-xs text-[#526359]">Date &amp; Time</p>
          <p className="text-[#111C16] mt-0.5 tabular-nums">{nowFormatted}</p>
        </div>
      </div>

      {error && (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="report-vehicle" className="block text-sm font-semibold text-[#111C16] mb-1.5">
            Truck / Vehicle Number *
          </label>
          <input
            id="report-vehicle"
            type="text"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
            placeholder="e.g. FS-204"
            maxLength={32}
            className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 uppercase"
            required
          />
        </div>

        <div>
          <label htmlFor="report-category" className="block text-sm font-semibold text-[#111C16] mb-1.5">
            Report Category *
          </label>
          <select
            id="report-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory)}
            className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-3.5 text-base text-[#111C16] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
          >
            {REPORT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="report-title" className="block text-sm font-semibold text-[#111C16] mb-1.5">
          Report Title *
        </label>
        <input
          id="report-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Short summary (e.g. Flat rear trailer tire on I-80)"
          maxLength={120}
          className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
          required
        />
      </div>

      <div>
        <label htmlFor="report-description" className="block text-sm font-semibold text-[#111C16] mb-1.5">
          Detailed Description *
        </label>
        <textarea
          id="report-description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what happened, location landmarks, safety risk, or feedback for operations..."
          maxLength={2000}
          className="w-full rounded-xl border border-[#D4DFD7] bg-white px-4 py-3 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 resize-y"
          required
        />
        <p className="mt-1 text-right text-xs text-[#526359] tabular-nums">{description.length} / 2000</p>
      </div>

      {/* GPS Location attach */}
      <div className="rounded-xl border border-[#E2E8E4] bg-[#F8FAF9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#111C16]">Current GPS Location</p>
            {location || currentLocation ? (
              <p className="text-xs font-mono text-[#35463D] tabular-nums mt-0.5">
                {(location || currentLocation)!.latitude.toFixed(5)},{' '}
                {(location || currentLocation)!.longitude.toFixed(5)} · ±
                {(location || currentLocation)!.accuracy}m
              </p>
            ) : (
              <p className="text-xs text-[#526359] mt-0.5">No coordinates attached yet.</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleCaptureGps}
          disabled={locLoading}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#D4DFD7] bg-white text-sm font-semibold text-[#14532D] hover:bg-[#F0FDF4] transition shrink-0 whitespace-nowrap cursor-pointer"
        >
          <Crosshair className="w-4 h-4" />
          <span>{locLoading ? 'Locating...' : 'Capture GPS'}</span>
        </button>
      </div>

      {/* Photo attachment */}
      <div>
        <label className="block text-sm font-semibold text-[#111C16] mb-1.5">
          Photo Attachment <span className="font-normal text-[#526359]">(optional, JPEG/PNG/WebP up to 5 MB)</span>
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={handlePhotoChange}
          className="sr-only"
          id="report-photo-input"
        />
        {photoDataUrl ? (
          <div className="relative rounded-xl overflow-hidden border border-[#E2E8E4]">
            <img
              src={photoDataUrl}
              alt="Report evidence preview"
              className="w-full max-h-64 object-cover bg-[#F1F5F2]"
            />
            <div className="flex items-center justify-between px-4 py-2.5 bg-white border-t border-[#E2E8E4]">
              <span className="text-xs text-[#526359] truncate pr-3">{photoName}</span>
              <button
                type="button"
                onClick={() => {
                  setPhotoDataUrl(null);
                  setPhotoName('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 min-h-[36px] px-2 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ) : (
          <label
            htmlFor="report-photo-input"
            className="flex items-center justify-center gap-2.5 min-h-[56px] w-full rounded-xl border border-dashed border-[#B7C7BC] bg-[#F8FAF9] text-sm font-semibold text-[#14532D] hover:bg-[#F0FDF4] transition cursor-pointer"
          >
            <Camera className="w-5 h-5" />
            <span>Take Photo or Attach Image</span>
          </label>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[52px] rounded-xl bg-[#14532D] text-white text-base font-semibold hover:bg-[#0F3F22] active:scale-[0.99] transition inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
      >
        <Send className="w-4 h-4" />
        <span>{submitting ? 'Submitting Report...' : 'Submit Report'}</span>
      </button>
    </form>
  );
};
