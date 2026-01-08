import Link from "next/link";
import { ArrowRight, MessageSquare, Shield, Zap } from "lucide-react";
import AuthLayout from "@/components/auth/AuthLayout";

export default function Home() {
  return (
    <AuthLayout>
      <div className="text-center space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
        <div className="space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium uppercase tracking-wider mb-2">
            <Zap size={14} className="fill-current" />
            <span>Next Generation Chat</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Connect <span className="text-gradient">instantly</span>,<br />
            chat securely.
          </h1>
          <p className="max-w-md mx-auto text-lg text-zinc-400 leading-relaxed">
            Experience the future of real-time communication with our premium, end-to-end encrypted chat platform.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link
            href="/signup"
            className="w-full sm:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-2xl transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2 group shadow-xl shadow-blue-600/20"
          >
            Get Started Free
            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl border border-zinc-800 transition-all"
          >
            Sign In
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12">
          {[
            { icon: MessageSquare, title: "Real-time", desc: "Instant messaging with no lag." },
            { icon: Shield, title: "Secure", desc: "Your privacy is our priority." },
            { icon: Zap, title: "Modern", desc: "Built with the latest tech stack." }
          ].map((feature, i) => (
            <div key={i} className="glass p-6 rounded-2xl text-left space-y-3 hover:border-blue-500/30 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400">
                <feature.icon size={20} />
              </div>
              <h3 className="font-bold text-white">{feature.title}</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}
