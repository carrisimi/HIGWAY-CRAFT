import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Gauge,
  GraduationCap,
  Lightbulb,
  Play,
  Target,
  Zap,
} from 'lucide-react';
import { THEORY_QUESTIONS } from '../data/theoryQuestions';
import type { TheoryCategory, TheoryQuestion } from '../logic/theoryEngine';
import { UkRoadSign } from './UkRoadSign';

export type AppSection =
  | 'overview'
  | 'questions'
  | 'infinite-theory'
  | 'academy'
  | 'theory'
  | 'hazard'
  | 'smtm'
  | 'maps'
  | 'ai'
  | 'practical';

type FeedMode = 'home' | 'questions' | 'theory';

interface FeedProgress {
  theoryBestPercent: number | null;
  theoryPassed: boolean;
  hazardBestScore: number | null;
  hazardMaxScore: number;
  practicalPasses: number;
  practicalRuns: number;
}

interface ImmersiveFeedProps {
  mode: FeedMode;
  progress: FeedProgress;
  signedIn: boolean;
  onNavigate: (section: AppSection) => void;
  onLaunchDrive: () => void;
}

const QUESTION_STATS_KEY = 'hc_scroll_question_stats_v1';
const QUESTION_BOOKMARKS_KEY = 'hc_scroll_question_bookmarks_v1';

