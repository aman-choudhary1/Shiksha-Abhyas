import React from 'react';

/* Vidya's mark: a flame over an open book */
export default function VidyaAvatar({ size = 40 }) {
  return (
    <svg className="vd-avatar" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#4F46E5" />
      <path d="M24 8c4.4 4.6 6.2 7.8 6.2 10.8a6.2 6.2 0 0 1-12.4 0C17.8 15.8 19.6 12.6 24 8Z" fill="#FBBF24" />
      <path d="M24 16.5c1.700 2 2.400 3.200 2.400 4.400a2.400 2.400 0 0 1-4.800 0c0-1.200.7-2.400 2.400-4.400Z" fill="#FFF7E0" />
      <path d="M10 29c5-1.800 9.600-1 14 2.200 4.400-3.200 9-4 14-2.200v8c-5-1.600-9.600-.8-14 2.400-4.400-3.200-9-4-14-2.400v-8Z" fill="#FFFFFF" />
      <path d="M24 31.200v8.200" stroke="#4F46E5" strokeWidth="1.6" />
    </svg>
  );
}
