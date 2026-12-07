import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Fingerprint,
  Smartphone,
  Brain,
  LayoutDashboard,
  Globe,
  Lock,
  MapPin,
  AlertTriangle,
  Bell,
  FileText,
  Shield,
} from "lucide-react";
import { useTranslation } from "react-i18next";

gsap.registerPlugin(ScrollTrigger);

const features = [
  {
    icon: Fingerprint,
    title: "id",
    description: "idtext",
    highlights: ["idaadhaar","idtrip","idemergency"],
    color: "rgba(255, 151, 0,0.90)",
    shadowColor: "rgba(255, 151, 0,0.40)"
  },
  {
    icon: Smartphone,
    title: "twa",
    description: "twatext",
    highlights: ["pb","lls","ss"],
    color: "rgba(51, 102, 255,0.90)",
    shadowColor: "rgba(51, 102, 255,0.40)"
  },
  {
    icon: Brain,
    title: "anamoly",
    description: "anamolytext" ,
    highlights: ["anamolyid","anamolyrda","anamolypa"],
    color: "rgba(255, 247, 59, 0.90)",
    shadowColor: "rgba(255, 247, 59, 0.40)"
  },
  {
    icon: LayoutDashboard,
    title: "ad",
    description: "adtext",
    highlights: ["adhm", "adefir", "adam"],
    color: "rgba(112, 251, 255,0.90)",
    shadowColor: "rgba(112, 251, 255,0.40)"
  },
];

const additionalFeatures = [
  { icon: Globe, title: "ms", description: "mstext", color: "rgba(51, 102, 255,0.90)" },
  { icon: Lock, title: "eee", description: "eeetext", color: "rgba(18, 211, 166,0.90)" },
  { icon: MapPin, title: "gf", description: "gftext", color: "rgba(147, 238, 72,0.90)" },
  { icon: AlertTriangle, title: "dd", description: "ddtext", color: "rgba(255, 0, 50,0.90)" },
  { icon: Bell, title: "ia", description: "iatext", color: "rgba(172, 112, 254,0.90)" },
  { icon: FileText, title: "aefir", description: "aefirtext", color: "rgba(255, 151, 0,0.90)" },
];

