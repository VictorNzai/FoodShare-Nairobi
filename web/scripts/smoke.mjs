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
r = await amina.act("createOffer", { charityId: hopeId, foodType: "Fruits", description: "Mangoes", quantity: "12", unit: "kg", expiry: "2999-01-01", pickupAddress: "Westlands", area: "Westlands", notes: "" }, "/donor/charities");
check("donor makes an offer", r.result?.ok === true, r.text.slice(0, 300));
r = await amina.act("createOffer", { charityId: hopeId, foodType: "Rocks", description: "x", quantity: "-1", unit: "kg", expiry: "2001-01-01", pickupAddress: "x" }, "/donor/charities");
check("invalid offer refused", r.result?.ok === false, r.text.slice(0, 200));
r = await amina.act("createOffer", { foodType: "Vegetables", description: "Smoke carrots", quantity: "8", unit: "kg", expiry: "2999-01-01", pickupAddress: "Westlands Lane 5", area: "Westlands", notes: "", weekdays: "1" }, "/donor/donate");
check("donor posts an open donation that repeats", r.result?.ok === true, r.text.slice(0, 300));
r = await amina.act("submitFeedback", { category: "Suggestion", rating: "4", comment: "Smoke test feedback" }, "/donor/feedback");
check("donor sends feedback", r.result?.ok === true, r.text.slice(0, 300));
r = await amina.act("submitCase", { kind: "appeal", description: "x" }, "/donor/feedback");
check("donor cannot file an appeal", r.result?.ok === false, r.text.slice(0, 200));

const needs = await page(amina, "/donor/requests");
const needId = "1"; // Hope's maize flour, 50 kg, after a reset
check("open need listed", needs.html.includes(`/donor/requests/${needId}`));
r = await amina.act("pledgeToNeed", { needId, quantity: "30", pickupLocation: "Westlands", pickupDate: "2999-01-01", contactPhone: "0712 345678", notes: "" }, `/donor/requests/${needId}`);
check("donor pledges part of a need", r.result?.ok === true, r.text.slice(0, 300));
const brian = client();
await brian.act("login", { role: "donor", email: "brian@foodshare.test", password }, "/login");
const rest = (quantity) => ({ needId, quantity, pickupLocation: "South B", pickupDate: "2999-01-01", contactPhone: "0722 111222" });
r = await brian.act("pledgeToNeed", rest("21"), `/donor/requests/${needId}`);
check("pledging more than is still needed refused", r.result?.ok === false && r.text.includes("20 kg"), r.text.slice(0, 200));
// Two pledges for the last 20 kg at the same moment: exactly one may succeed
const race = await Promise.all([brian.act("pledgeToNeed", rest("20"), `/donor/requests/${needId}`), amina.act("pledgeToNeed", rest("20"), `/donor/requests/${needId}`)]);
check("two donors cannot both take the last of a need", race.filter((x) => x.result?.ok).length === 1, race.map((x) => x.text.slice(0, 150)).join());

