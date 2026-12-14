import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { BookOpen, Bot, Car, CircleHelp, ClipboardCheck, Eye, Home, LogIn, LogOut, MapPin, MoreHorizontal, Settings2, TrafficCone, GraduationCap } from 'lucide-react';
import { PRACTICAL_SCENARIOS, type PracticalScenarioId } from './data/practicalScenarios';
import { ImmersiveFeed, type AppSection } from './components/ImmersiveFeed';

const TheoryAcademy = lazy(() => import('./components/TheoryAcademy').then((m) => ({ default: m.TheoryAcademy })));
const TheoryTestStudio = lazy(() => import('./components/TheoryTestStudio').then((m) => ({ default: m.TheoryTestStudio })));
const HazardPerceptionStudio = lazy(() => import('./components/HazardPerceptionStudio').then((m) => ({ default: m.HazardPerceptionStudio })));
const ShowMeTellMeStudio = lazy(() => import('./components/ShowMeTellMeStudio').then((m) => ({ default: m.ShowMeTellMeStudio })));
const TestCentresMapStudio = lazy(() => import('./components/TestCentresMapStudio').then((m) => ({ default: m.TestCentresMapStudio })));
const AiInstructorStudio = lazy(() => import('./components/AiInstructorStudio').then((m) => ({ default: m.AiInstructorStudio })));
const PracticalSimulator3D = lazy(() => import('./components/PracticalSimulator3D').then((m) => ({ default: m.PracticalSimulator3D })));
import { UkRoadSign } from './components/UkRoadSign';
import type { ManoeuvreScoreBreakdown } from './logic/practicalEngine';

