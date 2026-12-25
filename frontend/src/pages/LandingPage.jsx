import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUp,
  Heart,
  Menu,
  MessageSquare,
  PackageCheck,
  Star,
  X,
} from 'lucide-react';
import StockWiseLogo from '../components/brand/StockWiseLogo';
import LivingShelfHero from '../components/landing/LivingShelfHero';
import {
  FeaturesSection,
  HowItWorksSection,
} from '../components/landing/FeaturesAndJourney';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { Badge, Button, Card, CardContent, Input, Modal } from '../components/ui';
import {
  getApprovedFeedback,
  getProjectLikes,
  submitPublicFeedback,
  toggleProjectLike,
} from '../services/publicService';

const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#feedback', label: 'Feedback' },
  { href: '#about', label: 'About Us' },
];

const WITHOUT_STOCKWISE = [
  {
    item: 'Expiry dates',
    note: 'Written in notebooks or forgotten at the back of the shelf.',
    tag: 'Unchecked',
    tone: 'red',
  },
  {
    item: 'Low & out-of-stock',
    note: 'Fast-moving items run out before anyone notices.',
    tag: 'Stockout',
    tone: 'amber',
  },
  {
    item: 'Near-expiry stock',
    note: 'Perishable batches sit unsold until they expire.',
    tag: 'Wasted',
    tone: 'red',
  },
  {
    item: 'Partner transfers',
    note: 'Phone calls with no clear record of what was sent or received.',
    tag: 'No record',
    tone: 'amber',
  },
];

const WITH_STOCKWISE = [
  {
    item: 'Batch expiry tracking',
    note: 'Every batch gets a countdown tag and sells oldest first (FEFO).',
    tag: 'FEFO active',
  },
  {
    item: 'Auto codes & alerts',
    note: 'Unique SW-codes with automatic low-stock and expiry alerts.',
    tag: 'SW-000014',
  },
  {
    item: 'POS & surplus rescue',
    note: 'Bill fast at the counter or offer near-expiry stock to partner shops.',
    tag: 'Rescued',
  },
  {
    item: 'Tracked handovers',
    note: 'Dual-confirmed transfers with automatic stock & value reporting.',
    tag: 'Logged',
  },
];

const HEART_BURST_PARTICLES = [
  { tx: '-26px', ty: '-22px' },
  { tx: '26px', ty: '-22px' },
  { tx: '-32px', ty: '4px' },
  { tx: '32px', ty: '4px' },
  { tx: '-14px', ty: '-34px' },
  { tx: '14px', ty: '-34px' },
];

/**
 * Public SaaS Landing Page for StockWise.
 */
