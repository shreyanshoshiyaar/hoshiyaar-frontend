// capacitor-razorpay: when a payment fails or is cancelled without error details, the plugin
// crashed inside onPaymentError and never answered, so the app kept "loading" forever.
// This makes it always answer (with Razorpay's own text). Safe to run more than once.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'node_modules', 'capacitor-razorpay', 'android', 'src', 'main', 'java',
  'com', 'ionicframework', 'capacitor', 'Checkout.java');
if (!fs.existsSync(file)) { console.log('[patch-razorpay] plugin not installed, skipped'); process.exit(0); }
let s = fs.readFileSync(file, 'utf8');
const MARK = '// HY always answer';
if (s.includes(MARK)) { console.log('[patch-razorpay] already patched'); process.exit(0); }
const from = `                try{
                    lastSavedCall.reject(paymentData.getData().getJSONObject("error").toString(),paymentData.getData().getJSONObject("error").toString(), new JSObject());
                }catch (Exception e){
                    e.printStackTrace();
                }`;
const to = `                ${MARK}
                if (lastSavedCall == null) return;
                String hyErr = null;
                try{
                    hyErr = paymentData.getData().getJSONObject("error").toString();
                }catch (Exception e){
                    e.printStackTrace();
                }
                if (hyErr == null) {
                    try { hyErr = new org.json.JSONObject().put("code", i).put("description", s == null ? "" : s).toString(); }
                    catch (Exception e) { hyErr = "{\\"code\\":" + i + "}"; }
                }
                lastSavedCall.reject(hyErr, hyErr, new JSObject());`;
const n = s.split(from).length - 1;
if (n !== 1) { console.error(`[patch-razorpay] expected 1 match, found ${n}`); process.exit(1); }
s = s.replace(from, to);
fs.writeFileSync(file, s);
console.log('[patch-razorpay] patched');