type ActiveSection = AppSection;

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
  const [toolsOpen, setToolsOpen] = useState(false);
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

  const feedMode = section === 'questions' ? 'questions' : section === 'infinite-theory' ? 'theory' : 'home';
  const isFeed = section === 'overview' || section === 'questions' || section === 'infinite-theory';
  const goTo = (next: ActiveSection) => {
    setToolsOpen(false);
    setSection(next);
  };

  return (
    <div className="hc-app-frame">
      <header className="hc-app-topbar">
        <button type="button" className="hc-app-brand" onClick={() => goTo('overview')} aria-label="Highway Craft home">
          <span className="hc-app-mark">HC</span>
          <span className="hc-app-brand-copy"><strong>HIGHWAY CRAFT</strong><small>UK DRIVER LEARNING</small></span>
        </button>
        <div className="hc-app-topbar-centre"><span className="hc-topbar-status-dot" /> THE ROAD TO READY STARTS HERE</div>
        <div className="hc-app-account">
          {!authLoading && (user ? (
            <>
              <span className="hc-app-user">{user.displayName || user.email || 'Learner'}</span>
              <button type="button" className="hc-app-account-button" onClick={() => void handleGoogleSignOut()} aria-label="Sign out"><LogOut size={16} /></button>
            </>
          ) : (
            <button type="button" className="hc-app-signin" onClick={() => void handleGoogleSignIn()} disabled={signInPending}>
              <LogIn size={15} /> {signInPending ? 'Connecting…' : 'Sign in'}
            </button>
          ))}
          {authLoading && <span className="hc-app-user">Checking account…</span>}
          <button type="button" className="hc-app-drive-button" onClick={() => launchPractical('mock-route')}><Car size={16} /> <span>3D Drive</span></button>
        </div>
      </header>

      <aside className="hc-app-rail" aria-label="Main navigation">
        <div className="hc-rail-caption">YOUR FEED</div>
        <button type="button" className={section === 'overview' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('overview')}><Home size={18} /><span>For you</span></button>
        <button type="button" className={section === 'questions' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('questions')}><CircleHelp size={18} /><span>Questions</span><b>∞</b></button>
        <button type="button" className={section === 'infinite-theory' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('infinite-theory')}><GraduationCap size={18} /><span>Theory Infinite</span><b>NEW</b></button>
        <div className="hc-rail-divider" />
        <div className="hc-rail-caption">PRACTISE</div>
        <button type="button" className={section === 'theory' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('theory')}><ClipboardCheck size={18} /><span>Mock test</span></button>
        <button type="button" className={section === 'hazard' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('hazard')}><Eye size={18} /><span>Hazard clips</span></button>
        <button type="button" className={section === 'academy' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('academy')}><BookOpen size={18} /><span>Lesson library</span></button>
        <div className="hc-rail-divider" />
        <div className="hc-rail-caption">MORE TOOLS</div>
        <button type="button" className={section === 'smtm' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('smtm')}><TrafficCone size={18} /><span>Vehicle checks</span></button>
        <button type="button" className={section === 'maps' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('maps')}><MapPin size={18} /><span>Test centres</span></button>
        <button type="button" className={section === 'ai' ? 'hc-rail-link is-active' : 'hc-rail-link'} onClick={() => goTo('ai')}><Bot size={18} /><span>AI instructor</span></button>
        <button type="button" className="hc-rail-drive" onClick={() => launchPractical('mock-route')}><Car size={18} /><span><strong>Get behind the wheel</strong><small>Launch 3D Drive</small></span></button>
        <div className="hc-rail-footer"><span className="hc-rail-footer-mark">HC</span><span>Made for UK roads.<br />Built for your next mile.</span></div>
      </aside>

      <main className={isFeed ? 'hc-app-main is-feed' : 'hc-app-main is-tool-page'}>
        {mapsQuotaExceeded && (
          <div className="hc-app-alert">Google Maps quota reached. Map features may be temporarily limited.</div>
        )}
        {authError && <div role="alert" className="hc-app-alert is-error">{authError}</div>}

        {isFeed && (
          <ImmersiveFeed
            mode={feedMode}
            progress={progress}
            signedIn={Boolean(user)}
            onNavigate={goTo}
            onLaunchDrive={() => launchPractical('mock-route')}
          />
        )}

        {!isFeed && (
          <div className="hc-legacy-tool-wrap">
            <div className="hc-tool-page-top">
              <button type="button" onClick={() => goTo('overview')} className="hc-back-to-feed">← Back to your feed</button>
              <span>HIGHWAY CRAFT / PRACTICE STUDIO</span>
            </div>
            <Suspense fallback={<div className="mx-auto max-w-7xl px-6 py-16 text-center text-sm font-medium text-slate-500">Loading learning module…</div>}>
              {section === 'academy' && <TheoryAcademy onStartPractice={() => goTo('theory')} />}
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
          </div>
        )}
      </main>

      <nav className="hc-app-bottom-nav" aria-label="App navigation">
        <button type="button" className={section === 'overview' ? 'is-active' : ''} onClick={() => goTo('overview')}><Home size={19} /><span>For you</span></button>
        <button type="button" className={section === 'questions' ? 'is-active' : ''} onClick={() => goTo('questions')}><CircleHelp size={19} /><span>Questions</span></button>
        <button type="button" className={section === 'infinite-theory' ? 'is-active' : ''} onClick={() => goTo('infinite-theory')}><GraduationCap size={19} /><span>Theory</span></button>
        <button type="button" className={section === 'hazard' ? 'is-active' : ''} onClick={() => goTo('hazard')}><Eye size={19} /><span>Hazards</span></button>
        <button type="button" className={toolsOpen ? 'is-active' : ''} onClick={() => setToolsOpen((open) => !open)}><MoreHorizontal size={20} /><span>Tools</span></button>
      </nav>

      {toolsOpen && (
        <>
          <button type="button" className="hc-tools-scrim" aria-label="Close tools" onClick={() => setToolsOpen(false)} />
          <div className="hc-tools-sheet">
            <div className="hc-tools-sheet-head"><strong>Your practice studios</strong><button type="button" onClick={() => setToolsOpen(false)}>Close ×</button></div>
            <button type="button" onClick={() => goTo('theory')}><ClipboardCheck size={18} /><span>Full mock theory test<small>Timed DVSA-style practice</small></span></button>
            <button type="button" onClick={() => goTo('academy')}><BookOpen size={18} /><span>Lesson library<small>Structured lessons and topics</small></span></button>
            <button type="button" onClick={() => goTo('smtm')}><TrafficCone size={18} /><span>Vehicle safety checks<small>Show me / tell me practice</small></span></button>
            <button type="button" onClick={() => goTo('maps')}><MapPin size={18} /><span>Test centres<small>Find a UK test location</small></span></button>
            <button type="button" onClick={() => goTo('ai')}><Bot size={18} /><span>AI instructor<small>Ask and practise</small></span></button>
            <button type="button" onClick={() => { setToolsOpen(false); launchPractical('mock-route'); }}><Car size={18} /><span>3D driving simulator<small>Practise behind the wheel</small></span></button>
          </div>
        </>
      )}
    </div>
  );
}
