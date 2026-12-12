export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
        <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h10M4 12h16M4 17h7" />
          <circle cx="18" cy="7" r="2.2" fill="currentColor" stroke="none" />
        </svg>
      </div>
      {!compact && (
        <span className="text-[17px] font-semibold tracking-tight text-slate-900">
          Client<span className="text-brand-600">Flow</span>
        </span>
      )}
    </div>
  );
}
