import AnimatedBackground from "./components/AnimatedBackground";
import Navigation from "./components/Navigation";
import HeroSection from "./components/HeroSection";
import FlowAnimation from "./components/FlowAnimation";
import HowItWorks from "./components/HowItWorks";
import Features from "./components/Features";
import GetStarted from "./components/GetStarted";
import Footer from "./components/Footer";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#1a1a1a] text-white antialiased">
      <AnimatedBackground />
      <Navigation />
      <main>
        <HeroSection />
        <FlowAnimation />
        <HowItWorks />
        <Features />
        <GetStarted />
      </main>
      <Footer />
    </div>
  );
}
