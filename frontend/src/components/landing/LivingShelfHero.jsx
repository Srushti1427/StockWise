import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import heroCutoutImg from '../../assets/hero-grocer-cutout.png';

const SAMPLE_ALERTS = [
  {
    id: 'paneer',
    dot: 'bg-[#FF7A30]',
    title: 'Paneer: 5 days left',
    desc: 'Offer it to a partner shop',
    desktopPos: 'lg:mr-2 lg:rotate-1',
    floatCls: 'sw-anim-float-card-1',
    delayMs: 220,
  },
  {
    id: 'dal',
    dot: 'bg-[#EAB308]',
    title: 'Toor Dal is running low',
    desc: 'Time to reorder',
    desktopPos: 'lg:-translate-x-8 lg:-rotate-1',
    floatCls: 'sw-anim-float-card-2',
    delayMs: 320,
  },
  {
    id: 'transfer',
    dot: 'bg-[#166534]',
    title: '10 units received',
    desc: 'Stock transfer complete',
    desktopPos: 'lg:mr-1 lg:rotate-1',
    floatCls: 'sw-anim-float-card-3',
    delayMs: 420,
  },
];

/**
 * Hero section modeled on Reference Image 2 with coordinated entrance animations,
 * subtle desktop-only floating, and restrained hover micro-interactions.
 */
