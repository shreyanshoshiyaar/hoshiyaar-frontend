// Adds Google Play "user choice billing" to @capgo/native-purchases (runs after npm install).
// When purchaseProduct is called with userChoiceBilling: true, Google shows its choice screen
// (Google Play or our own payment). If the student picks ours, the call resolves with
// { userChoice: 'alternative', externalTransactionToken, originalExternalTransactionId, products }
// instead of a Play purchase; the app then takes the payment with Razorpay and the server
// reports it to Google. Safe to run more than once.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'node_modules', '@capgo', 'native-purchases', 'android', 'src', 'main',
  'java', 'ee', 'forgr', 'nativepurchases', 'NativePurchasesPlugin.java');
if (!fs.existsSync(file)) { console.log('[patch-native-purchases] plugin not installed, skipped'); process.exit(0); }
let s = fs.readFileSync(file, 'utf8');
const MARK = '// HY user choice billing';
if (s.includes(MARK)) { console.log('[patch-native-purchases] already patched'); process.exit(0); }

const swap = (from, to) => {
  const n = s.split(from).length - 1;
  if (n !== 1) { console.error(`[patch-native-purchases] expected 1 match, found ${n}: ${from.slice(0, 70)}`); process.exit(1); }
  s = s.replace(from, to);
};

swap('import com.android.billingclient.api.QueryPurchasesParams;\n',
  'import com.android.billingclient.api.QueryPurchasesParams;\nimport com.android.billingclient.api.UserChoiceDetails;\nimport com.getcapacitor.JSArray;\n');

swap('            client = BillingClient.newBuilder(getContext())\n',
  '            BillingClient.Builder hyBuilder = BillingClient.newBuilder(getContext())\n');

swap(`                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
            billingClient = client;`,
`                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build());
            ${MARK}: only for a purchase that asks for it
            if (purchaseCall != null && Boolean.TRUE.equals(purchaseCall.getBoolean("userChoiceBilling", false))) {
                hyBuilder.enableUserChoiceBilling((UserChoiceDetails details) -> {
                    NativePurchasesLog.d(TAG, "User chose alternative billing");
                    JSObject result = new JSObject();
                    result.put("userChoice", "alternative");
                    result.put("externalTransactionToken", details.getExternalTransactionToken());
                    String original = details.getOriginalExternalTransactionId();
                    result.put("originalExternalTransactionId", original != null ? original : "");
                    JSArray ids = new JSArray();
                    for (UserChoiceDetails.Product p : details.getProducts()) ids.put(p.getId());
                    result.put("products", ids);
                    purchaseCall.resolve(result);
                    closeBillingClient();
                });
            }
            client = hyBuilder.build();
            billingClient = client;`);

fs.writeFileSync(file, s);
console.log('[patch-native-purchases] patched');
