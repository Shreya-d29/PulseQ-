// ============================================================
// Landing Page - Professional hero section with CTA
// Similar to Practo/Apollo Hospitals landing
// ============================================================

import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ScanLine,
  Monitor,
  BarChart3,
  Shield,
  Zap,
  QrCode,
  Volume2,
  Clock,
  Users,
  ArrowRight,
  CheckCircle2,
  Star,
} from 'lucide-react';

const features = [
  {
    icon: ScanLine,
    title: 'OCR Token Scanning',
    description: 'Scan paper tokens with AI-powered OCR. Seamlessly transition from paper to digital.',
    gradient: 'from-blue-500 to-blue-600',
  },
  {
    icon: Monitor,
    title: 'Live Waiting Room',
    description: 'Real-time queue display with auto-refresh. No page reload needed.',
    gradient: 'from-emerald-500 to-teal-500',
  },
  {
    icon: Zap,
    title: 'AI Wait Prediction',
    description: 'Smart wait-time estimation using consultation history and priority analysis.',
    gradient: 'from-amber-500 to-orange-500',
  },
  {
    icon: QrCode,
    title: 'QR Code Tracking',
    description: 'Generate QR codes for each token. Patients track status on their phones.',
    gradient: 'from-purple-500 to-purple-600',
  },
  {
    icon: Volume2,
    title: 'Voice Announcements',
    description: 'Multi-language announcements in English, Hindi, and Marathi.',
    gradient: 'from-pink-500 to-rose-500',
  },
  {
    icon: BarChart3,
    title: 'Analytics Dashboard',
    description: 'Real-time insights with charts for traffic, trends, and performance.',
    gradient: 'from-indigo-500 to-indigo-600',
  },
];

