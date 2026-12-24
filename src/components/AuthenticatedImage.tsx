import React, {useEffect, useState} from 'react';
import {ImageOff} from 'lucide-react';

interface AuthenticatedImageProps {
  filename: string;
  token: string;
  alt: string;
  className?: string;
}

export const AuthenticatedImage: React.FC<AuthenticatedImageProps> = ({
  filename,
  token,
  alt,
  className = 'w-full h-56 object-cover rounded-xl',
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);
    setBlobUrl(null);

    fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
      headers: {Authorization: `Bearer ${token}`},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Image unavailable');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [filename, token]);

  if (failed) {
    return (
      <div className="w-full h-40 rounded-xl bg-[#F1F5F2] border border-[#E2E8E4] flex flex-col items-center justify-center gap-2 text-[#526359]">
        <ImageOff className="w-6 h-6" />
        <span className="text-xs font-medium">Photo attachment unavailable</span>
      </div>
    );
  }

  if (!blobUrl) {
    return <div className="w-full h-40 rounded-xl bg-[#F1F5F2] animate-pulse" aria-label="Loading attachment" />;
  }

  return <img src={blobUrl} alt={alt} referrerPolicy="no-referrer" className={className} />;
};
