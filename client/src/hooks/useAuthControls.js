import { useEffect, useState } from "react";
import {
  fetchAndCacheConfig,
  hasConfigCache,
  readConfigCache,
  subscribeConfigCache,
} from "../utils/configCache";

export const DEFAULT_AUTH_CONTROLS = {
  passwordEnabled: true,
  googleEnabled: true,
  facebookEnabled: false,
  phoneOtpEnabled: true,
  smsOtpEnabled: false,
  emailOtpEnabled: true,
};

const normalizeAuthControls = (value = {}) => ({
  passwordEnabled: value.passwordEnabled !== false,
  googleEnabled: value.googleEnabled !== false,
  facebookEnabled: value.facebookEnabled === true,
  phoneOtpEnabled: value.phoneOtpEnabled !== false,
  smsOtpEnabled: value.smsOtpEnabled === true,
  emailOtpEnabled: value.emailOtpEnabled !== false,
});

export const useAuthControls = () => {
  const [authControls, setAuthControls] = useState(() =>
    normalizeAuthControls(readConfigCache("auth-controls", DEFAULT_AUTH_CONTROLS))
  );
  const [loading, setLoading] = useState(() => !hasConfigCache("auth-controls"));

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeConfigCache("auth-controls", (next) => {
      if (active && next) {
        setAuthControls(normalizeAuthControls(next));
        setLoading(false);
      }
    });

    fetchAndCacheConfig(
      "auth-controls",
      "/auth/otp-config",
      (d) => (d?.authControls ? normalizeAuthControls(d.authControls) : null),
      true
    )
      .then((next) => {
        if (active && next) {
          setAuthControls(normalizeAuthControls(next));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { authControls, loading };
};
