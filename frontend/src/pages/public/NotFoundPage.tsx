import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => (
  <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center">
    <span className="font-mono text-xs uppercase tracking-widest text-limevolt">Error 404</span>
    <h1 className="mt-3 text-3xl font-semibold text-ink-primary">Page not found</h1>
    <p className="mt-2 text-sm text-ink-secondary max-w-md">
      The VoltMind AI route you requested does not exist or has moved.
    </p>
    <Link
      to="/"
      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-limevolt px-5 py-2.5 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
    >
      <ArrowLeft className="h-4 w-4" /> Return Home
    </Link>
  </div>
);