const THEORY_POSTS: Array<{
  id: string;
  category: TheoryCategory;
  number: string;
  icon: string;
  label: string;
  title: string;
  intro: string;
  points: string[];
  takeaway: string;
  tone: string;
}> = [
  {
    id: 'sign-language',
    category: 'Road & Traffic Signs',
    number: '01',
    icon: '🚦',
    label: 'Read the road',
    title: 'Read the shape before the symbol.',
    intro: 'UK traffic signs are designed to be recognised quickly. Start with the shape and colour, then read the symbol and any extra plate.',
    points: ['Triangles usually warn you about a hazard ahead.', 'Red circles usually show a prohibition or restriction.', 'Blue circles give a mandatory instruction.', 'Rectangles usually provide information or directions.'],
    takeaway: 'Shape first. Symbol second. Extra plate last.',
    tone: 'mint',
  },
  {
    id: 'road-rules',
    category: 'Rules of the Road',
    number: '02',
    icon: '↔️',
    label: 'Road position',
    title: 'Make your position easy to read.',
    intro: 'Good road position gives you space, visibility and time to respond. Keep left unless overtaking or directed otherwise, and avoid drifting between lanes.',
    points: ['Choose your lane early instead of making a last-second move.', 'Use mirrors before changing speed or direction.', 'Do not assume another road user has seen you.', 'Signals communicate an intention; they do not give you priority.'],
    takeaway: 'Be predictable, visible and ready to give way.',
    tone: 'blue',
  },
  {
    id: 'vehicle-knowledge',
    category: 'Vehicle Knowledge',
    number: '03',
    icon: '🛞',
    label: 'Know your vehicle',
    title: 'A safe drive starts before you move.',
    intro: 'A quick walk-around and a sensible cockpit check can reveal problems before they become dangerous on the road.',
    points: ['Check tyres for damage and adequate tread.', 'Make sure lights, indicators and mirrors are clean and working.', 'Set your seat, head restraint and mirrors before moving.', 'Never ignore a warning that could affect safe control.'],
    takeaway: 'Check the car, set yourself up, then set off.',
    tone: 'amber',
  },
  {
    id: 'vulnerable-road-users',
    category: 'Vulnerable Road Users',
    number: '04',
    icon: '🚲',
    label: 'Share the road',
    title: 'Give people more room, not less.',
    intro: 'Pedestrians, cyclists, motorcyclists and horse riders can be harder to see and are more exposed if something goes wrong.',
    points: ['Look carefully for cyclists before turning across a cycle lane.', 'Give horse riders a wide berth and pass slowly.', 'Expect pedestrians near crossings, schools and parked vehicles.', 'Check blind spots before moving off or changing lanes.'],
    takeaway: 'Look twice. Leave space. Pass slowly.',
    tone: 'violet',
  },
  {
    id: 'safety-margins',
    category: 'Safety Margins',
    number: '05',
    icon: '⏱️',
    label: 'Create space',
    title: 'Your safety gap is thinking time.',
    intro: 'Following distance gives you room to react and brake. When grip or visibility gets worse, increase the space you leave.',
    points: ['Use at least a two-second gap in dry conditions.', 'Allow at least double that gap on wet roads.', 'Leave much more room on ice or snow.', 'Large vehicles can hide hazards ahead, so avoid following too closely.'],
    takeaway: 'More speed or less grip means you need more room.',
    tone: 'mint',
  },
  {
    id: 'motorway-rules',
    category: 'Motorway Rules',
    number: '06',
    icon: '🛣️',
    label: 'Motorway mindset',
    title: 'Plan early. Never rush a lane change.',
    intro: 'Motorways move quickly, so observation and planning matter. Read signs early and use slip roads to build an appropriate speed before joining.',
    points: ['Keep left unless overtaking, then return when safe.', 'Do not use the hard shoulder except in an emergency or when directed.', 'Watch overhead signals and variable speed limits.', 'Leave a safe gap and avoid tailgating.'],
    takeaway: 'Look well ahead and make one calm decision at a time.',
    tone: 'blue',
  },
  {
    id: 'alertness',
    category: 'Alertness',
    number: '07',
    icon: '👀',
    label: 'Stay switched on',
    title: 'Notice the clue before the hazard.',
    intro: 'Hazards often have early clues: a ball rolling into the road, brake lights ahead, a person looking ready to cross or a vehicle edging out.',
    points: ['Scan well ahead and keep checking your mirrors.', 'Avoid distractions and never handle a phone while driving.', 'Take breaks before tiredness affects concentration.', 'Adjust your speed when visibility is restricted.'],
    takeaway: 'Spot the clue early, then give yourself time to respond.',
    tone: 'amber',
  },
  {
    id: 'attitude',
    category: 'Attitude',
    number: '08',
    icon: '🧠',
    label: 'Driver mindset',
    title: 'Calm decisions are safer decisions.',
    intro: 'A good driver stays patient and makes room for other people. Competitive or aggressive driving adds risk without getting you anywhere useful.',
    points: ['Do not let pressure from another driver change your safe speed.', 'Be patient with learners and slower road users.', 'Avoid gestures, retaliation and unnecessary horn use.', 'Accept that another road user may make a mistake.'],
    takeaway: 'Drive to make the safest decision, not to win an argument.',
    tone: 'violet',
  },
  {
    id: 'hazard-awareness',
    category: 'Hazard Awareness',
    number: '09',
    icon: '⚠️',
    label: 'Hazard perception',
    title: 'A developing hazard is a reason to act.',
    intro: 'A potential hazard becomes a developing hazard when it starts to affect your path or makes you change speed or direction.',
    points: ['Watch for movement around parked cars and junctions.', 'Look for people who may step into the road.', 'Ease off early when visibility or space is reducing.', 'Avoid harsh reactions when a smooth response is possible.'],
    takeaway: 'Recognise the change, reduce risk and keep control.',
    tone: 'amber',
  },
  {
    id: 'documents',
    category: 'Essential Documents',
    number: '10',
    icon: '📄',
    label: 'Legal essentials',
    title: 'Know what must be valid before you drive.',
    intro: 'Driving legally includes more than knowing how to steer and stop. Make sure the vehicle and driver meet the legal requirements for the journey.',
    points: ['Hold the correct provisional or full driving entitlement.', 'Use a vehicle that is taxed, insured and roadworthy.', 'Check MOT status when an MOT is required.', 'Learners must display the correct L plates and be properly supervised.'],
    takeaway: 'Check your entitlement and the vehicle before every journey.',
    tone: 'blue',
  },
  {
    id: 'incidents',
    category: 'Incidents & Accidents',
    number: '11',
    icon: '🆘',
    label: 'When things go wrong',
    title: 'Protect people first. Then make the scene safe.',
    intro: 'If an incident happens, stay calm, stop where it is safe and deal with injuries or immediate danger before anything else.',
    points: ['Stop and remain at the scene when legally required.', 'Call emergency services when someone is injured or there is serious danger.', 'Do not put yourself or others at further risk.', 'Exchange the required details and report the collision when required.'],
    takeaway: 'Safety first, emergency help when needed, then the required details.',
    tone: 'mint',
  },
];

