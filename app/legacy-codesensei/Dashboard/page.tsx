// frontend/src/app/dashboard/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import ProtectedRoute from '../components/ProtectedRoute';
import { supabase, Analysis } from '@/lib/supabase';
import { BookOpen, Clock, BarChart3, Github, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const { user, isLoaded } = useUser();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchAnalyses() {
      if (!isLoaded) return;
      
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        setError(null);
        console.log('📊 Fetching analyses for user:', user.id);
        
        // First, get user's profile from Supabase
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('clerk_id', user.id)
          .single();

        if (profileError) {
          console.error('❌ Error fetching profile:', profileError);
          setError('Could not load user profile. Please try again.');
          setLoading(false);
          return;
        }

        if (!profile) {
          console.log('⏳ Profile not yet created, waiting...');
          // Profile might not be created yet, retry after a delay
          setTimeout(fetchAnalyses, 2000);
          return;
        }

        console.log('✅ Found profile:', profile);

        // Fetch analyses for this user
        const { data, error: analysesError } = await supabase
          .from('analyses')
          .select('*')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false });

        if (analysesError) {
          console.error('❌ Error fetching analyses:', analysesError);
          setError('Could not load your analyses. Please try again.');
        } else {
          console.log(`✅ Found ${data?.length || 0} analyses`);
          setAnalyses(data || []);
        }
      } catch (error) {
        console.error('❌ Unexpected error:', error);
        setError('An unexpected error occurred. Please refresh the page.');
      } finally {
        setLoading(false);
      }
    }

    fetchAnalyses();
  }, [user, isLoaded]);

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Not Signed In</h2>
          <p className="text-gray-600 mb-4">Please sign in to view your dashboard.</p>
          <Link href="/">
            <button className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              Go to Home
            </button>
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Error Loading Dashboard</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-8">
      <h1 className="text-3xl font-bold">Your Dashboard</h1>
      <p className="text-gray-600 mt-2">Welcome back, {user?.firstName || 'User'}! View your saved analyses and learning paths.</p>

      {/* Stats */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{analyses.length}</p>
              <p className="text-sm text-gray-600">Total Analyses</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-100 rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-600 rounded-lg">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">0</p>
              <p className="text-sm text-gray-600">Learning Paths</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-100 rounded-xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600 rounded-lg">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {analyses.length > 0 
                  ? new Date(analyses[0].created_at).toLocaleDateString() 
                  : 'N/A'}
              </p>
              <p className="text-sm text-gray-600">Latest Analysis</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Analyses */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Recent Analyses</h2>
        
        {analyses.length === 0 ? (
          <div className="border-2 border-dashed border-gray-200 rounded-xl p-12 text-center">
            <Github className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">No analyses yet. Analyze a repository to get started!</p>
            <Link href="/">
              <button className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                Analyze a Repository
              </button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {analyses.map((analysis) => (
              <div key={analysis.id} className="border rounded-xl p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Github className="w-4 h-4 text-gray-500" />
                      <h3 className="font-semibold text-gray-900">
                        {analysis.repo_owner}/{analysis.repo_name}
                      </h3>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      Analyzed on {new Date(analysis.created_at).toLocaleDateString()} at{' '}
                      {new Date(analysis.created_at).toLocaleTimeString()}
                    </p>
                    <div className="flex items-center gap-4 mt-2">
                      <span className="text-sm text-gray-600">
                        Complexity: {analysis.complexity_score}/10
                      </span>
                      <span className="text-sm text-gray-600">
                        Languages: {Object.keys(analysis.language_stats || {}).length}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg">
                      View Details
                    </button>
                    <button className="px-3 py-1 text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg">
                      Generate Path
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}