const Features = () => {
  const { t } = useTranslation();
  const sectionRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Multi-depth background parallax scrubbed to scroll
      gsap.fromTo(
        ".parallax-layer-slow",
        { y: -40 },
        {
          y: 60,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 1.2,
          },
        }
      );

      gsap.fromTo(
        ".parallax-layer-mid",
        { y: 70, scale: 0.96 },
        {
          y: -110,
          scale: 1.08,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 1.4,
          },
        }
      );

      gsap.fromTo(
        ".parallax-layer-fast",
        { y: 120, rotate: -6 },
        {
          y: -160,
          rotate: 8,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        }
      );

      // Smooth reveal for section header
      gsap.from(".features-header-reveal", {
        y: 36,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".features-header",
          start: "top 86%",
          once: true,
        },
      });

      // Smooth staggered reveal for primary feature cards
      gsap.from(".feature-card-reveal", {
        y: 52,
        scale: 0.96,
        opacity: 0,
        duration: 0.8,
        stagger: 0.14,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".features-main-grid",
          start: "top 84%",
          once: true,
        },
      });

      // Smooth staggered reveal for secondary mini-cards
      gsap.from(".feature-mini-reveal", {
        y: 30,
        scale: 0.95,
        opacity: 0,
        duration: 0.65,
        stagger: 0.07,
        ease: "power2.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".features-mini-grid",
          start: "top 88%",
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="features"
      className="py-24 md:py-32 relative overflow-hidden"
    >
      {/* Seamless top blend from hero background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[rgba(2,16,42,0.95)] to-transparent z-[1]" />

      {/* Parallax Background Layers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        {/* Slow-moving masked tech grid */}
        <div className="parallax-layer-slow parallax-grid absolute -inset-y-24 inset-x-0 opacity-55 will-change-transform" />

        {/* Mid-speed glowing ambient orbs */}
        <div className="parallax-layer-mid absolute -top-24 -right-24 w-[34rem] h-[34rem] rounded-full bg-[radial-gradient(circle,rgba(18,211,166,0.22)_0%,rgba(59,130,246,0.1)_45%,transparent_72%)] blur-2xl will-change-transform" />
        <div className="parallax-layer-mid absolute -bottom-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.24)_0%,rgba(14,165,233,0.08)_50%,transparent_75%)] blur-3xl will-change-transform" />

        {/* Fast-moving subtle orbital depth rings */}
        <div className="parallax-layer-fast absolute top-1/3 left-1/2 -translate-x-1/2 w-[46rem] h-[46rem] rounded-full border border-cyan-400/10 shadow-[0_0_80px_rgba(34,211,238,0.06)] will-change-transform" />
        <div className="parallax-layer-fast absolute top-1/4 right-[10%] w-64 h-64 rounded-full border border-emerald-400/15 will-change-transform" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        {/* Section Header */}
        <div className="features-header text-center max-w-3xl mx-auto mb-16 md:mb-20">
          <div className="features-header-reveal inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[rgba(18,211,166,0.5)] bg-[rgba(8,16,36,0.65)] backdrop-blur-md mb-6">
            <Shield className="w-4 h-4 text-cyan-300" />
            <span className="block text-sm text-cyan-100/90">{t("cpf")}</span>
          </div>
          <h2 className="features-header-reveal text-gradient text-3xl md:text-4xl lg:text-5xl font-bold mb-6">
            {t("cfe")}
          </h2>
          <p className="features-header-reveal text-lg text-slate-300/90">
            {t("cfetext")}
          </p>
        </div>

        {/* Main Features Grid */}
        <div className="features-main-grid grid md:grid-cols-2 gap-6 md:gap-8 mb-16">
          {features.map((feature, index) => {
            return (
              <div
                key={index}
                className="feature-card-reveal feature-card-surface group relative rounded-2xl p-6 md:p-8 border transition-all duration-300 border-(--card-color) hover:-translate-y-1.5 hover:shadow-[0_14px_40px_-10px_var(--shadow-color)]"
                style={{
                  '--card-color': feature.color,
                  '--shadow-color': feature.shadowColor
                }}
              >
                
                {/* Icon */}
                <div className="w-14 h-14 rounded-xl border border-(--card-color) bg-(--shadow-color) flex items-center justify-center mb-6 transition-transform duration-300 group-hover:scale-110">
                  <feature.icon className="w-7 h-7 text-white" />
                </div>

                {/* Content */}
                <h3 className="font-display text-xl md:text-2xl font-bold mb-3 text-foreground">
                  {t(feature.title)}
                </h3>
                <p className="text-slate-300/85 mb-6">
                  {t(feature.description)}
                </p>

                {/* Highlights */}
                <div className="flex flex-wrap gap-2">
                  {feature.highlights.map((highlight, hIndex) => (
                    <span
                      key={hIndex}
                      className="px-3 py-1.5 rounded-full border-(--card-color) text-sm border bg-white/5"
                    >
                      {t(highlight)}
                    </span>
                  ))}
                </div>

                {/* Decorative Corner */}
                <div className="absolute top-0 right-0 w-24 h-24 rounded-bl-3xl rounded-tr-2xl bg-[radial-gradient(circle_at_top_right,var(--shadow-color),transparent_70%)] opacity-45 pointer-events-none" />
              </div>
            );
          })}
        </div>

        {/* Additional Features */}
        <div className="features-mini-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {additionalFeatures.map((feature, index) => (
            <div
              key={index}
              className="feature-mini-reveal feature-card-surface group rounded-xl p-4 text-center transition-all duration-300 cursor-default border border-white/10 hover:-translate-y-1 hover:border-(--card-color)"
              style={{
                  '--card-color': feature.color
                }}
            >
              <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center mx-auto mb-3 group-hover:scale-115 transition-transform duration-300">
                <feature.icon className="w-5 h-5 text-(--card-color)"
                />
              </div>
              <h4 className="font-medium text-sm text-foreground mb-1">{t(feature.title)}</h4>
              <p className="text-xs text-slate-300/80">{t(feature.description)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;
