// frontend/src/app/test-env/page.tsx
'use client';

import { useEffect, useState } from 'react';

export default function TestEnvPage() {
  const [envVars, setEnvVars] = useState({
    supabaseUrl: 'Not set',
    supabaseKey: 'Not set',
    clerkKey: 'Not set'
  });

  useEffect(() => {
    setEnvVars({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || 'Not set',
      supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? '✅ Set (hidden)' : 'Not set',
      clerkKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? '✅ Set (hidden)' : 'Not set',
    });
  }, []);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Environment Variables Test</h1>
      <div className="space-y-2">
        <p><strong>NEXT_PUBLIC_SUPABASE_URL:</strong> {envVars.supabaseUrl}</p>
        <p><strong>NEXT_PUBLIC_SUPABASE_ANON_KEY:</strong> {envVars.supabaseKey}</p>
        <p><strong>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:</strong> {envVars.clerkKey}</p>
      </div>
    </div>
  );
}