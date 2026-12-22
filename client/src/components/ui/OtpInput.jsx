// ============================================================
//  OtpInput — 6-box OTP input with auto-advance, paste & backspace
// ============================================================
import { useRef, useEffect } from "react";
import { motion } from "framer-motion";

const OtpInput = ({ value = "", onChange, disabled = false, length = 6 }) => {
  const inputsRef = useRef([]);
  const otpLength = length === 4 ? 4 : 6;
  const digits = Array.isArray(value)
    ? [...value, ...Array(otpLength).fill("")].slice(0, otpLength)
    : String(value).padEnd(otpLength, "").split("").slice(0, otpLength);

  // Focus the first empty box on mount
  useEffect(() => {
    const firstEmpty = digits.findIndex((d) => d === " " || d === "");
    const idx = firstEmpty === -1 ? otpLength - 1 : firstEmpty;
    inputsRef.current[Math.min(idx, otpLength - 1)]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e, index) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) return;
    const char = raw[raw.length - 1]; // take last char in case of paste-into-box

    const next = digits.map((d, i) => (i === index ? char : d));
    onChange(next);

    // Advance focus
    if (index < otpLength - 1) {
      e.target.nextSibling?.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace") {
      if (digits[index] && digits[index] !== " ") {
        // Clear current
        const next = digits.map((d, i) => (i === index ? "" : d));
        onChange(next);
      } else if (index > 0) {
        // Move back
        inputsRef.current[index - 1]?.focus();
        const next = digits.map((d, i) => (i === index - 1 ? "" : d));
        onChange(next);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < otpLength - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, otpLength);
    if (pasted) {
      const nextDigits = pasted.padEnd(otpLength, "").split("").slice(0, otpLength);
      onChange(nextDigits);
      const nextFocus = Math.min(pasted.length, otpLength - 1);
      inputsRef.current[nextFocus]?.focus();
    }
  };

  return (
    <div className="flex gap-3 justify-center">
      {Array.from({ length: otpLength }).map((_, i) => {
        const char = digits[i] && digits[i] !== " " ? digits[i] : "";
        const isFilled = !!char;
        return (
          <motion.input
            key={i}
            ref={(el) => (inputsRef.current[i] = el)}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={char}
            disabled={disabled}
            onChange={(e) => handleChange(e, i)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: i * 0.05, duration: 0.2 }}
            className={`
              w-12 h-14 text-center text-xl font-bold font-mono rounded-xl outline-none
              bg-[var(--dp-bg,var(--bg,#EEDFC7))] text-[var(--ink,#2D2B22)]
              ![box-shadow:var(--master-inner-drop-shadow)] transition-all duration-200 cursor-text
              ${isFilled
                ? "border-2 border-[var(--bb,#607938)]"
                : "border border-[color-mix(in_srgb,var(--ink,#2D2B22)_24%,transparent)] focus:border-2 focus:border-[var(--bb,#607938)]"
              }
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
          />
        );
      })}
    </div>
  );
};

export default OtpInput;