function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('#home');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [aboutRef, aboutVisible] = useScrollReveal();
  const [feedbackRef, feedbackVisible] = useScrollReveal();

  // Approved feedback state (MongoDB-backed)
  const [testimonials, setTestimonials] = useState([]);
  const [loadingFeedback, setLoadingFeedback] = useState(true);

  // Feedback submission form
  const [fbName, setFbName] = useState('');
  const [fbEmail, setFbEmail] = useState('');
  const [fbRating, setFbRating] = useState(5);
  const [fbMessage, setFbMessage] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbStatus, setFbStatus] = useState({ type: '', text: '' });

  // Heart / Like appreciation state (MongoDB-backed)
  const [likes, setLikes] = useState({ totalLikes: 0, likedByMe: false });
  const [likeBusy, setLikeBusy] = useState(false);
  const [likePulse, setLikePulse] = useState(false);
  const [likeMessage, setLikeMessage] = useState('');

  // Legal info modal
  const [legalModal, setLegalModal] = useState(null);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 450);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const ids = ['home', 'about', 'features', 'how-it-works', 'feedback'];
    const elements = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!elements.length || !('IntersectionObserver' in window)) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries.find((e) => e.isIntersecting);
        if (visibleEntry?.target?.id) {
          setActiveSection(`#${visibleEntry.target.id}`);
        }
      },
      { rootMargin: '-35% 0px -50% 0px', threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [fbRes, likeRes] = await Promise.all([
          getApprovedFeedback({ limit: 6 }),
          getProjectLikes(),
        ]);
        if (!active) return;
        setTestimonials(fbRes.data?.items || []);
        setLikes({
          totalLikes: likeRes.data?.totalLikes || 0,
          likedByMe: Boolean(likeRes.data?.likedByMe),
        });
      } catch {
        // Keep clean empty state if backend is unreachable
      } finally {
        if (active) setLoadingFeedback(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFbStatus({ type: '', text: '' });

    if (fbMessage.trim().length < 5) {
      setFbStatus({
        type: 'error',
        text: 'Please write at least 5 characters in your feedback message.',
      });
      return;
    }

    setFbSubmitting(true);
    try {
      const res = await submitPublicFeedback({
        name: fbName.trim() || undefined,
        email: fbEmail.trim() || undefined,
        rating: fbRating,
        message: fbMessage.trim(),
      });
      setFbStatus({
        type: 'success',
        text:
          res.message ||
          'Thank you! Your feedback has been submitted for review.',
      });
      setFbName('');
      setFbEmail('');
      setFbRating(5);
      setFbMessage('');
    } catch (err) {
      setFbStatus({
        type: 'error',
        text:
          err.message || 'Unable to submit feedback right now. Please try again.',
      });
    } finally {
      setFbSubmitting(false);
    }
  };

  const handleToggleLike = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await toggleProjectLike();
      const nextLiked = Boolean(res.data?.likedByMe);
      setLikes({
        totalLikes: res.data?.totalLikes ?? likes.totalLikes,
        likedByMe: nextLiked,
      });
      if (nextLiked) {
        setLikePulse(true);
        setLikeMessage('Thank you for supporting StockWise!');
        setTimeout(() => setLikePulse(false), 450);
      } else {
        setLikeMessage('Your appreciation was removed.');
      }
    } catch {
      setLikeMessage('Unable to update appreciation right now.');
    } finally {
      setLikeBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-sw-bg text-sw-charcoal">
      {/* SECTION 1: INTEGRATED NAVIGATION BAR */}
      <header className="sw-anim-fade-down sticky top-0 z-40 bg-[#063D24] text-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#home" className="shrink-0" aria-label="StockWise Home">
            <StockWiseLogo inverted />
          </a>

          <nav
            className="hidden items-center gap-7 lg:flex"
            aria-label="Landing Navigation"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`relative py-1 text-sm font-medium transition-colors duration-200 after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:origin-left after:bg-[#D5FF58] after:transition-transform after:duration-200 hover:text-white hover:after:scale-x-100 motion-reduce:after:transition-none ${isActive
                    ? 'text-white after:scale-x-100'
                    : 'text-white/85 after:scale-x-0'
                    }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <Link
              to="/login"
              className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-white/90 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white motion-reduce:transition-none motion-reduce:transform-none"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-[#063D24] motion-reduce:transition-none motion-reduce:transform-none"
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-[#063D24] px-4 py-4 lg:hidden">
            <nav className="flex flex-col space-y-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-white/10"
                >
                  {item.label}
                </a>
              ))}
              <div className="flex gap-2.5 pt-2">
                <Link
                  to="/login"
                  className="flex-1 rounded-full border border-white/30 py-2 text-center text-sm font-semibold text-white hover:bg-white/10"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="flex-1 rounded-full bg-[#FF7A30] py-2 text-center text-sm font-bold text-[#1F1300] hover:bg-[#FF9552]"
                >
                  Get Started
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* SECTION 2: SIGNATURE HERO ("THE LIVING SHELF") */}
      <LivingShelfHero />

      {/* SECTION 3: ABOUT STOCKWISE ("WITHOUT vs WITH STOCKWISE") */}
      <section id="about" ref={aboutRef} className="border-b-4 border-[#D6E1D7] bg-sw-bg">
        <div
          className={`mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8 transition-all duration-500 motion-reduce:transition-none ${aboutVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
        >
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-sw-forest">
              About StockWise
            </p>
            <h2 className="font-display text-2xl font-extrabold text-sw-charcoal sm:text-3xl">
              Everything Your Store Needs, In One Place.
            </h2>
            <p className="text-base text-sw-muted">
              See what changes when daily billing, expiry tracking, and shop
              transfers live on one shelf.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Without StockWise */}
            <div className="rounded-2xl border border-sw-border bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-sw-border pb-3">
                <h3 className="font-display text-lg font-extrabold text-sw-charcoal">
                  Without StockWise
                </h3>
                <span className="rounded-md bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-bold text-[#991B1B]">
                  Manual guesswork
                </span>
              </div>

              <div className="mt-5 space-y-5">
                {WITHOUT_STOCKWISE.map((row) => {
                  const tagCls =
                    row.tone === 'red'
                      ? 'bg-[#FEE2E2] border-[#DC4C4C]/40 text-[#991B1B]'
                      : 'bg-[#FEF3C7] border-[#D97706]/40 text-[#92400E]';
                  const dotCls =
                    row.tone === 'red' ? 'bg-[#DC4C4C]' : 'bg-[#D97706]';

                  return (
                    <div key={row.item}>
                      <div className="flex items-start justify-between gap-3 px-1 pb-2">
                        <div>
                          <p className="text-base font-semibold text-sw-charcoal">
                            {row.item}
                          </p>
                          <p className="mt-0.5 text-sm text-sw-muted">{row.note}</p>
                        </div>
                      </div>
                      <div className="h-2.5 w-full rounded-sm border border-[#D4DCD5] bg-[#EAEFEA]" />
                      <div className="flex justify-end pr-3">
                        <div className="flex flex-col items-center">
                          <div className="h-1.5 w-px bg-[#86A98A]" aria-hidden="true" />
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-bold ${tagCls}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
                            {row.tag}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* With StockWise */}
            <div className="rounded-2xl border-2 border-sw-forest/35 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-sw-border pb-3">
                <h3 className="font-display text-lg font-extrabold text-sw-forest">
                  With StockWise
                </h3>
                <span className="rounded-md bg-sw-mint px-2.5 py-0.5 text-xs font-bold text-sw-forest">
                  One organised shelf
                </span>
              </div>

              <div className="mt-5 space-y-5">
                {WITH_STOCKWISE.map((row) => (
                  <div key={row.item}>
                    <div className="flex items-start justify-between gap-3 px-1 pb-2">
                      <div>
                        <p className="text-base font-semibold text-sw-charcoal">
                          {row.item}
                        </p>
                        <p className="mt-0.5 text-sm text-sw-muted">{row.note}</p>
                      </div>
                    </div>
                    <div className="h-2.5 w-full rounded-sm border border-[#B8C7BA] bg-[#D6E1D7]" />
                    <div className="flex justify-end pr-3">
                      <div className="flex flex-col items-center">
                        <div className="h-1.5 w-px bg-[#166534]" aria-hidden="true" />
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#166534]/30 bg-sw-mint px-2.5 py-0.5 text-xs font-bold text-sw-forest">
                          <span className="h-1.5 w-1.5 rounded-full bg-sw-forest" />
                          {row.tag}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: KEY FEATURES & SECTION 5: HOW IT WORKS */}
      <FeaturesSection />
      <HowItWorksSection />

      {/* SECTION 7: FEEDBACK & HEART APPRECIATION (Side by Side) */}
      <section
        id="feedback"
        ref={feedbackRef}
        className="border-b-4 border-[#D6E1D7] bg-white py-16 sm:py-20"
      >
        <div
          className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 transition-all duration-500 motion-reduce:transition-none ${feedbackVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left: Approved Feedback + Submit Form */}
            <div className="space-y-8 lg:col-span-7">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-sw-forest">
                  Community Feedback
                </p>
                <h2 className="font-display text-2xl font-extrabold text-sw-charcoal sm:text-3xl">
                  What Do You Think About StockWise?
                </h2>
                <p className="text-base text-sw-muted">
                  Only approved feedback is shown below. Every submission is
                  reviewed before publishing.
                </p>
              </div>

              {loadingFeedback ? (
                <p className="text-base text-sw-muted">Loading feedback...</p>
              ) : testimonials.length === 0 ? (
                <div className="rounded-xl border border-dashed border-sw-border bg-sw-bg p-6 text-center">
                  <MessageSquare className="mx-auto h-7 w-7 text-sw-sage" />
                  <p className="mt-2.5 text-base font-semibold text-sw-charcoal">
                    No approved feedback yet
                  </p>
                  <p className="mt-1 text-sm text-sw-muted">
                    Be the first to share your thoughts using the form below.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {testimonials.map((fb) => (
                    <div
                      key={fb._id}
                      className="flex flex-col justify-between rounded-xl border border-sw-border bg-sw-bg p-5"
                    >
                      <div>
                        <div className="flex items-center gap-1 text-sw-orange">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`h-4 w-4 ${idx < fb.rating ? 'fill-current' : 'text-sw-border'
                                }`}
                            />
                          ))}
                        </div>
                        <p className="mt-3 text-base leading-relaxed text-sw-charcoal">
                          &ldquo;{fb.message}&rdquo;
                        </p>
                      </div>
                      <div className="mt-4 border-t border-sw-border pt-3 text-xs text-sw-muted">
                        <span className="font-semibold text-sw-charcoal">{fb.name}</span>
                        <span> · {new Date(fb.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Submit Feedback Form */}
              <Card>
                <CardContent className="p-5 sm:p-6">
                  <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                    <h3 className="font-display text-lg font-bold text-sw-charcoal">
                      Submit Feedback
                    </h3>

                    {fbStatus.text && (
                      <div
                        role="alert"
                        className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${fbStatus.type === 'success'
                          ? 'border-sw-success/30 bg-sw-mint text-sw-forest'
                          : 'border-sw-danger/30 bg-sw-danger/10 text-sw-danger'
                          }`}
                      >
                        {fbStatus.type === 'success' ? (
                          <PackageCheck className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        )}
                        <span>{fbStatus.text}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        label="Name (Optional)"
                        placeholder="Your name"
                        value={fbName}
                        onChange={(e) => setFbName(e.target.value)}
                      />
                      <Input
                        label="Email (Optional)"
                        type="email"
                        placeholder="you@example.com"
                        value={fbEmail}
                        onChange={(e) => setFbEmail(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-sw-charcoal">
                        Rating
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFbRating(star)}
                            aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                            className="rounded-lg p-1.5 transition-transform hover:scale-105 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest"
                          >
                            <Star
                              className={`h-6 w-6 ${star <= fbRating
                                ? 'fill-sw-orange text-sw-orange'
                                : 'text-sw-border'
                                }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="fb-message"
                        className="block text-sm font-medium text-sw-charcoal"
                      >
                        Feedback Message
                      </label>
                      <textarea
                        id="fb-message"
                        rows={4}
                        required
                        minLength={5}
                        maxLength={1000}
                        placeholder="Tell us what works well or what we can improve..."
                        value={fbMessage}
                        onChange={(e) => setFbMessage(e.target.value)}
                        className="w-full rounded-xl border border-sw-border bg-white px-3.5 py-2.5 text-base text-sw-charcoal placeholder:text-sw-muted focus:border-sw-forest focus:outline-none focus:ring-2 focus:ring-sw-forest/15"
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      loading={fbSubmitting}
                    >
                      Submit Feedback
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Right: Project Appreciation – Heart / Like */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-sw-border bg-sw-bg p-7 text-center sm:p-9">
                <p className="text-xs font-semibold uppercase tracking-wider text-sw-forest">
                  Project Appreciation
                </p>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-sw-charcoal sm:text-3xl">
                  Like What We&apos;re Building?
                </h2>
                <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-sw-muted">
                  If you find StockWise useful, show your support by giving it a
                  heart.
                </p>

                <div className="mt-7 flex flex-col items-center gap-3">
                  <div className="relative inline-flex items-center justify-center">
                    {likePulse &&
                      HEART_BURST_PARTICLES.map((p, idx) => (
                        <Heart
                          key={idx}
                          aria-hidden="true"
                          style={{ '--tx': p.tx, '--ty': p.ty }}
                          className="sw-heart-particle pointer-events-none absolute h-3.5 w-3.5 fill-sw-danger text-sw-danger"
                        />
                      ))}

                    <button
                      type="button"
                      onClick={handleToggleLike}
                      disabled={likeBusy}
                      aria-pressed={likes.likedByMe}
                      aria-label="Like StockWise project"
                      className={`inline-flex items-center gap-3 rounded-full border px-7 py-3.5 text-base font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest motion-reduce:transition-none motion-reduce:transform-none ${likes.likedByMe
                        ? 'border-sw-danger/40 bg-sw-danger/10 text-sw-danger shadow-sm'
                        : 'border-sw-border bg-white text-sw-charcoal hover:border-sw-forest/40 hover:bg-sw-mint'
                        }`}
                    >
                      <Heart
                        className={`h-6 w-6 transition-transform duration-300 motion-reduce:transition-none ${likes.likedByMe ? 'fill-sw-danger text-sw-danger' : 'text-sw-muted'
                          } ${likePulse ? 'scale-125' : 'scale-100'}`}
                      />
                      <span>{likes.likedByMe ? 'Liked' : 'Give a Heart'}</span>
                      <span className="rounded-full border border-sw-border bg-sw-bg px-3 py-0.5 text-sm font-bold text-sw-charcoal">
                        {likes.totalLikes}
                      </span>
                    </button>
                  </div>

                  {likeMessage && (
                    <p className="text-sm font-medium text-sw-forest">{likeMessage}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: FINAL CALL TO ACTION (Calm Closing Statement) */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-sw-charcoal sm:text-4xl">
            Ready to Manage Your Inventory Smarter?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-sw-muted sm:text-lg">
            Bring your inventory, stock movements and retail operations together
            with StockWise.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/register">
              <Button variant="primary" size="lg">
                Get Started
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg">
                Login
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 9: FOOTER */}
      <footer className="border-t-4 border-[#D6E1D7] bg-sw-bg py-12 text-sm text-sw-muted">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="space-y-3">
            <StockWiseLogo />
            <p className="text-sm leading-relaxed text-sw-muted">
              Intelligent inventory management, expiry loss prevention, POS
              billing, and surplus redistribution for retail businesses.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-sw-charcoal">
              Navigation
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="hover:text-sw-forest">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-sw-charcoal">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#features" className="hover:text-sw-forest">
                  Inventory &amp; Batch Tracking
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-sw-forest">
                  POS Billing &amp; Invoices
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-sw-forest">
                  Surplus Redistribution
                </a>
              </li>
              <li>
                <a href="#feedback" className="hover:text-sw-forest">
                  Submit Feedback
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-sw-charcoal">
              Legal
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-sw-forest"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-sw-forest"
                >
                  Terms and Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-7xl border-t border-sw-border px-4 pt-6 text-center text-xs text-sw-muted sm:px-6 lg:px-8">
          © {new Date().getFullYear()} StockWise.All rights reserved.
          <div>
            Made By SRUSHTI KISAN SHIVANWAR
          </div>
        </div>
      </footer>

      <Modal
        isOpen={Boolean(legalModal)}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}
      >
        <div className="space-y-2 text-sm text-sw-muted">
          {legalModal === 'privacy' ? (
            <p>
              StockWise stores only the shop, inventory, billing, and optional
              feedback details needed to operate your workspace. Business inventory
              records are isolated per shop account and never shared publicly
              unless you explicitly publish a surplus marketplace listing.
            </p>
          ) : (
            <p>
              StockWise provides inventory tracking, FEFO billing, and rule-based
              expiry risk estimates to support retail decision-making. Shop
              managers remain responsible for verifying physical product safety
              and applicable local tax or food-handling regulations.
            </p>
          )}
        </div>
      </Modal>

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="sw-anim-fade-up fixed bottom-5 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-sw-border bg-sw-forest text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-sw-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest motion-reduce:transition-none motion-reduce:transform-none"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export default LandingPage;