function shuffle<T>(source: T[]): T[] {
  const result = [...source];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function useEndlessDeck<T>(source: T[], batchSize: number) {
  const [deck, setDeck] = useState<T[]>(() => shuffle(source));
  const [visibleCount, setVisibleCount] = useState(batchSize);

  const loadMore = useCallback(() => {
    setDeck((current) => {
      if (visibleCount + batchSize < current.length) return current;
      const next = shuffle(source);
      if (next.length > 1 && next[0] === current[current.length - 1]) {
        [next[0], next[1]] = [next[1], next[0]];
      }
      return current.concat(next);
    });
    setVisibleCount((current) => current + batchSize);
  }, [batchSize, source, visibleCount]);

  return { deck, visibleCount, loadMore };
}

function useNearEnd(
  rootRef: RefObject<HTMLElement | null>,
  sentinelRef: RefObject<HTMLDivElement | null>,
  loadMore: () => void
) {
  useEffect(() => {
    const root = rootRef.current;
    const target = sentinelRef.current;
    if (!root || !target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { root, rootMargin: '900px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [loadMore, rootRef, sentinelRef]);
}

function readStats(): { answered: number; correct: number } {
  try {
    const raw = localStorage.getItem(QUESTION_STATS_KEY);
    if (!raw) return { answered: 0, correct: 0 };
    const value = JSON.parse(raw) as { answered?: unknown; correct?: unknown };
    return {
      answered: typeof value.answered === 'number' && Number.isFinite(value.answered) ? value.answered : 0,
      correct: typeof value.correct === 'number' && Number.isFinite(value.correct) ? value.correct : 0,
    };
  } catch {
    return { answered: 0, correct: 0 };
  }
}

function AnswerPanel({
  question,
  selected,
  onAnswer,
  compact = false,
}: {
  question: TheoryQuestion;
  selected: number | undefined;
  onAnswer: (index: number) => void;
  compact?: boolean;
}) {
  const isAnswered = selected !== undefined;
  const isCorrect = selected === question.correctIndex;

  return (
    <div className={compact ? 'hc-answer-panel is-compact' : 'hc-answer-panel'}>
      <div className="hc-answer-label"><CircleHelp size={15} /> QUICK KNOWLEDGE CHECK</div>
      <p className="hc-answer-question">{question.prompt}</p>
      <div className="hc-answer-options">
        {question.options.map((option, index) => (
          <button
            key={option}
            type="button"
            disabled={isAnswered}
            onClick={() => onAnswer(index)}
            className={
              'hc-answer-option' +
              (isAnswered && index === question.correctIndex ? ' is-correct' : '') +
              (isAnswered && selected === index && !isCorrect ? ' is-wrong' : '')
            }
          >
            <span className="hc-answer-letter">{String.fromCharCode(65 + index)}</span>
            <span>{option}</span>
            {isAnswered && index === question.correctIndex && <Check size={17} />}
          </button>
        ))}
      </div>
      {isAnswered && (
        <div className={isCorrect ? 'hc-answer-feedback is-good' : 'hc-answer-feedback is-bad'}>
          <strong>{isCorrect ? 'That’s right.' : 'Not quite — learn the rule.'}</strong>
          <span>{question.explanation}</span>
          <small>{question.highwayCodeRef}</small>
        </div>
      )}
    </div>
  );
}

function QuestionStream() {
  // Randomise answer positions independently of question order. Keep the correct
  // answer attached to its option text so grading and feedback remain accurate.
  const randomizedQuestions = useMemo(
    () =>
      THEORY_QUESTIONS.map((question) => {
        const options = shuffle(question.options);
        return {
          ...question,
          options: options as TheoryQuestion['options'],
          correctIndex: options.indexOf(question.options[question.correctIndex]),
        };
      }),
    []
  );
  const { deck, visibleCount, loadMore } = useEndlessDeck(randomizedQuestions, 8);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [stats, setStats] = useState(readStats);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(QUESTION_BOOKMARKS_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  useNearEnd(scrollRef, sentinelRef, loadMore);

  useEffect(() => {
    try {
      localStorage.setItem(QUESTION_STATS_KEY, JSON.stringify(stats));
    } catch {
      // Progress remains available for this session if storage is unavailable.
    }
  }, [stats]);

  useEffect(() => {
    try {
      localStorage.setItem(QUESTION_BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // Bookmarks remain available for this session if storage is unavailable.
    }
  }, [bookmarks]);

  const correctRate = stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0;
  const visibleQuestions = deck.slice(0, visibleCount);

  return (
    <section className="hc-stream-page">
      <div className="hc-stream-heading">
        <div>
          <div className="hc-stream-eyebrow"><span className="hc-live-dot" /> THE QUESTION FEED</div>
          <h1>Keep your <em>edge.</em></h1>
          <p>Fresh UK theory questions. Answer, learn the rule, then scroll straight into the next one.</p>
        </div>
        <div className="hc-stream-badge"><Zap size={15} /> RANDOMISED PRACTICE</div>
      </div>

      <div className="hc-feed-metrics">
        <div><strong>{stats.answered.toLocaleString('en-GB')}</strong><span>answered</span></div>
        <div><strong>{correctRate}%</strong><span>accuracy</span></div>
        <div><strong>{bookmarks.length}</strong><span>saved</span></div>
        <div className="hc-feed-progress"><span style={{ width: correctRate + '%' }} /></div>
      </div>

      <div className="hc-stream-scroll" ref={scrollRef} aria-label="Infinite driving theory question feed">
        <div className="hc-stream-list">
          {visibleQuestions.map((question, index) => {
            const key = String(index) + ':' + question.id;
            const selected = answers[key];
            const saved = bookmarks.includes(question.id);
            return (
              <article className="hc-question-card" key={key}>
                <div className="hc-question-topline">
                  <span className="hc-question-number">QUESTION {String(index + 1).padStart(3, '0')}</span>
                  <span className="hc-topic-pill">{question.category}</span>
                  <button
                    type="button"
                    className={saved ? 'hc-bookmark is-saved' : 'hc-bookmark'}
                    onClick={() => setBookmarks((current) => current.includes(question.id) ? current.filter((id) => id !== question.id) : current.concat(question.id))}
                    aria-label={saved ? 'Remove saved question' : 'Save question'}
                    aria-pressed={saved}
                  >
                    <Bookmark size={17} />
                  </button>
                </div>

                <div className="hc-question-layout">
                  <div className="hc-question-copy">
                    <p className="hc-question-kicker">ONE QUESTION. ONE SAFER DECISION.</p>
                    <h2>{question.prompt}</h2>
                    <p className="hc-question-helper">Choose the best answer. Your explanation appears immediately.</p>
                  </div>
                  {question.signId && (
                    <div className="hc-question-sign">
                      <UkRoadSign signId={question.signId} size={116} />
                      <span>IDENTIFY THE SIGN</span>
                    </div>
                  )}
                </div>

                <div className="hc-question-options">
                  {question.options.map((option, optionIndex) => {
                    const answered = selected !== undefined;
                    const correct = optionIndex === question.correctIndex;
                    const chosen = selected === optionIndex;
                    return (
                      <button
                        type="button"
                        key={option}
                        disabled={answered}
                        onClick={() => {
                          if (answered) return;
                          setAnswers((current) => ({ ...current, [key]: optionIndex }));
                          setStats((current) => ({
                            answered: current.answered + 1,
                            correct: current.correct + (correct ? 1 : 0),
                          }));
                        }}
                        className={
                          'hc-question-option' +
                          (answered && correct ? ' is-correct' : '') +
                          (answered && chosen && !correct ? ' is-wrong' : '')
                        }
                      >
                        <span className="hc-option-letter">{String.fromCharCode(65 + optionIndex)}</span>
                        <span className="hc-option-copy">{option}</span>
                        {answered && correct && <Check size={18} />}
                      </button>
                    );
                  })}
                </div>

                {selected !== undefined && (
                  <div className={selected === question.correctIndex ? 'hc-question-explanation is-correct' : 'hc-question-explanation is-wrong'}>
                    <div className="hc-explanation-heading">
                      <span>{selected === question.correctIndex ? '✓ Correct — nice driving.' : '↗ Learn from this one.'}</span>
                      <small>{question.highwayCodeRef}</small>
                    </div>
                    <p>{question.explanation}</p>
                  </div>
                )}

                <div className="hc-question-footer">
                  <span><BookOpen size={14} /> {question.category}</span>
                  <span>{selected === undefined ? 'Pick an answer to unlock the explanation' : 'Scroll for your next question'} <ArrowDown size={14} /></span>
                </div>
              </article>
            );
          })}
          <div ref={sentinelRef} className="hc-load-sentinel">
            <span className="hc-loading-pulse" />
            <div><strong>More questions are joining your feed.</strong><small>Every question bank round is shuffled before it repeats.</small></div>
            <button type="button" onClick={loadMore}>Load more <ArrowRight size={14} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

function TheoryStream() {
  const { deck, visibleCount, loadMore } = useEndlessDeck(THEORY_POSTS, 5);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [completed, setCompleted] = useState(0);
  useNearEnd(scrollRef, sentinelRef, loadMore);

  const visiblePosts = deck.slice(0, visibleCount);
  const bankByCategory = useMemo(() => {
    const map = new Map<TheoryCategory, TheoryQuestion[]>();
    for (const question of THEORY_QUESTIONS) {
      const pool = map.get(question.category) || [];
      pool.push(question);
      map.set(question.category, pool);
    }
    return map;
  }, []);

  return (
    <section className="hc-stream-page">
      <div className="hc-stream-heading">
        <div>
          <div className="hc-stream-eyebrow"><span className="hc-live-dot" /> THEORY INFINITE</div>
          <h1>Small lessons. <em>Safer miles.</em></h1>
          <p>Scroll through the Highway Code, one practical idea at a time. Every lesson ends with a quick check.</p>
        </div>
        <div className="hc-stream-badge"><GraduationCap size={16} /> LEARN AS YOU GO</div>
      </div>

      <div className="hc-feed-metrics">
        <div><strong>{visiblePosts.length.toLocaleString('en-GB')}</strong><span>lessons loaded</span></div>
        <div><strong>{completed}</strong><span>checks completed</span></div>
        <div><strong>11</strong><span>core topics</span></div>
        <div className="hc-feed-progress"><span style={{ width: Math.min(100, (completed / Math.max(1, visiblePosts.length)) * 100) + '%' }} /></div>
      </div>

      <div className="hc-stream-scroll hc-theory-scroll" ref={scrollRef} aria-label="Infinite theory lessons">
        <div className="hc-theory-list">
          {visiblePosts.map((post, index) => {
            const checkPool = bankByCategory.get(post.category) || THEORY_QUESTIONS;
            const check = checkPool[(Math.floor(index / THEORY_POSTS.length)) % checkPool.length];
            const answerKey = String(index) + ':' + post.id;
            return (
              <article className={'hc-theory-card tone-' + post.tone} key={answerKey}>
                <div className="hc-theory-card-top">
                  <span className="hc-theory-number">{post.number} / 11</span>
                  <span className="hc-theory-label">{post.label}</span>
                  <span className="hc-theory-icon">{post.icon}</span>
                </div>
                <div className="hc-theory-content">
                  <div className="hc-theory-copy">
                    <div className="hc-theory-category">{post.category}</div>
                    <h2>{post.title}</h2>
                    <p>{post.intro}</p>
                    <ul>
                      {post.points.map((point) => <li key={point}><span />{point}</li>)}
                    </ul>
                    <div className="hc-theory-takeaway"><Lightbulb size={17} /><span>{post.takeaway}</span></div>
                  </div>
                  <div className="hc-theory-visual" aria-hidden="true">
                    <span className="hc-theory-visual-ring" />
                    <span className="hc-theory-symbol">{post.icon}</span>
                    <small>HIGHWAY CRAFT / FIELD NOTES</small>
                    <strong>{post.number}</strong>
                  </div>
                </div>

                <AnswerPanel
                  question={check}
                  selected={answers[answerKey]}
                  compact
                  onAnswer={(choice) => {
                    if (answers[answerKey] !== undefined) return;
                    setAnswers((current) => ({ ...current, [answerKey]: choice }));
                    setCompleted((current) => current + 1);
                  }}
                />
                <div className="hc-theory-card-footer"><span><Clock3 size={14} /> 2–3 MIN READ</span><span>Keep scrolling <ArrowDown size={14} /></span></div>
              </article>
            );
          })}
          <div ref={sentinelRef} className="hc-load-sentinel">
            <span className="hc-loading-pulse" />
            <div><strong>Your next lesson is on the way.</strong><small>The theory feed keeps cycling through every core topic.</small></div>
            <button type="button" onClick={loadMore}>Load lessons <ArrowRight size={14} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

function HomeFeed({
  progress,
  signedIn,
  onNavigate,
  onLaunchDrive,
}: Pick<ImmersiveFeedProps, 'progress' | 'signedIn' | 'onNavigate' | 'onLaunchDrive'>) {
  const [questionStats, setQuestionStats] = useState(readStats);

  useEffect(() => {
    const refresh = () => setQuestionStats(readStats());
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const bestScore = progress.theoryBestPercent === null ? '—' : progress.theoryBestPercent + '%';
  const hazardScore = progress.hazardBestScore === null ? '—' : progress.hazardBestScore + '/' + progress.hazardMaxScore;

  return (
    <section className="hc-home-screen">
      <div className="hc-home-welcome">
        <div className="hc-home-label"><Compass size={15} /> YOUR LEARNING ROADMAP</div>
        <h1>Every scroll gets you <em>closer.</em></h1>
        <p>Build your road sense in short sessions. Practice a question, pick up a rule, and keep moving.</p>
        <div className="hc-home-cta-row">
          <button type="button" className="hc-home-primary" onClick={() => onNavigate('questions')}><Play size={16} fill="currentColor" /> Start the question feed</button>
          <button type="button" className="hc-home-secondary" onClick={() => onNavigate('infinite-theory')}><BookOpen size={16} /> Open Theory Infinite</button>
        </div>
        <div className="hc-home-road-art" aria-hidden="true"><span /><span /><span /></div>
        <div className="hc-home-hero-foot"><span><span className="hc-live-dot" /> BUILT FOR UK ROADS</span><span>LEARN / PRACTISE / REPEAT</span></div>
      </div>

      <div className="hc-home-stat-grid">
        <div className="hc-home-stat"><span>QUESTION FEED</span><strong>{questionStats.answered.toLocaleString('en-GB')}</strong><small>questions answered</small></div>
        <div className="hc-home-stat"><span>BEST THEORY SCORE</span><strong>{bestScore}</strong><small>{progress.theoryPassed ? 'Theory pass achieved' : '86% is the practice target'}</small></div>
        <div className="hc-home-stat"><span>HAZARD PRACTICE</span><strong>{hazardScore}</strong><small>best recorded score</small></div>
        <div className="hc-home-stat"><span>DRIVING RUNS</span><strong>{progress.practicalRuns}</strong><small>{progress.practicalPasses} passed</small></div>
      </div>

      <div className="hc-home-section-heading">
        <div><span>CHOOSE YOUR NEXT MOVE</span><h2>Your learning, your pace.</h2></div>
        <span className="hc-home-section-note">{signedIn ? 'Account progress sync is available' : 'Practice is saved on this device'}</span>
      </div>

      <div className="hc-home-feature-grid">
        <button type="button" className="hc-home-feature feature-questions" onClick={() => onNavigate('questions')}>
          <span className="hc-feature-icon"><CircleHelp size={22} /></span><span className="hc-feature-tag">ENDLESS PRACTICE</span>
          <strong>Question feed</strong><small>New random questions from across the UK theory bank, with instant explanations.</small>
          <span className="hc-feature-action">Jump in <ArrowUpRight size={16} /></span>
        </button>
        <button type="button" className="hc-home-feature feature-theory" onClick={() => onNavigate('infinite-theory')}>
          <span className="hc-feature-icon"><GraduationCap size={22} /></span><span className="hc-feature-tag">THEORY INFINITE</span>
          <strong>Learn by scrolling</strong><small>Short lessons, practical examples and a question at the end of each post.</small>
          <span className="hc-feature-action">Start learning <ArrowUpRight size={16} /></span>
        </button>
        <button type="button" className="hc-home-feature feature-drive" onClick={onLaunchDrive}>
          <span className="hc-feature-icon"><Gauge size={22} /></span><span className="hc-feature-tag">PRACTICAL SIMULATOR</span>
          <strong>Take the wheel</strong><small>Enter the existing 3D UK driving simulator and practise real manoeuvres.</small>
          <span className="hc-feature-action">Launch 3D drive <ArrowUpRight size={16} /></span>
        </button>
      </div>

      <div className="hc-home-bottom-row">
        <div className="hc-home-tip"><div className="hc-tip-icon"><Target size={20} /></div><div><strong>Small sessions add up.</strong><p>Try five questions, review one explanation, then come back for another round.</p></div></div>
        <button type="button" className="hc-home-link" onClick={() => onNavigate('hazard')}>Explore hazard perception <ChevronRight size={17} /></button>
      </div>
    </section>
  );
}

export function ImmersiveFeed(props: ImmersiveFeedProps) {
  if (props.mode === 'questions') return <QuestionStream />;
  if (props.mode === 'theory') return <TheoryStream />;
  return (
    <HomeFeed
      progress={props.progress}
      signedIn={props.signedIn}
      onNavigate={props.onNavigate}
      onLaunchDrive={props.onLaunchDrive}
    />
  );
}
