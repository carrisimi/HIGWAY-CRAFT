import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { HomeJourney } from './components/HomeJourney';
import type { User } from 'firebase/auth';
import {
  Car,
  CheckCircle2,
  LogIn,
  LogOut,
} from 'lucide-react';
import { PRACTICAL_SCENARIOS, type PracticalScenarioId } from './data/practicalScenarios';

const TheoryAcademy = lazy(() => import('./components/TheoryAcademy').then((m) => ({ default: m.TheoryAcademy })));
const TheoryTestStudio = lazy(() => import('./components/TheoryTestStudio').then((m) => ({ default: m.TheoryTestStudio })));
const HazardPerceptionStudio = lazy(() => import('./components/HazardPerceptionStudio').then((m) => ({ default: m.HazardPerceptionStudio })));
const ShowMeTellMeStudio = lazy(() => import('./components/ShowMeTellMeStudio').then((m) => ({ default: m.ShowMeTellMeStudio })));
const TestCentresMapStudio = lazy(() => import('./components/TestCentresMapStudio').then((m) => ({ default: m.TestCentresMapStudio })));
const AiInstructorStudio = lazy(() => import('./components/AiInstructorStudio').then((m) => ({ default: m.AiInstructorStudio })));
const PracticalSimulator3D = lazy(() => import('./components/PracticalSimulator3D').then((m) => ({ default: m.PracticalSimulator3D })));
import { UkRoadSign } from './components/UkRoadSign';
import type { ManoeuvreScoreBreakdown } from './logic/practicalEngine';

type ActiveSection = 'overview' | 'academy' | 'theory' | 'hazard' | 'smtm' | 'maps' | 'ai' | 'practical';

interface ProgressState {
  theoryBestPercent: number | null;
  theoryPassed: boolean;
  hazardBestScore: number | null;
  hazardMaxScore: number;
  practicalPasses: number;
  practicalRuns: number;
}

const STORAGE_KEY = 'highway_craft_uk_progress_v1';

function getGoogleSignInErrorMessage(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return 'This website is not authorised for Google sign-in. In Firebase Console, open Authentication → Settings → Authorized domains and add highway-craft-uk.vercel.app. Use the main website address, not a temporary preview link.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is disabled for this Firebase project. Enable the Google provider in Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid':
      return 'The Firebase web API key is invalid. Check the Firebase app configuration used by this website.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this website and try again.';
    case 'auth/popup-closed-by-user':
      return 'The Google sign-in window was closed before sign-in finished. Try again and complete the Google prompt.';
    case 'auth/cancelled-popup-request':
      return 'A second sign-in window interrupted the first. Wait a moment, then try once more.';
    case 'auth/network-request-failed':
      return 'Google sign-in could not reach Firebase. Check your internet connection, disable strict tracking or script blockers for this site, and retry.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Sign in using the method originally linked to the account.';
    default: {
      const detail = error instanceof Error ? error.message : String(error ?? 'Unknown error');
      return code ? `Google sign-in failed (${code}): ${detail}` : `Google sign-in failed: ${detail}`;
    }
  }
}