function LivingShelfHero() {
  return (
    <section
      id="home"
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#063D24] via-[#075A35] to-[#24834F] text-white"
    >
      {/* MOBILE / TABLET (< lg) RESPONSIVE LAYOUT */}
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 pt-4 pb-10 sm:px-6 lg:hidden">
        {/* Oversized Wordmark */}
        <div
          className="sw-anim-fade-up w-full select-none text-center font-serif text-[clamp(3.3rem,17vw,7.5rem)] font-black leading-[0.88] tracking-[-0.03em] text-[#FFF4DC]"
          style={{ animationDelay: '60ms' }}
          aria-hidden="true"
        >
          StockWise
        </div>

        {/* Central Cutout + Lime Circle */}
        <div className="relative -mt-6 flex w-full items-end justify-center pt-4">
          <div
            className="sw-anim-scale-in absolute bottom-2 left-1/2 h-[240px] w-[240px] -translate-x-1/2 rounded-full bg-[#B5EC42] sm:h-[320px] sm:w-[320px]"
            style={{ animationDelay: '120ms' }}
            aria-hidden="true"
          />
          <img
            src={heroCutoutImg}
            alt="Smiling retailer with grocery cart"
            className="sw-anim-fade-up relative z-10 h-[280px] w-auto object-contain object-bottom sm:h-[360px]"
            style={{ animationDelay: '160ms' }}
          />
        </div>

        {/* Headline & Pill Buttons */}
        <div className="w-full max-w-lg space-y-4 text-left">
          <h1 className="font-display text-[34px] font-extrabold leading-[1.08] tracking-tight sm:text-[42px]">
            <span
              className="sw-anim-fade-up block text-white"
              style={{ animationDelay: '100ms' }}
            >
              Manage Smarter.
            </span>
            <span
              className="sw-anim-fade-up block text-white"
              style={{ animationDelay: '180ms' }}
            >
              Waste Less.
            </span>
            <span
              className="sw-anim-fade-up block text-[#D5FF58]"
              style={{ animationDelay: '260ms' }}
            >
              Grow More.
            </span>
          </h1>

          <div
            className="sw-anim-fade-up flex flex-wrap items-center gap-3"
            style={{ animationDelay: '320ms' }}
          >
            <Link
              to="/register"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#FF7A30] px-6 py-3 text-base font-bold text-[#1F1300] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FF9552] hover:shadow-lg active:translate-y-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#FFF4DC] focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:transform-none"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-base font-bold text-[#063D24] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EAF5EC] hover:shadow-lg active:translate-y-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#FFF4DC] focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:transform-none"
            >
              Explore Features
            </a>
          </div>
        </div>

        {/* Stacked Sample Alerts */}
        <div className="w-full max-w-lg space-y-2.5">
          <p className="text-xs font-medium text-white/80">Sample alerts</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {SAMPLE_ALERTS.map((alert) => (
              <div
                key={alert.id}
                className="sw-anim-fade-up flex items-start gap-3 rounded-2xl bg-white px-4 py-3 text-[#202820] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none"
                style={{ animationDelay: `${alert.delayMs}ms` }}
              >
                <span
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${alert.dot}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-snug">{alert.title}</p>
                  <p className="text-xs text-[#555E55]">{alert.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DESKTOP (1280px–1920px & >=1024px) COMPOSITION MATCHING IMAGE 2 */}
      <div className="relative mx-auto hidden max-w-[1440px] px-8 pt-2 lg:block lg:h-[calc(100vh-64px)] lg:min-h-[600px] lg:max-h-[760px]">
        {/* 1. Oversized Cream Serif "StockWise" spanning width behind person */}
        <div
          className="sw-anim-fade-up pointer-events-none relative z-0 select-none text-center font-serif text-[clamp(7.5rem,16.5vw,15.5rem)] font-black leading-[0.86] tracking-[-0.03em] text-[#FFF4DC]"
          style={{ animationDelay: '60ms' }}
          aria-hidden="true"
        >
          StockWise
        </div>

        {/* 2. Flat Lime-Green Circle behind lower torso & shopping cart */}
        <div
          className="sw-anim-scale-in pointer-events-none absolute bottom-[-40px] left-1/2 z-[5] h-[440px] w-[440px] -translate-x-1/2 rounded-full bg-[#B5EC42] xl:h-[490px] xl:w-[490px]"
          style={{ animationDelay: '140ms' }}
          aria-hidden="true"
        />

        {/* 3. Central Retailer + Shopping Cart Cutout in foreground */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center">
          <div className="sw-anim-float-slow">
            <img
              src={heroCutoutImg}
              alt="Smiling retailer with grocery cart"
              className="sw-anim-fade-up h-[510px] w-auto object-contain object-bottom xl:h-[570px]"
              style={{ animationDelay: '180ms' }}
            />
          </div>
        </div>

        {/* 4. Bottom-Left Headline & Pill CTA Buttons */}
        <div className="absolute bottom-10 left-8 z-20 max-w-md space-y-5">
          <h1 className="font-display text-[44px] font-extrabold leading-[1.06] tracking-tight xl:text-[50px]">
            <span
              className="sw-anim-fade-up block text-white"
              style={{ animationDelay: '100ms' }}
            >
              Manage Smarter.
            </span>
            <span
              className="sw-anim-fade-up block text-white"
              style={{ animationDelay: '180ms' }}
            >
              Waste Less.
            </span>
            <span
              className="sw-anim-fade-up block text-[#D5FF58]"
              style={{ animationDelay: '260ms' }}
            >
              Grow More.
            </span>
          </h1>

          <div
            className="sw-anim-fade-up flex flex-wrap items-center gap-3.5"
            style={{ animationDelay: '320ms' }}
          >
            <Link
              to="/register"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#FF7A30] px-6 py-3 text-base font-bold text-[#1F1300] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FF9552] hover:shadow-xl active:translate-y-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#FFF4DC] focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:transform-none"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-base font-bold text-[#063D24] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EAF5EC] hover:shadow-xl active:translate-y-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#FFF4DC] focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:transform-none"
            >
              Explore Features
            </a>
          </div>
        </div>

        {/* 5. Right-Side Staggered Floating Sample Notification Cards */}
        <div className="absolute bottom-10 right-8 z-20 flex w-[275px] flex-col items-end gap-4 xl:w-[300px]">
          <span
            className="sw-anim-fade-up text-xs font-medium tracking-wide text-white/80"
            style={{ animationDelay: '200ms' }}
          >
            Sample alerts
          </span>

          {SAMPLE_ALERTS.map((alert) => (
            <div
              key={alert.id}
              className={`sw-anim-fade-up w-full ${alert.desktopPos}`}
              style={{ animationDelay: `${alert.delayMs}ms` }}
            >
              <div
                className={`${alert.floatCls} rounded-2xl bg-white px-4 py-3 text-[#202820] shadow-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-xl motion-reduce:transition-none`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${alert.dot}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug text-[#202820]">
                      {alert.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#555E55]">{alert.desc}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default LivingShelfHero;
