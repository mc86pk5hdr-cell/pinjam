import { useLocation } from "wouter";

interface CompleteProfileModalProps {
  open: boolean;
  onClose: () => void;
  missing: string[];
}

export function CompleteProfileModal({ open, onClose, missing }: CompleteProfileModalProps) {
  const [, navigate] = useLocation();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative bg-card border border-border rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-2xl">
            👤
          </div>
          <h2 className="text-lg font-semibold text-foreground">Complete your profile first</h2>
          <p className="text-sm text-muted-foreground">
            Before you can continue, please fill in the following details on your profile:
          </p>
        </div>

        <ul className="space-y-1">
          {missing.map((field) => (
            <li key={field} className="flex items-center gap-2 text-sm text-foreground">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
              {field}
            </li>
          ))}
        </ul>

        <div className="flex gap-2 pt-1">
          <button
            onClick={() => { onClose(); navigate("/profile"); }}
            className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition"
          >
            Go to Profile
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-muted transition"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
