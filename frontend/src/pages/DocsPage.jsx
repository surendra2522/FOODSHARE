import React from 'react';
import { Terminal, Database, Server, Key, Heart, ShieldCheck } from 'lucide-react';

export default function DocsPage() {
  const codeBlocks = {
    envFrontend: `VITE_FIREBASE_API_KEY=your_firebase_api_key\nVITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com\nVITE_FIREBASE_PROJECT_ID=your_project_id\nVITE_FIREBASE_STORAGE_BUCKET=your_bucket.appspot.com\nVITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id\nVITE_FIREBASE_APP_ID=your_app_id`,
    collections: `users        - User profiles & role definitions\ndonations    - Active & archived food surplus listings\nnotifications- Real-time user notification events\nrequests     - Mission claims and request records\nanalytics    - Environmental impact & system telemetry`,
  };

  return (
    <div className="py-8 px-4 sm:px-6 md:px-8 max-w-4xl mx-auto w-full flex flex-col gap-8 text-left relative">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
          <Terminal className="text-[#059669]" size={32} />
          Architecture & Platform Docs
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Technical specifications, Firebase configuration rules, and Firestore database collections schema.
        </p>
      </div>

      {/* Docs Sections */}
      <div className="flex flex-col gap-8">
        
        {/* Architecture */}
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Server className="text-[#059669]" size={20} />
            1. System Architecture
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            FoodShare AI operates on a modern serverless stack utilizing Firebase Authentication and real-time Cloud Firestore synchronization. All client components listen to live database snapshots via WebSocket connections, ensuring instant status reactivity without page refreshes.
          </p>
        </section>

        {/* Environments */}
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Key className="text-[#059669]" size={20} />
            2. Environment Specifications
          </h2>
          
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase">Frontend Configuration (.env)</span>
            <pre className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs text-emerald-400 overflow-x-auto">
              {codeBlocks.envFrontend}
            </pre>
          </div>
        </section>

        {/* Firestore Collections */}
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Database className="text-[#059669]" size={20} />
            3. Firestore Cloud Collections Schema
          </h2>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-slate-400 uppercase">Active Firestore Collections</span>
              <pre className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs text-slate-300 overflow-x-auto leading-relaxed">
                {codeBlocks.collections}
              </pre>
            </div>
          </div>
        </section>

        {/* Realtime Rules */}
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="text-[#059669]" size={20} />
            4. Real-time Synchronization & Security
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            All user authentication tokens and role authorizations are secured by Firebase Authentication SDK. Multi-role routing policies strictly isolate Admin, Donor, and NGO access layers across client pages and real-time database listeners.
          </p>
        </section>

      </div>
    </div>
  );
}