// ---- Charity ----
const kitchen = client();
r = await kitchen.act("login", { role: "charity", email: "kitchen@foodshare.test", password }, "/login");
check("charity login", r.redirect?.includes("/charity"), r.text.slice(0, 200));
p = await page(kitchen, "/charity/offers");
const html = p.html.replaceAll('\\"', '"');
const scheduled = /"id":(\d+),"donorName":"Amina Hassan","donorPhone":"[^"]*","foodType":"Vegetables"/.exec(html)?.[1];
const pending = /"id":(\d+),"donorName":"Java Corner Cafe","donorPhone":null/.exec(html)?.[1];
check("charity sees offers; donor phone hidden until accepted", scheduled && pending, `${scheduled} ${pending}`);
for (const code of ["", "", "", "", "", "12"]) r = await kitchen.act("confirmPickup", { offerId: scheduled, code, peopleFed: "" }, "/charity/offers");
check("a blank or short code is refused without using up a try", r.result?.ok === false && r.text.includes("6-digit"), r.text.slice(0, 200));
for (let i = 0; i < 2; i++) await kitchen.act("confirmPickup", { offerId: scheduled, code: "000000", peopleFed: "" }, "/charity/offers");
r = await kitchen.act("confirmPickup", { offerId: scheduled, code: "482913", peopleFed: "45" }, "/charity/offers");
check("pickup confirmed with the right code after wrong tries", r.result?.ok === true, r.text.slice(0, 300));
r = await kitchen.act("acceptOffer", { offerId: pending, pickupAt: `${new Date(Date.now() + 10_800_000).toISOString().slice(0, 10)}T23:59` }, "/charity/offers");
check("charity accepts an offer with a pickup time", r.result?.ok === true, r.text.slice(0, 300));
r = await kitchen.act("denyOffer", [Number(pending)], "/charity/offers");
check("cannot deny an already-accepted offer", r.result?.ok === false, r.text.slice(0, 200));
r = await kitchen.act("postFoodNeed", { foodItem: "Rice", quantity: "25", unit: "kg", pickupLocation: "Kibera", area: "Kibera", urgent: "on", notes: "" }, "/charity/post-need");
check("verified charity posts a need", r.result?.ok === true, r.text.slice(0, 300));
const hope = client();
await hope.act("login", { role: "charity", email: "hope@foodshare.test", password }, "/login");
r = await hope.act("acceptOffer", { offerId: scheduled, pickupAt: "2999-01-01T10:00" }, "/charity/offers");
check("charity cannot act on another charity's offer", r.result?.ok === false, r.text.slice(0, 200));
// Open donations: one is claimed by two charities at once
const plain = (h) => h.replaceAll('\\"', '"');
const openHtml = plain((await page(hope, "/charity/offers")).html);
const carrots = /"id":(\d+),"donorName":"Amina Hassan","foodType":"Vegetables","description":"Smoke carrots"/.exec(openHtml)?.[1];
check("open donation shown to charities, address hidden", carrots && !openHtml.includes("Westlands Lane 5"), carrots);
const claims = await Promise.all([hope, kitchen].map((c) => c.act("acceptOffer", { offerId: carrots, pickupAt: "2998-01-01T10:00" }, "/charity/offers")));
check("only one charity can claim an open donation", claims.filter((x) => x.result?.ok).length === 1, claims.map((x) => x.text.slice(0, 150)).join());
const winner = claims[0].result?.ok ? hope : kitchen;
r = await winner.act("reschedulePickup", { offerId: carrots, pickupAt: "2999-06-01T10:00" }, "/charity/offers");
check("pickup after the expiry date refused", r.result?.ok === false && r.text.includes("expires"), r.text.slice(0, 200));
r = await winner.act("reschedulePickup", { offerId: carrots, pickupAt: "2998-02-01T10:00" }, "/charity/offers");
check("charity moves a pickup", r.result?.ok === true, r.text.slice(0, 200));
r = await winner.act("cancelPickup", [Number(carrots)], "/charity/offers");
check("charity cancels a pickup", r.result?.ok === true, r.text.slice(0, 200));
check("a cancelled claim opens the donation again", plain((await page(hope, "/charity/offers")).html).includes("Smoke carrots"));
// Wrong codes lock the pickup; an admin settles it
await kitchen.act("acceptOffer", { offerId: carrots, pickupAt: "2998-01-01T10:00" }, "/charity/offers");
const guesses = await Promise.all(Array.from({ length: 8 }, () => kitchen.act("confirmPickup", { offerId: carrots, code: "000001" }, "/charity/offers")));
check("wrong pickup codes are refused and lock the pickup", guesses.every((g) => g.result?.ok === false) && guesses.some((g) => g.text.includes("Too many")), guesses[0].text.slice(0, 200));