const stats = [
  { label: 'Avg. Wait Reduced', value: '60%', icon: Clock },
  { label: 'Patient Satisfaction', value: '95%', icon: Star },
  { label: 'Clinics Served', value: '500+', icon: Shield },
  { label: 'Patients Managed', value: '50K+', icon: Users },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white overflow-hidden">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center">
                <Activity className="text-white" size={20} />
              </div>
              <span className="font-bold text-lg gradient-text">Queue Vision Pro</span>
            </div>

            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm text-slate-600 hover:text-blue-600 transition-colors">Features</a>
              <a href="#how-it-works" className="text-sm text-slate-600 hover:text-blue-600 transition-colors">How it Works</a>
              <a href="#stats" className="text-sm text-slate-600 hover:text-blue-600 transition-colors">Impact</a>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/waiting-room"
                className="text-sm text-slate-600 hover:text-blue-600 transition-colors hidden sm:block"
              >
                Waiting Room
              </Link>
              <Link
                to="/login"
                className="px-5 py-2 bg-gradient-to-r from-blue-500 to-emerald-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-blue-500/25 transition-all"
              >
                Staff Login
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-white to-emerald-50" />
        <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-blue-200/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-emerald-200/20 rounded-full blur-3xl" />

        {/* Floating medical icons */}
        {[
          { icon: '🏥', top: '20%', left: '10%', right: undefined as string | undefined, delay: 0 },
          { icon: '💊', top: '30%', left: undefined as string | undefined, right: '15%', delay: 0.5 },
          { icon: '🩺', top: '60%', left: '8%', right: undefined as string | undefined, delay: 1 },
          { icon: '📋', top: '15%', left: undefined as string | undefined, right: '25%', delay: 1.5 },
          { icon: '⏱️', top: '70%', left: undefined as string | undefined, right: '10%', delay: 2 },
        ].map((item, i) => (
          <motion.div
            key={i}
            className="absolute text-3xl opacity-20 hidden lg:block"
            style={{ top: item.top, left: item.left, right: item.right }}
            animate={{
              y: [-15, 15, -15],
              rotate: [-5, 5, -5],
            }}
            transition={{
              duration: 4 + i * 0.5,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: item.delay,
            }}
          >
            {item.icon}
          </motion.div>
        ))}

        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-100 rounded-full text-sm text-blue-600 mb-6">
              <Zap size={14} />
              AI-Powered Clinic Queue Management
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-slate-900 leading-tight">
              Modernize Your
              <br />
              <span className="gradient-text">Clinic Queue</span>
            </h1>

            <p className="mt-6 text-lg sm:text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed">
              Transform paper token systems into a smart digital queue with real-time tracking,
              AI predictions, voice announcements, and analytics.
            </p>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/login"
                className="px-8 py-4 bg-gradient-to-r from-blue-500 to-emerald-500 text-white text-base font-semibold rounded-2xl hover:shadow-2xl hover:shadow-blue-500/25 transition-all flex items-center gap-2"
              >
                Get Started
                <ArrowRight size={18} />
              </Link>
              <Link
                to="/waiting-room"
                className="px-8 py-4 bg-white border border-slate-200 text-slate-700 text-base font-semibold rounded-2xl hover:bg-slate-50 transition-all flex items-center gap-2 shadow-sm"
              >
                <Monitor size={18} />
                View Waiting Room
              </Link>
            </div>
          </motion.div>

          {/* Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="mt-16 relative"
          >
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-1 shadow-2xl max-w-4xl mx-auto">
              <div className="bg-slate-900 rounded-xl p-4">
                {/* Fake browser bar */}
                <div className="flex items-center gap-2 mb-4 px-2">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-500" />
                    <div className="w-3 h-3 rounded-full bg-amber-500" />
                    <div className="w-3 h-3 rounded-full bg-emerald-500" />
                  </div>
                  <div className="flex-1 mx-4 h-7 bg-slate-800 rounded-lg flex items-center px-3">
                    <span className="text-xs text-slate-500">queuevision.app/dashboard</span>
                  </div>
                </div>

                {/* Fake dashboard content */}
                <div className="grid grid-cols-4 gap-3 mb-4">
                  {[
                    { label: 'Waiting', value: '12', color: 'from-blue-500 to-blue-600' },
                    { label: 'Serving', value: '#7', color: 'from-emerald-500 to-emerald-600' },
                    { label: 'Est. Wait', value: '34m', color: 'from-amber-500 to-amber-600' },
                    { label: 'AI Conf.', value: '92%', color: 'from-purple-500 to-purple-600' },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className={`p-3 rounded-lg bg-gradient-to-br ${card.color} text-white`}
                    >
                      <p className="text-xs opacity-70">{card.label}</p>
                      <p className="text-xl font-bold mt-1">{card.value}</p>
                    </div>
                  ))}
                </div>

                {/* Fake table rows */}
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-2 bg-slate-800 rounded-lg">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold">
                        #{i + 6}
                      </div>
                      <div className="flex-1">
                        <div className="h-3 bg-slate-700 rounded w-24" />
                      </div>
                      <div className="h-5 w-16 bg-slate-700 rounded-full" />
                      <div className="h-5 w-12 bg-slate-700 rounded" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Glowing effect */}
            <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/10 via-emerald-500/10 to-purple-500/10 rounded-3xl blur-3xl -z-10" />
          </motion.div>
        </div>
      </section>

      {/* Stats Section */}
      <section id="stats" className="py-16 px-4 bg-gradient-to-r from-blue-600 via-blue-700 to-emerald-600">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="text-center text-white"
            >
              <stat.icon size={24} className="mx-auto mb-2 opacity-70" />
              <p className="text-3xl md:text-4xl font-black">{stat.value}</p>
              <p className="text-sm mt-1 opacity-70">{stat.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
              Everything You Need to
              <br />
              <span className="gradient-text">Manage Your Queue</span>
            </h2>
            <p className="mt-4 text-slate-500 max-w-xl mx-auto">
              A complete solution for modern clinic queue management with AI-powered features
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="p-6 rounded-2xl border border-slate-100 hover:border-blue-100 hover:shadow-lg hover:shadow-blue-500/5 transition-all group"
              >
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform`}>
                  <feature.icon className="text-white" size={22} />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 px-4 bg-gradient-to-br from-slate-50 to-blue-50/50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
              How It Works
            </h2>
            <p className="mt-4 text-slate-500">Simple setup, powerful results</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Register Patients',
                description: 'Add patients manually or scan paper tokens with OCR. Generate digital tokens instantly.',
                icon: Users,
              },
              {
                step: '02',
                title: 'Manage Queue',
                description: 'Call next patient, handle priorities, announce via voice. Everything in real-time.',
                icon: Activity,
              },
              {
                step: '03',
                title: 'Track & Analyze',
                description: 'Patients track via QR codes. View analytics, AI predictions, and optimize operations.',
                icon: BarChart3,
              },
            ].map((item, i) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2 }}
                className="relative text-center"
              >
                <div className="text-6xl font-black text-blue-100 mb-4">{item.step}</div>
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <item.icon className="text-white" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">{item.description}</p>

                {i < 2 && (
                  <div className="hidden md:block absolute top-12 right-0 translate-x-1/2">
                    <ArrowRight className="text-blue-200" size={24} />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-emerald-600 rounded-3xl p-12 md:p-16 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />

              <div className="relative z-10">
                <h2 className="text-3xl sm:text-4xl font-bold mb-4">
                  Ready to Transform Your Clinic?
                </h2>
                <p className="text-blue-100 max-w-xl mx-auto mb-8">
                  Join hundreds of clinics across India that have modernized their queue management
                  with Queue Vision Pro.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link
                    to="/login"
                    className="px-8 py-4 bg-white text-blue-700 font-semibold rounded-2xl hover:bg-blue-50 transition-all flex items-center gap-2 shadow-lg"
                  >
                    Start Managing Queues
                    <ArrowRight size={18} />
                  </Link>
                  <Link
                    to="/track"
                    className="px-8 py-4 bg-white/10 text-white font-semibold rounded-2xl hover:bg-white/20 transition-all border border-white/20"
                  >
                    Track a Token
                  </Link>
                </div>

                <div className="mt-8 flex items-center justify-center gap-6 text-sm text-blue-100">
                  {['No setup fees', 'Free demo', '24/7 support'].map((item) => (
                    <span key={item} className="flex items-center gap-1">
                      <CheckCircle2 size={14} />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center">
              <Activity className="text-white" size={16} />
            </div>
            <span className="font-bold gradient-text">Queue Vision Pro</span>
          </div>
          <p className="text-sm text-slate-400">
            © {new Date().getFullYear()} Queue Vision Pro. Built for Indian Clinics.
          </p>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <Link to="/waiting-room" className="hover:text-blue-500 transition-colors">Waiting Room</Link>
            <Link to="/track" className="hover:text-blue-500 transition-colors">Track Token</Link>
            <Link to="/login" className="hover:text-blue-500 transition-colors">Staff Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
