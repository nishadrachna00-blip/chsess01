import React, { useState } from 'react';
import { ArrowRight, User } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface UsernameGateProps {
  recentUsernames: string[];
  onSignIn: (username: string) => void;
}

export const UsernameGate: React.FC<UsernameGateProps> = ({
  recentUsernames,
  onSignIn,
}) => {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters for your username.');
      return;
    }
    setError(null);
    onSignIn(trimmed.slice(0, 24));
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-[#f6f6f3] dark:bg-[#15181e] text-[#14161a] dark:text-[#f3f4f6]">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1e222b] border border-black/[0.08] dark:border-white/[0.09] shadow-[0_20px_60px_-24px_rgba(15,20,30,0.28)] dark:shadow-[0_24px_64px_-24px_rgba(0,0,0,0.75)] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <BrandMark size="lg" showName={false} />
          <div className="space-y-1">
            <h1 className="font-display font-extrabold text-2xl sm:text-[26px] tracking-[-0.025em] text-[#14161a] dark:text-[#f5f6f8]">
              Welcome to Monarch
            </h1>
            <p className="text-xs sm:text-sm text-[#646b78] dark:text-[#94a0b4]">
              Enter your username once to stay signed in across matches
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="monarch-username-input"
              className="block text-xs font-display font-semibold text-[#5e6470] dark:text-[#94a0b4]"
            >
              Username
            </label>
            <div className="relative">
              <User
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a909e]"
              />
              <input
                id="monarch-username-input"
                type="text"
                autoFocus
                autoComplete="username"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={24}
                placeholder="e.g. Magnus, Aarav, Aria..."
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#f3f3ef] dark:bg-[#15181e] border border-black/[0.09] dark:border-white/[0.1] text-sm font-medium text-[#14161a] dark:text-white placeholder:text-[#8a909e] focus:outline-none focus:ring-2 focus:ring-[#81b64c]/60"
              />
            </div>
            {error && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="btn-chess-primary w-full py-3.5 px-5 rounded-2xl text-sm font-display font-extrabold text-white inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
          >
            Continue
            <ArrowRight size={16} />
          </button>
        </form>

        {recentUsernames.length > 0 && (
          <div className="pt-4 border-t border-black/[0.07] dark:border-white/[0.08] space-y-2.5">
            <span className="block text-xs font-medium text-[#646b78] dark:text-[#94a0b4]">
              Sign back in as
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {recentUsernames.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSignIn(name)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f3f3ef] dark:bg-[#15181e] hover:bg-[#eaeae4] dark:hover:bg-[#242a36] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer touch-manipulation"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[#81b64c]/18 text-[#497222] dark:text-[#9bd365] font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                      {name.charAt(0).toUpperCase()}
                    </span>
                    <span className="font-display font-bold text-sm text-[#14161a] dark:text-[#f5f6f8] truncate">
                      {name}
                    </span>
                  </span>
                  <ArrowRight size={14} className="text-[#8a909e] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
