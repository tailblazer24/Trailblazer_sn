import { useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Auth() {
  const { user, loading } = useAuth();
  const { signIn, signUp } = useAuth();
  const { toast } = useToast();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = isSignUp ? await signUp(email, password) : await signIn(email, password);
    setSubmitting(false);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else if (isSignUp) {
      toast({ title: "Check your email", description: "We sent you a confirmation link." });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 relative overflow-hidden bg-[#0d0a0b] font-sans">
      {/* Background Image with Kintsugi aesthetic + vignette */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-80 mix-blend-luminosity"
        style={{ backgroundImage: "url('/kintsugi-bg.png')" }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,#000000_100%)] opacity-70" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/80" />

      <div className="w-full max-w-md relative z-10 animate-slide-up">
        <Card className="border-white/10 bg-black/40 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden">
          {/* Top glow strip */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber-500 to-transparent opacity-50"></div>
          
          <CardHeader className="text-center pb-4">
          <Link to="/" className="inline-flex items-center justify-center gap-2 mb-2 transition-transform hover:scale-105">
            <BarChart3 className="h-6 w-6 text-amber-500 drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]" />
            <span className="text-lg font-bold text-white drop-shadow-md">Trailblazer</span>
          </Link>
          <CardTitle className="text-white text-2xl font-bold tracking-tight">{isSignUp ? "Create an account" : "Welcome back"}</CardTitle>
          <CardDescription className="text-amber-100/70 font-medium">
            {isSignUp ? "Sign up to start exploring job markets" : "Sign in to your account"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-amber-50 font-medium">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="bg-black/50 border-amber-500/20 text-white placeholder:text-white/30 h-11 focus-visible:ring-amber-500 transition-all rounded-lg" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-amber-50 font-medium">Password</Label>
              <div className="relative">
                <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" minLength={6} className="bg-black/50 border-amber-500/20 text-white placeholder:text-white/30 h-11 pr-10 focus-visible:ring-amber-500 transition-all rounded-lg" />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-sm"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full bg-amber-600 hover:bg-amber-500 text-white shadow-[0_0_20px_rgba(217,119,6,0.2)] hover:shadow-[0_0_25px_rgba(217,119,6,0.4)] transition-all font-semibold border-t border-white/20 h-11 rounded-lg text-base" disabled={submitting}>
              {submitting ? "Please wait..." : isSignUp ? "Sign Up" : "Sign In"}
            </Button>
          </form>
          <div className="mt-6 text-center text-sm text-amber-100/60 font-medium">
            {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
            <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="text-amber-400 hover:text-amber-300 hover:underline font-bold transition-colors">
              {isSignUp ? "Sign In" : "Sign Up"}
            </button>
          </div>
        </CardContent>
        </Card>
        
        {/* Ambient quote */}
        <p className="text-center mt-6 text-xs text-white/40 italic tracking-wider uppercase font-medium">
          Beauty in imperfection. Strength in your next move.
        </p>
      </div>
    </div>
  );
}
