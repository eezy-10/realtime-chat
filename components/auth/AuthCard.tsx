"use client";

import React from "react";

interface AuthCardProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export default function AuthCard({ children, title, subtitle }: AuthCardProps) {
  return (
    <div className="glass rounded-3xl p-8 md:p-10 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="mb-8 text-center sm:text-left">
        <h1 className="text-3xl font-bold tracking-tight text-white mb-2">
          <span className="text-gradient">{title}</span>
        </h1>
        {subtitle && (
          <p className="text-zinc-400 text-sm">
            {subtitle}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
