// frontend/app/chat/page.tsx
import ProtectedRoute from '../components/ProtectedRoute';

export default function ChatPage() {
  return (
    <ProtectedRoute>
      <div className="p-8">
        <h1 className="text-3xl font-bold">Code Chat</h1>
        <p className="text-gray-600 mt-2">Chat with AI about your codebases.</p>
        
        {/* Add chat interface here */}
        <div className="mt-8 border rounded-xl p-6 bg-white shadow-sm">
          <p className="text-gray-500">Chat interface coming soon...</p>
        </div>
      </div>
    </ProtectedRoute>
  );
}