export default function App() {
  const [section, setSection] = useState<ActiveSection>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'practical';
    }
    return 'overview';
  });

  const [practicalScenario, setPracticalScenario] = useState<PracticalScenarioId>('mock-route');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signInPending, setSignInPending] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const [progress, setProgress] = useState<ProgressState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const saved = parsed as Partial<ProgressState>;
          const finiteOr = (value: unknown, fallback: number) =>
            typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback;
          return {
            theoryBestPercent: typeof saved.theoryBestPercent === 'number' && Number.isFinite(saved.theoryBestPercent) ? Math.min(100, Math.max(0, saved.theoryBestPercent)) : null,
            theoryPassed: saved.theoryPassed === true,
            hazardBestScore: typeof saved.hazardBestScore === 'number' && Number.isFinite(saved.hazardBestScore) ? Math.max(0, saved.hazardBestScore) : null,
            hazardMaxScore: Math.max(50, finiteOr(saved.hazardMaxScore, 50)),
            practicalPasses: finiteOr(saved.practicalPasses, 0),
            practicalRuns: finiteOr(saved.practicalRuns, 0),
          };
        }
      }
    } catch {
      // ignore storage failure
    }
    return {
      theoryBestPercent: null,
      theoryPassed: false,
      hazardBestScore: null,
      hazardMaxScore: 50,
      practicalPasses: 0,
      practicalRuns: 0,
    };
  });
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage failure
    }
  }, [progress]);

  const mergeCloudSummary = useCallback((cloud: Partial<ProgressState>) => {
    setProgress((prev) => ({
      theoryBestPercent:
        cloud.theoryBestPercent !== null && cloud.theoryBestPercent !== undefined
          ? prev.theoryBestPercent !== null
            ? Math.max(prev.theoryBestPercent, cloud.theoryBestPercent)
            : cloud.theoryBestPercent
          : prev.theoryBestPercent,
      theoryPassed: prev.theoryPassed || Boolean(cloud.theoryPassed),
      hazardBestScore:
        cloud.hazardBestScore !== null && cloud.hazardBestScore !== undefined
          ? prev.hazardBestScore !== null
            ? Math.max(prev.hazardBestScore, cloud.hazardBestScore)
            : cloud.hazardBestScore
          : prev.hazardBestScore,
      hazardMaxScore: Math.max(prev.hazardMaxScore, cloud.hazardMaxScore || 50),
      practicalPasses: Math.max(prev.practicalPasses, cloud.practicalPasses ?? 0),
      practicalRuns: Math.max(prev.practicalRuns, cloud.practicalRuns ?? 0),
    }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void Promise.all([import('./lib/firebase'), import('firebase/auth')]).then(
      ([firebase, authSdk]) => {
        if (cancelled) return;
        void authSdk.getRedirectResult(firebase.auth).catch((err: unknown) => {
          if (!cancelled) setAuthError(getGoogleSignInErrorMessage(err));
        });
        void firebase.testFirestoreConnection();
        unsubscribe = authSdk.onAuthStateChanged(firebase.auth, async (nextUser) => {
          setUser(nextUser);
          setAuthLoading(false);
          if (!nextUser) return;

          try {
            const cloudProgress = await firebase.getUserProgressFromFirestore(nextUser);
            const local = progressRef.current;
            const restored: ProgressState = cloudProgress
              ? {
                  theoryBestPercent:
                    cloudProgress.theoryBestPercent === null
                      ? local.theoryBestPercent
                      : local.theoryBestPercent === null
                        ? cloudProgress.theoryBestPercent
                        : Math.max(local.theoryBestPercent, cloudProgress.theoryBestPercent),
                  theoryPassed: local.theoryPassed || cloudProgress.theoryPassed,
                  hazardBestScore:
                    cloudProgress.hazardBestScore === null
                      ? local.hazardBestScore
                      : local.hazardBestScore === null
                        ? cloudProgress.hazardBestScore
                        : Math.max(local.hazardBestScore, cloudProgress.hazardBestScore),
                  hazardMaxScore: Math.max(local.hazardMaxScore, cloudProgress.hazardMaxScore),
                  practicalPasses: Math.max(local.practicalPasses, cloudProgress.practicalPasses),
                  practicalRuns: Math.max(local.practicalRuns, cloudProgress.practicalRuns),
                }
              : local;
            setProgress(restored);
            await firebase.syncUserProfileToFirestore(nextUser, restored);
          } catch (err) {
            // Preserve local progress when Firestore is offline or temporarily rejects a read.
            console.warn('Cloud progress restore skipped; local progress remains available.', err);
          }
        });
      }
    ).catch((err) => {
      console.warn('Cloud sign-in services could not be loaded; local practice remains available.', err);
      if (!cancelled) setAuthLoading(false);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mergeCloudSummary]);

  const persistAttemptCloud = useCallback(
    async (
      attempt: {
        mode: 'theory' | 'hazard' | 'practical';
        topicOrScenario: string;
        score: number;
        maxScore: number;
        passed: boolean;
        minorFaults?: number;
        seriousFaults?: number;
        accuracyScore?: number;
        positioningScore?: number;
        controlScore?: number;
      },
      nextProgress: ProgressState
    ) => {
      const firebase = await import('./lib/firebase');
      const current = firebase.auth.currentUser;
      if (!current) return;

      try {
        await Promise.all([
          firebase.recordAttemptInFirestore(current, attempt),
          firebase.syncUserProfileToFirestore(current, nextProgress),
        ]);
      } catch (err) {
        console.error('Firestore attempt sync error:', err);
      }
    },
    [mergeCloudSummary]
  );

  const handleGoogleSignIn = async () => {
    if (signInPending) return;
    setAuthError(null);
    setSignInPending(true);
    try {
      const firebase = await import('./lib/firebase');
      await firebase.signInWithGoogle();
    } catch (err) {
      setAuthError(getGoogleSignInErrorMessage(err));
    } finally {
      setSignInPending(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthError(null);
    try {
      const firebase = await import('./lib/firebase');
      await firebase.signOutGoogle();
    } catch (err) {
      setAuthError(getGoogleSignInErrorMessage(err));
    }
  };

  const launchPractical = (scenarioId: PracticalScenarioId = 'mock-route') => {
    setPracticalScenario(scenarioId);
    setSection('practical');
  };

  if (section === 'practical') {
    return (
      <Suspense fallback={<div className="min-h-screen grid place-items-center bg-slate-950 text-white"><div className="text-center"><div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-white/25 border-t-emerald-400" /><p className="text-sm text-slate-300">Preparing the 3D driving simulator…</p></div></div>}>
      <PracticalSimulator3D
        initialScenarioId={practicalScenario}
        onExitToAcademy={() => setSection('overview')}
        onRecordPracticalPass={(passed, minors, serious, scoreBreakdown, scId) => {
          const next: ProgressState = {
            ...progress,
            practicalRuns: progress.practicalRuns + 1,
            practicalPasses: progress.practicalPasses + (passed ? 1 : 0),
          };
          setProgress(next);
          void persistAttemptCloud(
            {
              mode: 'practical',
              topicOrScenario: scId || practicalScenario,
              score: scoreBreakdown?.overallScore ?? (passed ? 85 : 50),
              maxScore: 100,
              passed,
              minorFaults: minors,
              seriousFaults: serious ?? 0,
              accuracyScore: scoreBreakdown?.accuracyScore,
              positioningScore: scoreBreakdown?.positioningScore,
              controlScore: scoreBreakdown?.controlScore,
            },
            next
          );
        }}
      />
      </Suspense>
    );
  }

  return (
    <div className="hc-app-shell min-h-screen flex flex-col text-[#0F172A]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="hc-app-header sticky top-0 z-30">
        <div className="hc-header-inner mx-auto max-w-[1440px] px-4 sm:px-7 lg:px-10">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setSection('overview');
            }}
            className="hc-brand whitespace-nowrap shrink-0"
          >
            Highway Craft UK
          </a>

          <nav aria-label="Primary sections" className="hc-main-nav hidden lg:flex items-center gap-1 text-sm font-medium">
            {(
              [
                ['overview', 'Overview'],
                ['academy', 'Driving Academy'],
                ['theory', 'Practice Tests'],
                ['hazard', 'Hazard Clips'],
                ['smtm', 'Vehicle Checks'],
                ['maps', 'UK Maps'],
                ['ai', 'AI & Live Voice'],
              ] as const
            ).map(([key, label]) => {
              const active = section === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSection(key)}
                  className={`hc-nav-button whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#58cc02] text-[#46a302] font-extrabold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {!authLoading &&
              (user ? (
                <div className="hc-account-pill flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                    {user.displayName || user.email || 'Learner'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignOut()}
                    aria-label="Sign out"
                    title="Sign out"
                    className="text-slate-500 hover:text-slate-900 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={signInPending}
                  aria-busy={signInPending}
                  className="hc-signin-button px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#0B4F8A]" />
                  {signInPending ? 'Connecting…' : 'Sign in with Google'}
                </button>
              ))}

            <button
              type="button"
              data-start="true"
              onClick={() => launchPractical('mock-route')}
              className="hc-launch-button px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
            >
              Launch 3D Drive
            </button>
          </div>
        </div>

        {/* Mobile / tablet navigation row */}
        <div className="hc-mobile-nav lg:hidden px-4 py-2 flex items-center gap-2.5 overflow-x-auto text-xs font-medium">
          {(
            [
              ['overview', 'Home'],
              ['academy', 'Learn'],
              ['theory', 'Tests'],
              ['hazard', 'Hazards'],
              ['smtm', 'Checks'],
              ['maps', 'UK Maps'],
              ['ai', 'AI Voice'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`hc-mobile-nav-button px-3 py-1.5 whitespace-nowrap shrink-0 ${
                section === key ? 'is-active' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {authError && (
        <div role="alert" className="bg-rose-50 border-b border-rose-200 text-rose-800 px-6 py-2 text-xs text-center">
          {authError}
        </div>
      )}

      <main className="flex-1">
        {section === 'overview' && (
          <HomeJourney
            progress={progress}
            signedIn={Boolean(user)}
            scenarios={PRACTICAL_SCENARIOS}
            onNavigate={(s) => setSection(s)}
            onLaunch={(id) => launchPractical(id as PracticalScenarioId)}
          />
        )}

        <Suspense fallback={<div className="mx-auto max-w-7xl px-6 py-16 text-center text-sm font-medium text-slate-500">Loading learning module…</div>}>
        {section === 'academy' && <TheoryAcademy onStartPractice={() => setSection('theory')} />}
        {section === 'theory' && (
          <TheoryTestStudio
            onRecordScore={(percent, passed, correctCount, totalQuestions, topic) => {
              const next: ProgressState = {
                ...progress,
                theoryBestPercent:
                  progress.theoryBestPercent === null
                    ? percent
                    : Math.max(progress.theoryBestPercent, percent),
                theoryPassed: progress.theoryPassed || passed,
              };
              setProgress(next);
              void persistAttemptCloud(
                {
                  mode: 'theory',
                  topicOrScenario: topic || 'Theory Practice',
                  score: correctCount ?? percent,
                  maxScore: totalQuestions ?? 100,
                  passed,
                },
                next
              );
            }}
          />
        )}

        {section === 'hazard' && (
          <HazardPerceptionStudio
            onRecordScore={(total, maxScore) => {
              const next: ProgressState = {
                ...progress,
                hazardBestScore:
                  progress.hazardBestScore === null
                    ? total
                    : Math.max(progress.hazardBestScore, total),
                hazardMaxScore: maxScore,
              };
              setProgress(next);
              void persistAttemptCloud(
                {
                  mode: 'hazard',
                  topicOrScenario: 'Hazard Perception Clips',
                  score: total,
                  maxScore,
                  passed: total >= Math.ceil((maxScore * 44) / 75),
                },
                next
              );
            }}
          />
        )}

        {section === 'smtm' && <ShowMeTellMeStudio />}
        {section === 'maps' && <TestCentresMapStudio />}
        {section === 'ai' && <AiInstructorStudio />}
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-[#0B4F8A]" />
            <span>Highway Craft UK · Aligned with The Official Highway Code &amp; DVSA Test Standards</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Left-hand traffic · RHD UK Controls
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
