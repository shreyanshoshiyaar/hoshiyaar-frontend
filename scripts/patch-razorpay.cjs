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
// Step 2: always keep Razorpay's own number (0 = closed by the student, 2 = no internet, ...),
// which the error text alone doesn't carry.
const MARK2 = '// HY sdk code';
const addCode = (src) => {
  if (src.includes(MARK2)) return src;
  const at = '                lastSavedCall.reject(hyErr, hyErr, new JSObject());';
  if (src.split(at).length !== 2) { console.error('[patch-razorpay] step 2: reject line not found'); process.exit(1); }
  return src.replace(at, `                ${MARK2}
                try { hyErr = new org.json.JSONObject(hyErr).put("sdk_code", i).toString(); } catch (Exception e) { }
${at}`);
};
if (s.includes(MARK)) {
  const t = addCode(s);
  if (t !== s) { fs.writeFileSync(file, t); console.log('[patch-razorpay] patched (sdk code)'); }
  else console.log('[patch-razorpay] already patched');
  process.exit(0);
}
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
s = addCode(s.replace(from, to));
fs.writeFileSync(file, s);
console.log('[patch-razorpay] patched');