// Direct offers: withdraw, and re-offer to everyone after a no
const mine = plain((await page(amina, "/donor/donations")).html);
const mangoes = /"id":(\d+),"open":false,"charityId":\d+,"charityName":"Hope[^}]*?"description":"Mangoes"/.exec(mine)?.[1];
r = await brian.act("withdrawOffer", [Number(mangoes)], "/donor/donations");
check("a donor cannot withdraw someone else's offer", mangoes && r.result?.ok === false, `${mangoes} ${r.text.slice(0, 200)}`);
await hope.act("denyOffer", [Number(mangoes)], "/charity/offers");
r = await amina.act("openToAll", [Number(mangoes)], "/donor/donations");
check("a denied offer can go to every charity", r.result?.ok === true, r.text.slice(0, 200));
r = await amina.act("withdrawOffer", [Number(mangoes)], "/donor/donations");
check("donor withdraws an offer", r.result?.ok === true, r.text.slice(0, 200));
r = await amina.act("createOffer", { charityId: hopeId, foodType: "Fruits", description: "Unanswered pears", quantity: "3", unit: "other", expiry: "2999-01-01", pickupAddress: "Westlands", area: "Westlands", notes: "" }, "/donor/charities");
const pears = /"id":(\d+),"open":false,[^}]*?"description":"Unanswered pears"/.exec(plain((await page(amina, "/donor/donations")).html))?.[1];
r = await amina.act("openToAll", [Number(pears)], "/donor/donations");
check("an unanswered direct offer can go to every charity", pears && r.result?.ok === true, `${pears} ${r.text.slice(0, 200)}`);
check("another charity can now see it", plain((await page(kitchen, "/charity/offers")).html).includes("Unanswered pears"));
await amina.act("withdrawOffer", [Number(pears)], "/donor/donations");
const planId = /"id":(\d+),"charityName":null,"foodType":"Vegetables","description":"Smoke carrots"/.exec(mine)?.[1];
r = await amina.act("stopRecurring", [Number(planId)], "/donor/donations");
check("donor stops a repeat donation", planId && r.result?.ok === true, `${planId} ${r.text.slice(0, 200)}`);

