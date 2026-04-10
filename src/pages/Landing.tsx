import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MapPin, TrendingUp, Languages, Briefcase, BarChart3, Search, ChevronRight } from "lucide-react";

const benefits = [
  { icon: MapPin, title: "Explore by Location", desc: "Search any city, state, or country to see its job market." },
  { icon: TrendingUp, title: "Salary & Skill Demand", desc: "Compare salaries and discover the most in-demand skills." },
  { icon: Languages, title: "Language Requirements", desc: "Know which languages employers require in each region." },
  { icon: Briefcase, title: "Work Mode Insights", desc: "See the split between remote, hybrid, full-time, and more." },
];

const steps = [
  { num: "1", icon: Search, title: "Enter a Location", desc: "Type any city, state, or country you're curious about." },
  { num: "2", icon: BarChart3, title: "We Analyze", desc: "Our AI scrapes and processes real job listings instantly." },
  { num: "3", icon: ChevronRight, title: "You Decide", desc: "Get actionable insights to make smarter career moves." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#1a0b2e] relative overflow-hidden font-sans">
      {/* Animated Swirl Background from attached image */}
      <div 
        className="absolute -inset-[50%] z-0 opacity-40 mix-blend-screen animate-[spin_100s_linear_infinite]"
        style={{
          backgroundImage: "url('/swirl-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center"
        }}
      ></div>
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/60 via-purple-900/60 to-fuchsia-950/60 z-0 pointer-events-none"></div>

      {/* Skip to Main for Accessibility */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-primary text-white px-4 py-2 rounded-md z-50 font-medium">Skip to main content</a>

      {/* Floating Orbs Effects */}
      <div className="absolute top-10 right-10 w-96 h-96 rounded-full bg-purple-500/20 blur-[100px] pointer-events-none animate-float z-0"></div>
      <div className="absolute bottom-0 left-10 w-96 h-96 rounded-full bg-indigo-500/20 blur-[100px] pointer-events-none animate-float-delayed z-0"></div>

      {/* Nav */}
      <nav className="sticky top-0 z-50 backdrop-blur-xl bg-indigo-950/40 border-b border-white/5 transition-all w-full">
        <div className="flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-7 w-7 text-purple-300" />
            <span className="text-xl font-bold text-white">Trailblazer</span>
          </div>
          <Link to="/auth">
            <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20 hover:bg-white/20">Login</Button>
          </Link>
        </div>
      </nav>

      <main id="main-content">
        {/* Hero */}
        <section className="text-center py-20 px-6 max-w-4xl mx-auto relative z-10 animate-stagger-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-purple-500/20 px-4 py-1.5 text-sm font-medium text-purple-200 mb-6 border border-purple-400/30 backdrop-blur-md">
            <BarChart3 className="h-4 w-4" />
            Career Intelligence Platform
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-white mb-6 drop-shadow-lg">
            Decode any job market<br />
            <span className="text-purple-300">before you make your move</span>
          </h1>
          <p className="text-lg text-purple-100/80 max-w-2xl mx-auto mb-8 font-medium">
            Trailblazer analyzes real job listings to give you location-based salary insights, skill demand, language requirements, and hiring trends - all in one !
          </p>
          <Link to="/auth">
            <Button size="lg" className="text-base px-8 py-6 rounded-xl bg-purple-500 hover:bg-purple-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all">
              Try Now - It's Free
              <ChevronRight className="ml-1 h-5 w-5" />
            </Button>
          </Link>
        </section>

        {/* How it works */}
        <section className="py-24 px-6 relative z-10 border-y border-white/5 bg-black/20 backdrop-blur-sm">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 text-white tracking-tight">How It Works</h2>
            <div className="grid md:grid-cols-3 gap-8 relative">
              {/* Connector Line for Timeline Effect */}
              <div className="hidden md:block absolute top-7 left-[15%] right-[15%] h-[2px] bg-gradient-to-r from-purple-500/0 via-purple-500/30 to-purple-500/0 -z-10"></div>

              {steps.map((s, idx) => (
                <div key={s.num} className={`text-center animate-stagger-${idx + 2} relative z-10`}>
                  <div className="mx-auto w-14 h-14 rounded-full bg-purple-900/80 flex items-center justify-center mb-6 border-2 border-purple-400/30 shadow-[0_0_20px_rgba(168,85,247,0.2)]">
                    <s.icon className="h-6 w-6 text-purple-200" />
                  </div>
                  <h3 className="text-lg font-bold mb-2 text-white">{s.title}</h3>
                  <p className="text-purple-100/70 text-sm leading-relaxed max-w-[250px] mx-auto">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="py-24 px-6 max-w-5xl mx-auto relative z-10">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 text-white tracking-tight">Why Trailblazer?</h2>
          <div className="grid sm:grid-cols-2 gap-6">
            {benefits.map((b, idx) => (
              <div key={b.title} className={`flex gap-5 rounded-2xl border border-white/5 bg-white/5 backdrop-blur-md p-6 hover:bg-white/10 hover:-translate-y-1 transition-all duration-300 shadow-lg hover:shadow-purple-500/10 animate-stagger-${Math.min(idx + 1, 5)}`}>
                <div className="shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500/20 to-indigo-500/20 flex items-center justify-center border border-purple-400/20 shadow-inner">
                  <b.icon className="h-5 w-5 text-purple-200" />
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-2">{b.title}</h3>
                  <p className="text-sm text-purple-100/70 leading-relaxed">{b.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Overlay */}
        <section className="relative z-10 py-24 text-center max-w-3xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-white mb-6">Ready to find your next opportunity?</h2>
          <p className="text-purple-200/80 mb-8 max-w-lg mx-auto">Get complete clarity on the tech landscape before you leap. No credit card required.</p>
          <Link to="/auth">
            <Button size="lg" className="px-8 py-6 rounded-full bg-white text-indigo-950 hover:bg-purple-100 font-semibold shadow-xl hover:shadow-purple-500/30 transition-all text-base">
              Get Started Now
            </Button>
          </Link>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 text-center text-sm text-purple-200/50 border-t border-white/10 relative z-10">
        © {new Date().getFullYear()} Trailblazer. Built to help you find your next opportunity.
      </footer>
    </div>
  );
}
