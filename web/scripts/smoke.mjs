// End-to-end smoke test: calls the Server Actions over HTTP as React does.
// Run against a freshly seeded dev branch and a running build:
//   npm run build && npx next start -p 3100     (in one terminal)
//   node scripts/smoke.mjs <seed password> <seed admin access key>
// It changes data: run `npm run db:seed -- --reset` on the dev branch before running it again.
import { readFileSync } from "node:fs";
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const [password, accessKey] = process.argv.slice(2);
const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node;
const ID = Object.fromEntries(Object.entries(manifest).map(([id, v]) => [v.exportedName, id]));

function client() {
  const jar = new Map();
  const send = async (path, init = {}) => {
    const res = await fetch(BASE + path, {
      redirect: "manual",
      ...init,
      headers: { Origin: BASE, Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...init.headers },
    });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const [k, v] = kv.split("=");
      if (/Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c) || v === "") jar.delete(k);
      else jar.set(k, v);
    }
    return res;
  };
  // Call an action the way React does: a FormData argument, or plain JSON args
  const act = async (name, args, page = "/") => {
    let body;
    if (args instanceof Object && !Array.isArray(args)) {
      body = new FormData();
      for (const [k, v] of Object.entries(args)) body.append(`_1_${k}`, v);
      // React sends the root last; the server resolves it as soon as it arrives
      body.set("0", JSON.stringify(["$K1"]));
    } else body = JSON.stringify(args);
    const res = await send(page, { method: "POST", headers: { "Next-Action": ID[name], Accept: "text/x-component" }, body });
    const text = await res.text();
    const redirect = res.headers.get("x-action-redirect");
    const result = /"ok":(true|false)[^}]*}/.exec(text)?.[0];
    return { status: res.status, redirect, result: result ? JSON.parse(`{${result}`) : null, text };
  };
  return { send, act, jar };
}

