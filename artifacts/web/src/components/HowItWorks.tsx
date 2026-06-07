const RENTER_STEPS = [
  { n: 1, title: "Browse & find", desc: "Search for items near you" },
  { n: 2, title: "Pay securely", desc: "Payment held safely until confirmed" },
  { n: 3, title: "Collect the item", desc: "Meet the lister and pick it up" },
  { n: 4, title: "Return when done", desc: "Hand it back at the agreed time" },
];

const LISTER_STEPS = [
  { n: 1, title: "List your item", desc: "Set your price and availability" },
  { n: 2, title: "Get notified", desc: "We'll alert you when someone books" },
  { n: 3, title: "Hand over the item", desc: "Meet the renter and confirm handover" },
  { n: 4, title: "Get paid", desc: "Payout within 1–3 working days" },
];

const TRUST_ITEMS = [
  { icon: "🔒", label: "Secure payments" },
  { icon: "💸", label: "Payouts in 1–3 working days (Mon–Fri)" },
  { icon: "✅", label: "Verified community" },
];

export function HowItWorks() {
  return (
    <section className="mt-16 mb-8">
      <div className="text-center mb-10">
        <h2 className="text-2xl font-bold text-foreground">How it works</h2>
        <p className="text-sm text-muted-foreground mt-1.5">Renting and listing made simple</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <StepsCard title="For Renters" accent="#6366f1" steps={RENTER_STEPS} />
        <StepsCard title="For Listers" accent="#10b981" steps={LISTER_STEPS} />
      </div>

      <div className="bg-card border border-card-border rounded-2xl px-6 py-5">
        <div className="flex flex-col sm:flex-row items-center justify-around gap-4 sm:gap-2">
          {TRUST_ITEMS.map((item) => (
            <div key={item.label} className="flex items-center gap-2.5 text-sm text-foreground font-medium">
              <span className="text-xl leading-none">{item.icon}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function StepsCard({
  title,
  accent,
  steps,
}: {
  title: string;
  accent: string;
  steps: { n: number; title: string; desc: string }[];
}) {
  return (
    <div className="bg-card border border-card-border rounded-2xl p-6">
      <h3 className="text-base font-semibold text-foreground mb-5" style={{ color: accent }}>
        {title}
      </h3>
      <ol className="space-y-4">
        {steps.map((step) => (
          <li key={step.n} className="flex items-start gap-3.5">
            <span
              className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white mt-0.5"
              style={{ backgroundColor: accent }}
            >
              {step.n}
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">{step.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{step.desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
