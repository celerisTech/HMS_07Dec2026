'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Also log to console for devtools
    console.error('Next.js Rendering Error:', error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 bg-red-50 text-red-900">
      <h1 className="text-2xl font-bold mb-4">Something went wrong!</h1>
      <pre className="p-4 bg-white border border-red-200 rounded-lg max-w-full overflow-auto text-sm mb-6">
        {error.stack || error.message || 'Unknown Error'}
      </pre>
      <button
        onClick={() => reset()}
        className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
      >
        Try again
      </button>
    </div>
  );
}