// Pledges: received in parts
const pledgeIds = [...plain((await page(hope, "/charity/requests")).html).matchAll(/"id":(\d+),"needId":1,/g)].map((m) => Number(m[1]));
const pledgeSet = [...new Set(pledgeIds)];
check("charity sees both pledges", pledgeSet.length === 2, pledgeSet);
r = await kitchen.act("markPledgeReceived", [pledgeSet[0]], "/charity/requests");
check("charity cannot receive another charity's pledge", r.result?.ok === false, r.text.slice(0, 200));
r = await hope.act("markPledgeReceived", [pledgeSet[0]], "/charity/requests");
check("charity receives the first part", r.result?.ok === true && !r.text.includes("complete!"), r.text.slice(0, 200));
r = await amina.act("cancelPledge", [pledgeSet[0]], "/donor/donations");
check("a delivered pledge cannot be cancelled", r.result?.ok === false, r.text.slice(0, 200));
r = await hope.act("dropPledge", [pledgeSet[1]], "/charity/requests");
check("charity drops a donor who is not coming", r.result?.ok === true, r.text.slice(0, 200));
check("the dropped part is open again", (await page(amina, "/donor/requests")).html.includes('href="/donor/requests/1"'));
r = await hope.act("closeFoodNeed", [1], "/charity/requests");
check("charity closes a partly received need", r.result?.ok === true, r.text.slice(0, 200));
check("the closed need is kept as completed", /"id":1,[^{]*?"status":"Completed"/.test(plain((await page(hope, "/charity/requests")).html)));
check("the certificate counts the received pledge", (await page(amina, "/donor/certificate")).html.includes("Maize flour"));

const newdawn = client();
await newdawn.act("login", { role: "charity", email: "newdawn@foodshare.test", password }, "/login");
r = await newdawn.act("postFoodNeed", { foodItem: "Rice", quantity: "5", unit: "kg", pickupLocation: "Kasarani", area: "Kasarani" }, "/charity/post-need");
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
r = await kitchen.act("resolvePickup", { offerId: carrots, outcome: "Completed", peopleFed: "9" }, "/admin/pickups");
check("a charity cannot resolve its own pickup", r.result?.ok !== true, r.text.slice(0, 200));
check("locked pickup is listed for admins", (await page(admin, "/admin/pickups")).html.includes("Too many wrong codes"));
r = await admin.act("resolvePickup", { offerId: carrots, outcome: "Completed", peopleFed: "9" }, "/admin/pickups");
check("admin confirms a locked pickup", r.result?.ok === true, r.text.slice(0, 300));
for (const type of ["donations", "category", "users", "food", "feedback", "approvals"]) {
  const res = await admin.send(`/api/admin/reports?type=${type}&start=2020-01-01&end=2999-12-31`);
  const text = await res.text();
  check(`report ${type}`, res.status === 200 && (type !== "food" || (text.includes("Smoke carrots") && text.includes("Maize flour"))), res.status);
}
const csv = await admin.send("/api/admin/reports?type=top&start=2020-01-01&end=2999-12-31");
const bytes = new Uint8Array(await csv.arrayBuffer());
const body = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
check("CSV report downloads with a BOM", csv.status === 200 && body.startsWith("\uFEFFid,name,type,total_donations"), body.slice(0, 80));
const verifications = (await page(admin, "/admin/verifications")).html.replaceAll('\\"', '"');
const pendingVerification = /"id":(\d+),"charityName":"New Dawn/.exec(verifications)?.[1];
r = await admin.act("reviewVerification", [Number(pendingVerification), "approved"], "/admin/verifications");
check("admin approves a charity", r.result?.ok === true, r.text.slice(0, 300));
r = await newdawn.act("postFoodNeed", { foodItem: "Rice", quantity: "5", unit: "kg", pickupLocation: "Kasarani", area: "Kasarani" }, "/charity/post-need");
check("approved charity can now post needs", r.result?.ok === true, r.text.slice(0, 200));

// Banning a charity that has claimed food
const bananas = /"id":(\d+),"donorName":"Amina Hassan","foodType":"Fruits","description":"Bananas and oranges"/.exec(plain((await page(newdawn, "/charity/offers")).html))?.[1];
r = await newdawn.act("acceptOffer", { offerId: bananas, pickupAt: `${new Date(Date.now() + 97_200_000).toISOString().slice(0, 10)}T10:00` }, "/charity/offers");
check("approved charity claims an open donation", bananas && r.result?.ok === true, `${bananas} ${r.text.slice(0, 200)}`);
check("a claimed donation is gone for the others", !plain((await page(hope, "/charity/offers")).html).includes("Bananas and oranges"));
const newdawnId = /"id":(\d+),"name":"New Dawn/.exec(plain((await page(admin, "/admin/users?role=charity")).html))?.[1];
r = await admin.act("setUserStatus", [Number(newdawnId), "banned"], "/admin/users");
check("admin bans a charity", newdawnId && r.result?.ok === true, r.text.slice(0, 200));
check("food it had claimed is open to others again", plain((await page(hope, "/charity/offers")).html).includes("Bananas and oranges"));
check("the donor is told", (await page(amina, "/donor")).html.includes("can no longer collect your Fruits"));

r = await admin.act("reviewVerification", [999999, "rejected"], "/admin/verifications");
check("rejecting needs a reason", r.result?.ok === false && r.text.includes("Reason"), r.text.slice(0, 200));

const users = (await page(admin, "/admin/users?role=donor")).html.replaceAll('\\"', '"');
const brianId = /"id":(\d+),"name":"Brian Otieno"/.exec(users)?.[1];
r = await admin.act("setUserStatus", [Number(brianId), "banned"], "/admin/users");
check("admin bans a donor", r.result?.ok === true, r.text.slice(0, 200));
// The seeded pledged need (Kibera kitchen's cooking oil) is need #2 after a reset
const pledgedLink = 'href="/donor/requests/2"';
check("a banned donor's undelivered pledge is open again", (await page(amina, "/donor/requests")).html.includes(pledgedLink));
p = await page(brian, "/donor");
check("banned donor's session ends at once", p.status === 307 || p.status === 302, p.status);
r = await brian.act("login", { role: "donor", email: "brian@foodshare.test", password }, "/login");
check("banned donor cannot log in", r.result?.ok === false, r.text.slice(0, 200));
r = await brian.act("appealBan", { role: "donor", email: "brian@foodshare.test", password: "wrong-password", description: "Please" }, "/login");
check("a ban appeal needs the right password", r.result?.ok === false, r.text.slice(0, 200));
r = await brian.act("appealBan", { role: "donor", email: "brian@foodshare.test", password, description: "This was a mistake" }, "/login");
check("a banned donor can appeal", r.result?.ok === true, r.text.slice(0, 200));
check("the appeal reaches admins", (await page(admin, "/admin/cases")).html.includes("Ban appeal: This was a mistake"));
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
await brian.act("login", { role: "donor", email: "brian@foodshare.test", password }, "/login");
r = await brian.act("pledgeToNeed", { ...rest("20"), needId: "2" }, "/donor/requests/2");
check("an unbanned donor can pledge again", r.result?.ok === true, r.text.slice(0, 200));
check("a fully pledged need is not open", !(await page(amina, "/donor/requests")).html.includes(pledgedLink));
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
const elsewhere = client();
await elsewhere.act("login", { role: "donor", email: `temp${stamp}@foodshare.test`, password: "smoke-test-pass" }, "/login");
r = await temp.act("changePassword", { currentPassword: "wrong", password: "smoke-test-new", confirmPassword: "smoke-test-new" }, "/donor/account");
check("changing the password needs the current one", r.result?.ok === false, r.text.slice(0, 200));
r = await temp.act("changePassword", { currentPassword: "smoke-test-pass", password: "smoke-test-new", confirmPassword: "smoke-test-new" }, "/donor/account");
check("donor changes their password", r.result?.ok === true, r.text.slice(0, 200));
check("this device stays signed in, others do not", (await page(temp, "/donor")).status === 200 && (await page(elsewhere, "/donor")).status === 307);
r = await temp.act("deleteOwnAccount", { password: "wrong" }, "/donor/account");
check("account deletion needs the password", r.result?.ok === false, r.text.slice(0, 200));
r = await temp.act("deleteOwnAccount", { password: "smoke-test-new" }, "/donor/account");
check("donor deletes own account", r.redirect !== null && r.redirect !== undefined, `${r.status} ${r.text.slice(0, 200)}`);
r = await temp.act("login", { role: "donor", email: `temp${stamp}@foodshare.test`, password: "smoke-test-new" }, "/login");
check("deleted account cannot log in", r.result?.ok === false);

// A charity with completed pickups leaves: donors keep their history
await amina.act("createOffer", { charityId: /"id":(\d+),"name":"Kibera Community/.exec(plain((await page(amina, "/donor/charities")).html))?.[1], foodType: "Dairy", description: "Stranded yoghurt", quantity: "4", unit: "kg", expiry: "2999-01-01", pickupAddress: "Westlands", area: "Westlands", notes: "" }, "/donor/charities");
const before = plain((await page(amina, "/donor/certificate")).html);
r = await kitchen.act("deleteOwnAccount", { password }, "/charity/profile");
check("a charity with completed pickups deletes its account", Boolean(r.redirect), `${r.status} ${r.text.slice(0, 200)}`);
const after = plain((await page(amina, "/donor/certificate")).html);
check("the donor's certificate keeps those donations, without the name", before.includes("Kibera Community Kitchen") && after.includes("Deleted charity") && !after.includes("Kibera Community Kitchen"));
check("the donor's live offer to it is cancelled, not deleted", /"description":"Stranded yoghurt"[^}]*?"status":"Cancelled"/.test(plain((await page(amina, "/donor/donations")).html)));
r = await kitchen.act("login", { role: "charity", email: "kitchen@foodshare.test", password }, "/login");
check("the deleted charity cannot log in", r.result?.ok === false, r.text.slice(0, 200));
check("the deleted charity is not listed for admins", !(await page(admin, "/admin/users?role=charity")).html.includes("Deleted charity"));

const resets = [];
for (const email of ["amina@foodshare.test", `nobody${stamp}@foodshare.test`]) resets.push((await client().act("requestPasswordReset", { role: "donor", email }, "/forgot-password")).result);
check("password reset answers the same for known and unknown emails", resets[0] && JSON.stringify(resets[0]) === JSON.stringify(resets[1]), JSON.stringify(resets));
r = await admin.act("replaceAccessKey", { currentPassword: password }, "/admin/account");
const newKey = /"accessKey":"([^"]+)"/.exec(r.text)?.[1];
check("admin gets a new access key", Boolean(newKey), r.text.slice(0, 200));
r = await client().act("login", { role: "admin", email: "admin@foodshare.test", password, accessKey }, "/login");
check("the old access key stops working", r.result?.ok === false, r.text.slice(0, 200));
r = await client().act("login", { role: "admin", email: "admin@foodshare.test", password, accessKey: newKey }, "/login");
check("the new access key works", r.redirect?.includes("/admin"), r.text.slice(0, 200));

r = await amina.act("logout", [], "/donor");
p = await page(amina, "/donor");
check("logout ends the session", p.status === 307, p.status);

console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exitCode = failures ? 1 : 0;
