// frontend/src/app/components/UserProfileSync.tsx
'use client';

import { useUser } from '@clerk/nextjs';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

export default function UserProfileSync() {
  const { user, isSignedIn } = useUser();

  useEffect(() => {
    async function syncUserProfile() {
      if (!isSignedIn || !user) return;

      try {
        console.log('🔄 Syncing user profile for:', user.id);
        
        // First, check if profile exists
        const { data: existingProfile, error: fetchError } = await supabase
          .from('profiles')
          .select('*')
          .eq('clerk_id', user.id)
          .single();

        if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 = not found
          console.error('❌ Error checking profile:', fetchError);
          return;
        }

        if (!existingProfile) {
          console.log('📝 Creating new profile for:', user.id);
          
          // Create new profile
          const { data: newProfile, error: insertError } = await supabase
            .from('profiles')
            .insert({
              clerk_id: user.id,
              email: user.primaryEmailAddress?.emailAddress,
              name: user.fullName || user.firstName || 'User',
            })
            .select()
            .single();

          if (insertError) {
            console.error('❌ Error creating profile:', insertError);
            console.error('   Error code:', insertError.code);
            console.error('   Error message:', insertError.message);
            console.error('   Error details:', insertError.details);
          } else {
            console.log('✅ Profile created successfully:', newProfile);
          }
        } else {
          console.log('✅ Profile already exists:', existingProfile);
        }
      } catch (error) {
        console.error('❌ Unexpected error in syncUserProfile:', error);
      }
    }

    syncUserProfile();
  }, [isSignedIn, user]);

  return null;
}