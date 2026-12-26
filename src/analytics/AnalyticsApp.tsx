import React, { Component, useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Calendar,
  Download,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Users,
} from 'lucide-react';
import { auth, db, googleProvider, OWNER_EMAIL } from './firebase';
import { handleFirestoreError, OperationType, testConnection } from './firestoreErrors';

interface AnalyticsEvent {
  id: string;
  date: string;
  week: string;
  month: string;
  page: string;
  device: 'android' | 'iphone' | 'desktop' | 'other';
  visitorId: string;
}

type PeriodTab = 'daily' | 'weekly' | 'monthly';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function getUtcDateStr(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function getUtcMonthStr(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
}

function getIsoWeekStr(d: Date): string {
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${pad2(weekNo)}`;
}

function buildRecentDays(count: number): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() - i));
    out.push(getUtcDateStr(d));
  }
  return out;
}

function buildRecentWeeks(count: number): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() - i * 7));
    const wk = getIsoWeekStr(d);
    if (!out.includes(wk)) out.push(wk);
  }
  return out;
}

function buildRecentMonths(count: number): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1));
    out.push(getUtcMonthStr(d));
  }
  return out;
}

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#08080a] text-[#f5f2eb] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121216] border border-[#e05a4f]/40 rounded-2xl p-6 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-[#e05a4f] mx-auto" />
            <h1 className="text-xl font-bold text-[#f0cf65]">Analytics hit an error</h1>
            <p className="text-sm text-[#a8a298] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#d4af37] text-[#08080a] font-bold text-sm cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DashboardContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [period, setPeriod] = useState<PeriodTab>('daily');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isOwner = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );

  const fetchAnalytics = useCallback(async () => {
    if (!authReady || !isOwner) return;
    setLoading(true);
    setLoadError('');
    try {
      const q = query(
        collection(db, 'analyticsEvents'),
        orderBy('createdAt', 'desc'),
        limit(1000)
      );
      const snap = await getDocs(q);
      const rows: AnalyticsEvent[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          date: String(data.date || ''),
          week: String(data.week || ''),
          month: String(data.month || ''),
          page: String(data.page || '/'),
          device: (['android', 'iphone', 'desktop', 'other'].includes(String(data.device))
            ? data.device
            : 'other') as AnalyticsEvent['device'],
          visitorId: String(data.visitorId || ''),
        };
      });
      setEvents(rows);
    } catch (err) {
      setLoadError('Could not load analytics data right now. Please try Refresh.');
      try {
        handleFirestoreError(err, OperationType.LIST, 'analyticsEvents');
      } catch {
        // Error already logged cleanly with structured context
      }
    } finally {
      setLoading(false);
    }
  }, [authReady, isOwner]);

  useEffect(() => {
    if (authReady && isOwner) {
      fetchAnalytics();
    }
  }, [authReady, isOwner, fetchAnalytics]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setEvents([]);
  };

  const stats = useMemo(() => {
    const now = new Date();
    const todayKey = getUtcDateStr(now);
    const weekKey = getIsoWeekStr(now);
    const monthKey = getUtcMonthStr(now);

    const todayVisitors = new Set<string>();
    const weekVisitors = new Set<string>();
    const monthVisitors = new Set<string>();

    const byDate = new Map<string, Set<string>>();
    const byWeek = new Map<string, Set<string>>();
    const byMonth = new Map<string, Set<string>>();
    const byDevice: Record<string, number> = {
      android: 0,
      iphone: 0,
      desktop: 0,
      other: 0,
    };
    const byPage = new Map<string, number>();

    events.forEach((ev) => {
      if (ev.date === todayKey) todayVisitors.add(ev.visitorId);
      if (ev.week === weekKey) weekVisitors.add(ev.visitorId);
      if (ev.month === monthKey) monthVisitors.add(ev.visitorId);

      if (!byDate.has(ev.date)) byDate.set(ev.date, new Set());
      byDate.get(ev.date)!.add(ev.visitorId);

      if (!byWeek.has(ev.week)) byWeek.set(ev.week, new Set());
      byWeek.get(ev.week)!.add(ev.visitorId);

      if (!byMonth.has(ev.month)) byMonth.set(ev.month, new Set());
      byMonth.get(ev.month)!.add(ev.visitorId);

      byDevice[ev.device] = (byDevice[ev.device] || 0) + 1;
      byPage.set(ev.page, (byPage.get(ev.page) || 0) + 1);
    });

    const dailySeries = buildRecentDays(14).map((k) => ({
      label: k.slice(5),
      full: k,
      count: byDate.get(k)?.size || 0,
    }));
    const weeklySeries = buildRecentWeeks(8).map((k) => ({
      label: k.slice(5),
      full: k,
      count: byWeek.get(k)?.size || 0,
    }));
    const monthlySeries = buildRecentMonths(12).map((k) => ({
      label: k.slice(2),
      full: k,
      count: byMonth.get(k)?.size || 0,
    }));

    const topPages = Array.from(byPage.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    return {
      todayKey,
      weekKey,
      monthKey,
      todayCount: todayVisitors.size,
      weekCount: weekVisitors.size,
      monthCount: monthVisitors.size,
      totalRecords: events.length,
      dailySeries,
      weeklySeries,
      monthlySeries,
      byDevice,
      topPages,
    };
  }, [events]);

  const activeSeries =
    period === 'daily'
      ? stats.dailySeries
      : period === 'weekly'
      ? stats.weeklySeries
      : stats.monthlySeries;

  const maxBar = Math.max(1, ...activeSeries.map((s) => s.count));

  const exportCsv = () => {
    const header = 'date,week,month,page,device,visitorId\n';
    const lines = events
      .map((e) => `${e.date},${e.week},${e.month},"${e.page.replace(/"/g, '""')}",${e.device},${e.visitorId}`)
      .join('\n');
    const blob = new Blob([header + lines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `movieverse-analytics-${getUtcDateStr(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f5f2eb] flex flex-col">
      <header className="sticky top-0 z-20 bg-[#08080a]/95 border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 min-h-[60px] flex items-center justify-between gap-3 py-2">
          <a href="/" className="flex items-center gap-2.5 text-[#f5f2eb] no-underline">
            <span className="w-9 h-9 rounded-lg overflow-hidden border border-[#d4af37]/40 bg-black flex-shrink-0">
              <img
                src="/assets/aistudio/IMG-20261218-WA6096_a6dbd3a4.jpg"
                alt="MovieVerse"
                className="w-full h-full object-cover object-[center_36%] scale-[1.18]"
              />
            </span>
            <span className="font-bold text-lg tracking-wide">
              Movie<span className="text-[#f0cf65]">Verse</span> Analytics
            </span>
          </a>

          <div className="flex items-center gap-2">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4af37]/35 bg-[#d4af37]/10 text-[#f0cf65] text-sm font-semibold hover:bg-[#d4af37]/20"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </a>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#191920] text-[#f5f2eb] text-sm font-semibold cursor-pointer hover:bg-[#22222b]"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-6">
        {!authReady ? (
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-10 text-center text-[#a8a298]">
            Checking sign-in status...
          </div>
        ) : !user ? (
          <div className="max-w-md mx-auto bg-[#121216] border border-[#d4af37]/30 rounded-2xl p-8 text-center space-y-4">
            <Users className="w-10 h-10 text-[#f0cf65] mx-auto" />
            <h1 className="text-2xl font-bold text-[#f5f2eb]">Owner Analytics Sign-In</h1>
            <p className="text-sm text-[#a8a298] leading-relaxed">
              Sign in with your MovieVerse owner Google account ({OWNER_EMAIL}) to view daily,
              weekly, and monthly viewer numbers. Public visitors never need to log in.
            </p>
            {authError && (
              <p className="text-xs text-[#ffb8b2] bg-[#e05a4f]/15 border border-[#e05a4f]/40 rounded-lg p-3">
                {authError}
              </p>
            )}
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full py-3 px-4 rounded-xl bg-[#d4af37] hover:bg-[#f0cf65] text-[#08080a] font-bold text-sm cursor-pointer transition"
            >
              Sign in with Google
            </button>
          </div>
        ) : !isOwner ? (
          <div className="max-w-md mx-auto bg-[#121216] border border-[#e05a4f]/40 rounded-2xl p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-[#e05a4f] mx-auto" />
            <h1 className="text-2xl font-bold">Owner Access Only</h1>
            <p className="text-sm text-[#a8a298]">
              Signed in as <strong className="text-[#f5f2eb]">{user.email}</strong>. Only the
              verified MovieVerse owner account can view viewer analytics.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-5 py-2.5 rounded-xl bg-[#191920] border border-white/15 text-sm font-semibold cursor-pointer"
            >
              Switch Account
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#f5f2eb]">
                  Viewer Analytics
                </h1>
                <p className="text-sm text-[#a8a298]">
                  Live daily, weekly, and monthly unique viewers (UTC). Anonymous — no visitor login required.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={fetchAnalytics}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#d4af37]/35 bg-[#d4af37]/10 text-[#f0cf65] font-semibold text-sm cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={events.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#191920] border border-white/15 text-[#f5f2eb] font-semibold text-sm cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  Export CSV
                </button>
              </div>
            </div>

            {loadError && (
              <div className="p-4 rounded-xl bg-[#e05a4f]/15 border border-[#e05a4f]/40 text-sm text-[#ffb8b2]">
                {loadError}
              </div>
            )}

            {/* KPI CARDS */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-[#121216] border border-[#d4af37]/30 rounded-2xl p-4 sm:p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#f0cf65]">
                  Today (Daily)
                </div>
                <div className="text-3xl font-bold mt-2">{stats.todayCount}</div>
                <div className="text-xs text-[#a8a298] mt-1">{stats.todayKey}</div>
              </div>
              <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#a8a298]">
                  This Week
                </div>
                <div className="text-3xl font-bold mt-2">{stats.weekCount}</div>
                <div className="text-xs text-[#a8a298] mt-1">{stats.weekKey}</div>
              </div>
              <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#a8a298]">
                  This Month
                </div>
                <div className="text-3xl font-bold mt-2">{stats.monthCount}</div>
                <div className="text-xs text-[#a8a298] mt-1">{stats.monthKey}</div>
              </div>
              <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#a8a298]">
                  Check-Ins Loaded
                </div>
                <div className="text-3xl font-bold mt-2">{stats.totalRecords}</div>
                <div className="text-xs text-[#a8a298] mt-1">Latest 1,000 max</div>
              </div>
            </section>

            {/* CHART */}
            <section className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#f0cf65]" />
                  <h2 className="text-lg font-bold">Viewer Trend</h2>
                </div>
                <div className="flex gap-2">
                  {(['daily', 'weekly', 'monthly'] as PeriodTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPeriod(tab)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide cursor-pointer border ${
                        period === tab
                          ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f0cf65]'
                          : 'bg-[#191920] border-white/10 text-[#a8a298]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="flex items-end gap-2 min-w-[420px] h-48 pt-6">
                  {activeSeries.map((pt) => {
                    const pct = Math.max(pt.count > 0 ? 8 : 2, Math.round((pt.count / maxBar) * 100));
                    return (
                      <div key={pt.full} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[11px] font-semibold text-[#f0cf65]">
                          {pt.count > 0 ? pt.count : ''}
                        </span>
                        <div
                          title={`${pt.full}: ${pt.count} viewers`}
                          className={`w-full rounded-t-md transition-all ${
                            pt.count > 0 ? 'bg-[#d4af37]' : 'bg-white/10'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                        <span className="text-[10px] text-[#a8a298] whitespace-nowrap">{pt.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* DEVICES & TOP PAGES */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#f0cf65]" />
                  <h2 className="text-lg font-bold">Devices</h2>
                </div>
                <div className="space-y-3">
                  {(['android', 'iphone', 'desktop', 'other'] as const).map((dev) => {
                    const count = stats.byDevice[dev] || 0;
                    const pct = events.length ? Math.round((count / events.length) * 100) : 0;
                    const label =
                      dev === 'android'
                        ? 'Android Phones'
                        : dev === 'iphone'
                        ? 'iPhone / iPad'
                        : dev === 'desktop'
                        ? 'Desktop / Laptop'
                        : 'Other';
                    return (
                      <div key={dev} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span>{label}</span>
                          <span className="text-[#f0cf65] font-semibold">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full bg-[#d4af37] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
                <h2 className="text-lg font-bold">Top Entry Pages</h2>
                {stats.topPages.length === 0 ? (
                  <p className="text-sm text-[#a8a298]">
                    No viewer check-ins yet. Visits will appear here automatically once people open MovieVerse.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {stats.topPages.map(([pg, cnt]) => (
                      <li key={pg} className="flex items-center justify-between gap-3 text-sm border-b border-white/5 pb-2 last:border-0 last:pb-0">
                        <span className="truncate text-[#f5f2eb] font-mono text-xs">{pg}</span>
                        <span className="text-[#f0cf65] font-bold flex-shrink-0">{cnt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* RECENT CHECK-INS */}
            <section className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-3">
              <h2 className="text-lg font-bold">Recent Viewer Check-Ins</h2>
              {events.length === 0 ? (
                <p className="text-sm text-[#a8a298]">No check-ins recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[#a8a298] text-xs uppercase">
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Page</th>
                        <th className="py-2 pr-4">Device</th>
                        <th className="py-2">Visitor ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.slice(0, 25).map((ev) => (
                        <tr key={ev.id} className="border-b border-white/5 last:border-0">
                          <td className="py-2 pr-4 whitespace-nowrap">{ev.date}</td>
                          <td className="py-2 pr-4 font-mono text-xs text-[#f0cf65]">{ev.page}</td>
                          <td className="py-2 pr-4 capitalize">{ev.device}</td>
                          <td className="py-2 font-mono text-xs text-[#a8a298]">{ev.visitorId}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function AnalyticsApp() {
  return (
    <ErrorBoundary>
      <DashboardContent />
    </ErrorBoundary>
  );
}
