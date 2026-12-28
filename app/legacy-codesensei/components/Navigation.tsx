// frontend/components/Navigation.tsx
'use client';

import { Code2, Home, BarChart3, MessageSquare, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useUser, SignInButton, SignUpButton, UserButton } from '@clerk/nextjs';
import { useState } from 'react';

export default function Navigation() {
  const { isSignedIn, user } = useUser();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <Code2 className="w-6 h-6 text-blue-600" />
            <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              CodeSensei
            </span>
          </div>

          {/* Desktop Navigation - Only visible when signed in */}
          {isSignedIn && (
            <div className="hidden md:flex items-center gap-6">
              <Link 
                href="/" 
                className="flex items-center gap-2 text-gray-700 hover:text-blue-600 transition-colors"
              >
                <Home className="w-4 h-4" />
                Home
              </Link>
              <Link 
                href="../Dashboard/page.tsx" 
                className="flex items-center gap-2 text-gray-700 hover:text-blue-600 transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                Dashboard
              </Link>
              <Link 
                href="/chat" 
                className="flex items-center gap-2 text-gray-700 hover:text-blue-600 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                Code Chat
              </Link>
            </div>
          )}

          {/* Right side - Auth buttons */}
          <div className="flex items-center gap-4">
            {!isSignedIn ? (
              <>
                <SignInButton mode="modal">
                  <button className="px-4 py-2 text-gray-700 hover:text-blue-600 font-medium transition-colors">
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:opacity-90 font-medium transition-all">
                    Sign Up
                  </button>
                </SignUpButton>
              </>
            ) : (
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-600 hidden md:block">
                  Welcome, {user?.firstName || 'User'} 👋
                </span>
                <UserButton afterSignOutUrl="/" />
              </div>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 hover:bg-gray-100 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t">
            {isSignedIn ? (
              <div className="flex flex-col space-y-3">
                <Link 
                  href="/" 
                  className="flex items-center gap-2 px-2 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Home className="w-4 h-4" />
                  Home
                </Link>
                <Link 
                  href="/dashboard" 
                  className="flex items-center gap-2 px-2 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <BarChart3 className="w-4 h-4" />
                  Dashboard
                </Link>
                <Link 
                  href="/chat" 
                  className="flex items-center gap-2 px-2 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <MessageSquare className="w-4 h-4" />
                  Code Chat
                </Link>
                <div className="pt-2 text-sm text-gray-500 border-t">
                  Signed in as {user?.emailAddresses[0]?.emailAddress}
                </div>
              </div>
            ) : (
              <div className="flex flex-col space-y-3 pt-2">
                <SignInButton mode="modal">
                  <button className="w-full text-left px-2 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button className="w-full text-left px-2 py-2 text-blue-600 font-medium hover:bg-gray-100 rounded-lg">
                    Sign Up
                  </button>
                </SignUpButton>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}