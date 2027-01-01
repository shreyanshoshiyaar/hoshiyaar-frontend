import { useEffect, useState } from 'react';
import paymentService from '../../services/paymentService.js';

// Live plan prices for the policy pages, so the text follows Admin → Payments.
// Falls back to the launch prices while loading or if the request fails.
const FALLBACK = { science: 199, sst: 149, bundle: 249, gita: 99 };

export const usePolicyPrices = () => {
  const [p, setP] = useState(FALLBACK);
  useEffect(() => {
    let alive = true;
    paymentService.getPublicConfig().then((cfg) => {
      const by = Object.fromEntries((cfg?.plans || []).map((x) => [x.code, Number(x.amount) || 0]));
      if (!alive) return;
      setP({
        science: by.pass_6m || FALLBACK.science,
        sst: by.sst_pass_6m || FALLBACK.sst,
        bundle: by.sci_sst_bundle || FALLBACK.bundle,
        gita: by.gita_chapter || FALLBACK.gita,
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return p;
};

// Date every Science / SST / bundle pass ends this session.
export const PASS_END_TEXT = '31 March 2027';
