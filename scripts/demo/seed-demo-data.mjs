#!/usr/bin/env node
/**
 * Creates the fictional demo dataset used for the README screenshots.
 * Requires a running backend (default http://localhost:8080/api) and the
 * isolated MySQL or TiDB database. Every account is fictional; the shared
 * demo password is not a secret and is only used by these synthetic accounts.
 * All seeded workers are approved so the demo has a complete catalogue.
 *
 * Usage: node scripts/demo/seed-demo-data.mjs
 * Prints the demo e-mail addresses (never tokens or passwords).
 */
import fs from 'node:fs';

const API = process.env.API_BASE || 'http://localhost:8080/api';
const PASSWORD = 'Demo@12345';
const stamp = Date.now().toString(36).slice(-4);
let phoneBase = Number(String(Date.now()).slice(-6)) * 10;

function nextPhone() {
  phoneBase += 1;
  return `9${String(phoneBase).slice(-9).padStart(9, '0')}`;
}

function readEnv() {
  let raw = '';
  try {
    raw = fs.readFileSync(new URL('../../.localdb/servicehub.env', import.meta.url), 'utf8');
  } catch {
    // No local environment file: this is a run against a remote deployment.
    return {};
  }
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i > 0) out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}

async function api(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

function check(res, expected, label) {
  if (res.status !== expected) {
    throw new Error(`${label} failed: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  }
  return res.data;
}

const base = (city, pincode, address) => ({
  addressLine: address, area: city, town: city, city,
  state: 'Tamil Nadu', pincode,
});

const customer = {
  firstName: 'Aarav', lastName: 'Kumar',
  email: `aarav.demo.${stamp}@servicehub.test`, phone: nextPhone(),
  password: PASSWORD, confirmPassword: PASSWORD,
  ...base('Velachery', '600042', '12, Green Park Avenue'),
};

const workerSpecs = [
  { firstName: 'Suresh', lastName: 'Babu', category: 'Plumbing', occupation: 'Plumber',
    skills: 'Leak repair, Bathroom fittings, Pipe replacement', experienceYears: 8,
    hourlyRate: 450, dailyRate: 2600, languages: 'Tamil,English', city: 'Velachery', pincode: '600042' },
  { firstName: 'Ramesh', lastName: 'Kannan', category: 'Plumbing', occupation: 'Plumbing contractor',
    skills: 'Tap repair, Water tank plumbing', experienceYears: 6,
    hourlyRate: 400, dailyRate: 2400, languages: 'Tamil', city: 'Velachery', pincode: '600042' },
  { firstName: 'Priya', lastName: 'Sharma', category: 'Cleaning', occupation: 'Deep cleaning specialist',
    skills: 'Kitchen deep cleaning, Sofa shampooing', experienceYears: 5,
    hourlyRate: 300, dailyRate: 1800, languages: 'Tamil,English', city: 'Velachery', pincode: '600042' },
  { firstName: 'Lakshmi', lastName: 'Ravi', category: 'Cleaning', occupation: 'Home cleaning professional',
    skills: 'Bathroom cleaning, Floor polishing', experienceYears: 4,
    hourlyRate: 280, dailyRate: 1600, languages: 'Tamil', city: 'Velachery', pincode: '600042' },
  { firstName: 'Arun', lastName: 'Prakash', category: 'Electrical', occupation: 'Licensed electrician',
    skills: 'House wiring, Fan installation, Switchboard repair', experienceYears: 10,
    hourlyRate: 500, dailyRate: 3000, languages: 'Tamil,English', city: 'Velachery', pincode: '600042' },
  { firstName: 'Karthik', lastName: 'Raja', category: 'AC Repair', occupation: 'AC service technician',
    skills: 'Split AC servicing, Gas refill', experienceYears: 6,
    hourlyRate: 550, dailyRate: 3200, languages: 'Tamil,English', city: 'Velachery', pincode: '600042' },
  { firstName: 'Vignesh', lastName: 'Kumar', category: 'Carpentry', occupation: 'Carpenter',
    skills: 'Door repair, Modular wardrobe', experienceYears: 7,
    hourlyRate: 400, dailyRate: 2200, languages: 'Tamil', city: 'Velachery', pincode: '600042' },
];

async function main() {
  const env = { ...readEnv(), ...process.env };
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set to seed demo data.');
  }
  const categories = check(await api('GET', '/categories'), 200, 'categories');
  const byName = Object.fromEntries(categories.map((c) => [c.name, c]));

  const adminLogin = check(await api('POST', '/auth/login', {
    body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
  }), 200, 'admin login');
  const adminToken = adminLogin.token;

  const customerReg = check(await api('POST', '/auth/register/customer', { body: customer }), 201, 'customer');
  const customerToken = customerReg.token;
  const customerId = customerReg.user.id;

  const workers = {};
  for (const spec of workerSpecs) {
    const reg = check(await api('POST', '/auth/register/worker', {
      body: {
        firstName: spec.firstName, lastName: spec.lastName,
        email: `${spec.firstName.toLowerCase()}.demo.${stamp}@servicehub.test`,
        phone: nextPhone(), password: PASSWORD, confirmPassword: PASSWORD,
        ...base(spec.city, spec.pincode, `${spec.firstName} Service Lane`),
        categoryId: byName[spec.category].id,
        occupation: spec.occupation, skills: spec.skills,
        experienceYears: spec.experienceYears,
        description: `Fictional demo profile: ${spec.experienceYears} years of ${spec.occupation.toLowerCase()} work in Chennai.`,
        hourlyRate: spec.hourlyRate, dailyRate: spec.dailyRate,
        workingDays: 'Mon,Tue,Wed,Thu,Fri,Sat',
        languages: spec.languages, availableFrom: '08:00', availableTo: '19:00',
        serviceAreas: [{ city: spec.city, area: spec.city, pincode: spec.pincode }],
      },
    }), 201, `worker ${spec.firstName}`);
    if (!spec.pending) {
      check(await api('PUT', `/admin/workers/${reg.user.workerProfileId}/approval?approved=true`, { token: adminToken }),
        200, `approve ${spec.firstName}`);
    }
    workers[spec.firstName] = { ...reg.user, token: reg.token };
  }

  const date = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

  const createRequest = async (fields) => check(await api('POST', '/requests', {
    token: customerToken,
    body: {
      description: 'Fictional demo request used in the project screenshots.',
      addressLine: '12, Green Park Avenue', area: 'Velachery',
      city: 'Velachery', pincode: '600042',
      preferredDate: date(3), preferredTime: '10:00:00', durationHours: 2,
      budget: 2000, urgency: 'NORMAL', distributionMode: 'ALL_MATCHING',
      selectedWorkerIds: [], ...fields,
    },
  }), 201, `request ${fields.title}`);

  const quote = async (worker, requestId, amount, notes) => check(await api('POST', '/quotations', {
    token: worker.token,
    body: {
      requestId, amount, pricingType: 'FIXED', estimatedTotal: amount, estimatedHours: 2,
      availableDate: date(3), availableTime: '10:00:00', notes,
      validUntil: date(7),
    },
  }), 201, `quotation ${worker.firstName}`);

  // 1. Open plumbing request with two comparable quotations (and a private photo).
  const plumbing = await createRequest({
    categoryId: byName['Plumbing'].id,
    title: 'Bathroom tap leak and mixer replacement',
    description: 'The washbasin mixer is leaking at the base and the hot water side is loose. Please bring a replacement mixer.',
    budget: 1800, urgency: 'URGENT',
  });
  try {
    const imagePath = new URL('../../backend/target/demo-reference.png', import.meta.url);
    if (fs.existsSync(imagePath)) {
      const form = new FormData();
      form.append('file', new Blob([fs.readFileSync(imagePath)], { type: 'image/png' }), 'tap-leak.png');
      const uploaded = await fetch(`${API}/files/upload?purpose=request`, {
        method: 'POST', headers: { Authorization: `Bearer ${customerToken}` }, body: form,
      }).then((r) => r.json());
      // The demo request was created before the image; update is not exposed,
      // so a second request carries the photo instead.
      await createRequest({
        categoryId: byName['Plumbing'].id,
        title: 'Kitchen sink pipe leak',
        description: 'Water is dripping under the kitchen sink cabinet. Please inspect and replace the pipe joint.',
        budget: 1500, urgency: 'NORMAL', imageUrl: uploaded.url,
      });
    }
  } catch (error) {
    console.warn('Reference image step skipped:', error.message);
  }
  await quote(workers.Suresh, plumbing.id, 1250, 'Includes a branded mixer and 1 year warranty on the fitting.');
  await quote(workers.Ramesh, plumbing.id, 1100, 'Labour and standard mixer. Visit today evening if confirmed.');

  // 2. Open cleaning request with two quotations.
  const cleaning = await createRequest({
    categoryId: byName['Cleaning'].id,
    title: 'Deep cleaning for a 3BHK apartment',
    description: 'Full deep cleaning of kitchen, three bedrooms, two bathrooms and balcony. Please bring supplies.',
    budget: 3500, durationHours: 5,
  });
  await quote(workers.Priya, cleaning.id, 3200, 'Team of two, includes kitchen degreasing and bathroom scrubbing.');
  await quote(workers.Lakshmi, cleaning.id, 2900, 'Solo cleaning, supplies included. Needs a water connection.');

  // 3. Completed electrical booking with a review.
  const electrical = await createRequest({
    categoryId: byName['Electrical'].id,
    title: 'Living room wiring and ceiling fan installation',
    description: 'Two new points for a TV unit and installation of one ceiling fan in the living room.',
    budget: 2500,
  });
  const electricalQuote = await quote(workers.Arun, electrical.id, 2200,
    'Includes wiring, switches and fan mounting. Fan supplied by the customer.');
  const electricalBooking = check(await api('POST', `/quotations/${electricalQuote.id}/accept`, { token: customerToken }),
    200, 'accept electrical');
  check(await api('POST', `/bookings/${electricalBooking.id}/confirm`, { token: workers.Arun.token }), 200, 'confirm electrical');
  check(await api('POST', `/bookings/${electricalBooking.id}/start`, { token: workers.Arun.token }), 200, 'start electrical');
  check(await api('POST', `/bookings/${electricalBooking.id}/complete`, { token: workers.Arun.token }), 200, 'complete electrical');
  check(await api('POST', '/reviews', {
    token: customerToken,
    body: { bookingId: electricalBooking.id, rating: 5,
      comment: 'Arun finished the wiring neatly and installed the fan the same evening. Very professional.' },
  }), 201, 'review electrical');

  // 4. AC job in progress (worker dashboard / bookings).
  const ac = await createRequest({
    categoryId: byName['AC Repair'].id,
    title: 'Split AC servicing for two units',
    description: 'Both split units need deep cleaning and a gas pressure check before summer.',
    budget: 3000, durationHours: 4,
  });
  const acQuote = await quote(workers.Karthik, ac.id, 2800, 'Two-unit deep service with gas pressure check.');
  const acBooking = check(await api('POST', `/quotations/${acQuote.id}/accept`, { token: customerToken }),
    200, 'accept ac');
  check(await api('POST', `/bookings/${acBooking.id}/confirm`, { token: workers.Karthik.token }), 200, 'confirm ac');
  check(await api('POST', `/bookings/${acBooking.id}/start`, { token: workers.Karthik.token }), 200, 'start ac');

  // 5. Open electrical request for the worker inbox / quotation form.
  await createRequest({
    categoryId: byName['Electrical'].id,
    title: 'Ceiling fan not working in bedroom',
    description: 'The bedroom fan hums but does not spin. Regulator may also need replacement.',
    budget: 900, urgency: 'NORMAL',
  });

  console.log(JSON.stringify({
    customer: customer.email,
    workers: {
      plumber: workers.Suresh.email,
      electrician: workers.Arun.email,
      cleaner: workers.Priya.email,
      ac: workers.Karthik.email,
    },
    pendingWorker: workers.Vignesh.email,
    admin: env.ADMIN_EMAIL,
    customerId,
    note: 'All accounts are fictional. Shared demo password is in the seed script.',
  }, null, 2));
}

main().catch((error) => {
  console.error('SEED FAILED:', error.message);
  process.exitCode = 1;
});