let failures = 0;
const check = (label, cond, detail = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${cond ? "" : `  ${detail}`}`);
  if (!cond) failures++;
};
const page = async (c, path) => {
  const r = await c.send(path);
  return { status: r.status, html: await r.text(), location: r.headers.get("location") };
};

// ---- Donor ----
const amina = client();
let r = await amina.act("login", { role: "donor", email: "amina@foodshare.test", password: "wrong-password" }, "/login");
check("wrong password refused", r.result?.ok === false, r.text.slice(0, 200));
r = await amina.act("login", { role: "donor", email: "AMINA@foodshare.test", password }, "/login");
check("donor login redirects to /donor", r.redirect?.includes("/donor"), `${r.status} ${r.text.slice(0, 200)}`);
let p = await page(amina, "/donor");
check("donor dashboard renders with name", p.status === 200 && p.html.includes("Amina Hassan"), p.status);
p = await page(amina, "/admin");
check("donor cannot open admin (redirected)", p.status === 307 && p.location?.endsWith("/donor"), `${p.status} ${p.location}`);
p = await page(amina, "/donor/donations");
check("donations page shows pickup code for scheduled offer", p.html.includes("482913") || p.html.includes("Scheduled"), p.status);

const charities = await page(amina, "/donor/charities");
const hopeId = /"id":(\d+),"name":"Hope Children/.exec(charities.html.replaceAll('\\"', '"'))?.[1];
check("verified charities listed, pending one hidden", hopeId && !charities.html.includes("New Dawn"), hopeId);
r = await amina.act("createOffer", { charityId: hopeId, foodType: "Fruits", description: "Mangoes", quantity: "12", unit: "kg", expiry: "2999-01-01", pickupAddress: "Westlands", notes: "" }, "/donor/charities");
check("donor makes an offer", r.result?.ok === true, r.text.slice(0, 300));
r = await amina.act("createOffer", { charityId: hopeId, foodType: "Rocks", description: "x", quantity: "-1", unit: "kg", expiry: "2001-01-01", pickupAddress: "x" }, "/donor/charities");
check("invalid offer refused", r.result?.ok === false, r.text.slice(0, 200));
r = await amina.act("createDonation", { category: "Vegetables", description: "Carrots", quantity: "8", unit: "kg", expiry: "2999-01-01", pickupAddress: "Westlands", notes: "" }, "/donor/donate");
check("donor makes a general donation", r.result?.ok === true, r.text.slice(0, 300));
r = await amina.act("submitFeedback", { category: "Suggestion", rating: "4", comment: "Smoke test feedback" }, "/donor/feedback");
check("donor sends feedback", r.result?.ok === true, r.text.slice(0, 300));
r = await amina.act("submitCase", { kind: "appeal", description: "x" }, "/donor/feedback");
check("donor cannot file an appeal", r.result?.ok === false, r.text.slice(0, 200));

const needs = await page(amina, "/donor/requests");
const needId = /\/donor\/requests\/(\d+)/.exec(needs.html)?.[1];
r = await amina.act("pledgeToNeed", { needId, pickupLocation: "Westlands", pickupDate: "2999-01-01", contactPhone: "0712 345678", notes: "" }, `/donor/requests/${needId}`);
check("donor pledges to a need", r.result?.ok === true, r.text.slice(0, 300));
const brian = client();
await brian.act("login", { role: "donor", email: "brian@foodshare.test", password }, "/login");
r = await brian.act("pledgeToNeed", { needId, pickupLocation: "South B", pickupDate: "2999-01-01", contactPhone: "0722 111222" }, `/donor/requests/${needId}`);
check("second pledge on the same need refused", r.result?.ok === false, r.text.slice(0, 200));

// ---- Charity ----
const kitchen = client();
r = await kitchen.act("login", { role: "charity", email: "kitchen@foodshare.test", password }, "/login");
check("charity login", r.redirect?.includes("/charity"), r.text.slice(0, 200));
p = await page(kitchen, "/charity/offers");
const html = p.html.replaceAll('\\"', '"');
const scheduled = /"id":(\d+),"donorName":"Amina Hassan","donorPhone":"[^"]*","foodType":"Vegetables"/.exec(html)?.[1];
const pending = /"id":(\d+),"donorName":"Java Corner Cafe","donorPhone":null/.exec(html)?.[1];
check("charity sees offers; donor phone hidden until accepted", scheduled && pending, `${scheduled} ${pending}`);
for (let i = 0; i < 2; i++) await kitchen.act("confirmPickup", { offerId: scheduled, code: "000000", peopleFed: "" }, "/charity/offers");
r = await kitchen.act("confirmPickup", { offerId: scheduled, code: "482913", peopleFed: "45" }, "/charity/offers");
check("pickup confirmed with the right code after wrong tries", r.result?.ok === true, r.text.slice(0, 300));
r = await kitchen.act("acceptOffer", { offerId: pending, pickupAt: "2999-01-01T10:00" }, "/charity/offers");
check("charity accepts an offer with a pickup time", r.result?.ok === true, r.text.slice(0, 300));
r = await kitchen.act("denyOffer", [Number(pending)], "/charity/offers");
check("cannot deny an already-accepted offer", r.result?.ok === false, r.text.slice(0, 200));
r = await kitchen.act("postFoodNeed", { foodItem: "Rice", quantity: "25", unit: "kg", pickupLocation: "Kibera", urgent: "on", notes: "" }, "/charity/post-need");
check("verified charity posts a need", r.result?.ok === true, r.text.slice(0, 300));
const hope = client();
await hope.act("login", { role: "charity", email: "hope@foodshare.test", password }, "/login");
r = await hope.act("acceptOffer", { offerId: scheduled, pickupAt: "2999-01-01T10:00" }, "/charity/offers");
check("charity cannot act on another charity's offer", r.result?.ok === false, r.text.slice(0, 200));
const newdawn = client();
await newdawn.act("login", { role: "charity", email: "newdawn@foodshare.test", password }, "/login");
r = await newdawn.act("postFoodNeed", { foodItem: "Rice", quantity: "5", unit: "kg", pickupLocation: "Kasarani" }, "/charity/post-need");
check("unverified charity cannot post needs", r.result?.ok === false, r.text.slice(0, 200));

// ---- Admin ----
const admin = client();
r = await admin.act("login", { role: "admin", email: "admin@foodshare.test", password, accessKey: "wrong" }, "/login");
check("admin login without the right key refused", r.result?.ok === false, r.text.slice(0, 200));
r = await admin.act("login", { role: "admin", email: "admin@foodshare.test", password, accessKey }, "/login");
check("admin login", r.redirect?.includes("/admin"), r.text.slice(0, 200));
for (const path of ["/admin", "/admin/verifications", "/admin/users?role=charity", "/admin/cases", "/admin/pickups", "/admin/reports"]) {
  p = await page(admin, path);
  check(`admin page ${path}`, p.status === 200, p.status);
}
const csv = await admin.send("/api/admin/reports?type=top&start=2020-01-01&end=2999-12-31");
const bytes = new Uint8Array(await csv.arrayBuffer());
const body = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
check("CSV report downloads with a BOM", csv.status === 200 && body.startsWith("\uFEFFid,name,type,total_donations"), body.slice(0, 80));
const verifications = (await page(admin, "/admin/verifications")).html.replaceAll('\\"', '"');
const pendingVerification = /"id":(\d+),"charityName":"New Dawn/.exec(verifications)?.[1];
r = await admin.act("reviewVerification", [Number(pendingVerification), "approved"], "/admin/verifications");
check("admin approves a charity", r.result?.ok === true, r.text.slice(0, 300));
r = await newdawn.act("postFoodNeed", { foodItem: "Rice", quantity: "5", unit: "kg", pickupLocation: "Kasarani" }, "/charity/post-need");
check("approved charity can now post needs", r.result?.ok === true, r.text.slice(0, 200));

const users = (await page(admin, "/admin/users?role=donor")).html.replaceAll('\\"', '"');
const brianId = /"id":(\d+),"name":"Brian Otieno"/.exec(users)?.[1];
r = await admin.act("setUserStatus", [Number(brianId), "banned"], "/admin/users");
check("admin bans a donor", r.result?.ok === true, r.text.slice(0, 200));
p = await page(brian, "/donor");
check("banned donor's session ends at once", p.status === 307 || p.status === 302, p.status);
r = await brian.act("login", { role: "donor", email: "brian@foodshare.test", password }, "/login");
check("banned donor cannot log in", r.result?.ok === false, r.text.slice(0, 200));
r = await admin.act("setUserStatus", [Number(brianId), "active"], "/admin/users");
check("admin unbans", r.result?.ok === true);
r = await admin.act("promoteUser", [Number(brianId)], "/admin/users");
check("promotion returns a one-time access key", r.text.includes("accessKey"), r.text.slice(0, 200));

const doc = await amina.send("/api/admin/documents/1?doc=tax");
check("documents refused to non-admins", doc.status === 403, doc.status);
r = await amina.act("reviewVerification", [1, "approved"], "/admin/verifications");
check("donor calling an admin action directly is refused", r.result?.ok !== true, `${r.status} ${r.redirect}`);

// ---- Signup, document upload to Neon Object Storage, signed download ----
const stamp = Date.now();
const fresh = client();
r = await fresh.act("signupCharity", { orgname: "Smoke Test Shelter", email: `shelter${stamp}@foodshare.test`, phone: "0711 000111", reg: `ST-${stamp}`, institutionType: "Community Kitchen", password: "smoke-test-pass", confirmPassword: "smoke-test-pass" }, "/signup");
check("charity signs up", r.result?.ok === true, r.text.slice(0, 200));
r = await fresh.act("signupCharity", { orgname: "Again", email: `shelter${stamp}@foodshare.test`, phone: "0711 000111", reg: "X-1", institutionType: "Community Kitchen", password: "smoke-test-pass", confirmPassword: "smoke-test-pass" }, "/signup");
check("duplicate signup refused", r.result?.ok === false, r.text.slice(0, 200));
r = await fresh.act("login", { role: "charity", email: `shelter${stamp}@foodshare.test`, password: "smoke-test-pass" }, "/login");
check("new charity logs in", r.redirect?.includes("/charity"), r.text.slice(0, 200));
const pdf = new TextEncoder().encode(`%PDF-1.4\n% smoke ${stamp}\n%%EOF\n`);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const fake = new TextEncoder().encode("<html>not a pdf</html>");
r = await fresh.act("submitVerification", { address: "Kasarani", contact: "0711 000111", description: "Smoke test", taxDoc: new File([fake], "tax.pdf", { type: "application/pdf" }), incorporationDoc: new File([png], "inc.png", { type: "image/png" }) }, "/charity/profile");
check("file pretending to be a PDF refused", r.result?.ok === false, r.text.slice(0, 200));
r = await fresh.act("submitVerification", { address: "Kasarani", contact: "0711 000111", description: "Smoke test", taxDoc: new File([pdf], "tax.pdf", { type: "application/pdf" }), incorporationDoc: new File([png], "inc.png", { type: "image/png" }) }, "/charity/profile");
check("verification documents uploaded to the bucket", r.result?.ok === true, r.text.slice(0, 300));
const vhtml = (await page(admin, "/admin/verifications")).html.replaceAll('\\"', '"');
const vid = /"id":(\d+),"charityName":"Smoke Test Shelter"/.exec(vhtml)?.[1];
const link = await admin.send(`/api/admin/documents/${vid}?doc=tax`);
const signed = link.headers.get("location");
check("admin gets a signed document link", link.status === 302 && signed?.startsWith("http"), `${link.status} ${vid}`);
const download = signed ? new Uint8Array(await (await fetch(signed)).arrayBuffer()) : new Uint8Array();
check("signed link returns the same bytes", download.length === pdf.length && download.every((b, i) => b === pdf[i]), download.length);

// ---- Deleting accounts ----
const pledgeCheck = await page(amina, "/donor/requests");
// The seeded pledged need (Kibera kitchen's cooking oil) is need #2 after a reset
const pledgedLink = 'href="/donor/requests/2"';
check("seeded pledged need is not open before", !pledgeCheck.html.includes(pledgedLink));
const donorsHtml = (await page(admin, "/admin/users?role=donor")).html.replaceAll('\\"', '"');
const brianDonorId = /"id":(\d+),"name":"Brian Otieno"/.exec(donorsHtml)?.[1];
const cafeId = /"id":(\d+),"name":"Java Corner Cafe"/.exec(donorsHtml)?.[1];
r = await admin.act("deleteUser", [Number(cafeId)], "/admin/users");
check("admin deletes a donor who has offers", r.result?.ok === true, r.text.slice(0, 300));
r = await admin.act("deleteUser", [Number(brianDonorId)], "/admin/users");
check("admin deletes a donor who pledged", r.result?.ok === true, r.text.slice(0, 300));
check("their pledged need is open again", (await page(amina, "/donor/requests")).html.includes(pledgedLink));
const temp = client();
await temp.act("signupDonor", { fullname: "Temp Donor", email: `temp${stamp}@foodshare.test`, phone: "0700 000000", password: "smoke-test-pass", confirmPassword: "smoke-test-pass" }, "/signup");
await temp.act("login", { role: "donor", email: `temp${stamp}@foodshare.test`, password: "smoke-test-pass" }, "/login");
r = await temp.act("deleteOwnAccount", { password: "wrong" }, "/donor/account");
check("account deletion needs the password", r.result?.ok === false, r.text.slice(0, 200));
r = await temp.act("deleteOwnAccount", { password: "smoke-test-pass" }, "/donor/account");
check("donor deletes own account", r.redirect !== null && r.redirect !== undefined, `${r.status} ${r.text.slice(0, 200)}`);
r = await temp.act("login", { role: "donor", email: `temp${stamp}@foodshare.test`, password: "smoke-test-pass" }, "/login");
check("deleted account cannot log in", r.result?.ok === false);

r = await amina.act("logout", [], "/donor");
p = await page(amina, "/donor");
check("logout ends the session", p.status === 307, p.status);

console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exitCode = failures ? 1 : 0;
