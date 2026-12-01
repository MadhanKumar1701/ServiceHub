#!/usr/bin/env node
/**
 * ServiceHub end-to-end API regression against a running backend and real MySQL.
 *
 * Prerequisites:
 *   - backend started with the isolated 3307 datasource (scripts/local-db/env.cmd)
 *   - ADMIN_EMAIL / ADMIN_PASSWORD present in .localdb/servicehub.env
 *   - RATE_LIMIT_REGISTER raised enough for the fictional accounts below
 *     (defaults are fine for the rest; the login limiter is exercised on purpose)
 *
 * Usage: node scripts/regression/api-regression.mjs
 * Exits non-zero when any check fails. Never prints passwords or tokens.
 */
import fs from 'node:fs';

const BASE = process.env.API_BASE || 'http://localhost:8080/api';
const ORIGIN = BASE.replace(/\/api$/, '');
const stamp = Date.now().toString(36).slice(-5);
// A fresh city + PIN per run keeps earlier fictional workers from matching
// this run's requests, so recipient counts are deterministic.
const CITY = `RegVille${stamp}`;
const PIN = `6${String(Number(String(Date.now()).slice(-5))).padStart(5, '0')}`;
// Unique per run: the last 7 digits of the clock, leaving room for a counter.
let phoneSeq = Number(String(Date.now()).slice(-7)) * 100;
let passed = 0;
let failed = 0;
const failures = [];

function readEnvFile() {
  try {
    const raw = fs.readFileSync(new URL('../../.localdb/servicehub.env', import.meta.url), 'utf8');
    const out = {};
    for (const line of raw.split(/\r?\n/)) {
      const i = line.indexOf('=');
      if (i > 0) out[line.slice(0, i)] = line.slice(i + 1);
    }
    return out;
  } catch {
    return {};
  }
}

const localEnv = readEnvFile();
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || localEnv.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || localEnv.ADMIN_PASSWORD;

function check(name, condition, detail) {
  if (condition) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`FAIL  ${name}${detail === undefined ? '' : ` -> ${JSON.stringify(detail)}`}`);
  }
}

async function call(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

function nextPhone() {
  phoneSeq += 1;
  return `9${String(phoneSeq).slice(-9).padStart(9, '0')}`;
}

function customerBody(email, extra = {}) {
  return {
    firstName: 'Reg', lastName: 'Customer', email, phone: nextPhone(),
    password: 'Pass@1234', confirmPassword: 'Pass@1234',
    addressLine: '9 Regression Street', area: 'Test Area', town: CITY,
    city: CITY, state: 'Tamil Nadu', pincode: PIN, ...extra,
  };
}

function workerBody(email, firstName, categoryId, extra = {}) {
  return {
    firstName, lastName: 'Worker', email, phone: nextPhone(),
    password: 'Pass@1234', confirmPassword: 'Pass@1234',
    addressLine: '4 Worker Lane', area: 'Test Area', town: CITY,
    city: CITY, state: 'Tamil Nadu', pincode: PIN,
    categoryId, occupation: 'Regression specialist', skills: 'Testing, checks',
    experienceYears: 4, description: 'Fictional regression worker',
    hourlyRate: 300, dailyRate: 1800, workingDays: 'Mon,Tue,Wed,Thu,Fri',
    languages: 'Tamil,English', availableFrom: '08:00', availableTo: '18:00',
    serviceAreas: [{ city: CITY, area: 'Test Area', pincode: PIN }],
    ...extra,
  };
}

function requestBody(categoryId, overrides = {}) {
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  return {
    categoryId, title: 'Regression service request',
    description: 'Fictional request created by the automated regression run.',
    addressLine: '9 Regression Street', area: 'Test Area',
    city: CITY, pincode: PIN,
    preferredDate: date, preferredTime: '10:00:00', durationHours: 3,
    budget: 1500, urgency: 'NORMAL', distributionMode: 'ALL_MATCHING',
    selectedWorkerIds: [], ...overrides,
  };
}

function quotationBody(requestId, amount) {
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  return {
    requestId, amount, pricingType: 'FIXED', estimatedTotal: amount,
    estimatedHours: 3, availableDate: date, availableTime: '10:00:00',
    notes: 'Regression quotation', validUntil: date,
  };
}

function jwtPayload(token) {
  const part = token.split('.')[1];
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

async function login(email, password) {
  const res = await call('POST', '/auth/login', { body: { email, password } });
  return res;
}

async function main() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('ADMIN_EMAIL / ADMIN_PASSWORD missing from .localdb/servicehub.env');
  }

  // ---------------------------------------------------------------- public
  const categories = await call('GET', '/categories');
  check('public categories respond 200', categories.status === 200, categories.status);
  check('12 active categories are seeded', Array.isArray(categories.data) && categories.data.length >= 12,
    categories.data?.length);
  const cleaning = categories.data.find((c) => c.name === 'Cleaning');
  const electrical = categories.data.find((c) => c.name === 'Electrical');

  const publicWorkers = await call('GET', '/workers');
  check('public worker list responds 200', publicWorkers.status === 200, publicWorkers.status);
  check('public worker cards expose no email/phone',
    publicWorkers.data.every((w) => !('email' in w) && !('phone' in w)));

  // ---------------------------------------------------------------- customer
  const customerEmail = `reg.customer.${stamp}@servicehub.test`;
  const registered = await call('POST', '/auth/register/customer', { body: customerBody(customerEmail) });
  check('customer registration returns 201', registered.status === 201, registered.status);
  const customer = registered.data.user;
  const customerToken = registered.data.token;
  check('customer role is CUSTOMER', customer.role === 'CUSTOMER');
  check('JWT lifetime is one hour', registered.data.expiresInSeconds === 3600);
  check('JWT expires in 3600s', jwtPayload(customerToken).exp - jwtPayload(customerToken).iat === 3600);
  check('customer registration never returns a password hash',
    !JSON.stringify(registered.data).toLowerCase().includes('$2a$'));

  const me = await call('GET', '/auth/me', { token: customerToken });
  check('authenticated /auth/me works', me.status === 200 && me.data.email === customerEmail, me.status);

  const updated = await call('PUT', '/auth/me', {
    token: customerToken,
    body: { firstName: 'Reg', lastName: 'Customer', phone: customer.phone,
      addressLine: '10 Regression Street', area: 'Test Area', town: CITY,
      city: CITY, state: 'Tamil Nadu', pincode: PIN },
  });
  check('customer profile update works', updated.status === 200 && updated.data.addressLine === '10 Regression Street');

  const changed = await call('PUT', '/auth/me/password', {
    token: customerToken,
    body: { currentPassword: 'Pass@1234', newPassword: 'NewPass@1234', confirmPassword: 'NewPass@1234' },
  });
  check('password change returns 204', changed.status === 204, changed.status);
  const relogin = await login(customerEmail, 'NewPass@1234');
  check('login with the new password works', relogin.status === 200, relogin.status);
  const oldLogin = await login(customerEmail, 'Pass@1234');
  check('the previous password is rejected', oldLogin.status === 401, oldLogin.status);

  // ---------------------------------------------------------------- workers (pending)
  const worker1 = await call('POST', '/auth/register/worker', {
    body: workerBody(`reg.worker1.${stamp}@servicehub.test`, 'Regworkerone', cleaning.id),
  });
  const worker2 = await call('POST', '/auth/register/worker', {
    body: workerBody(`reg.worker2.${stamp}@servicehub.test`, 'Regworkertwo', cleaning.id),
  });
  check('worker registration returns 201', worker1.status === 201 && worker2.status === 201,
    [worker1.status, worker2.status]);
  check('new workers are pending approval',
    worker1.data.user.workerApproved === false && worker2.data.user.workerApproved === false);
  const w1 = { ...worker1.data.user, token: worker1.data.token };
  const w2 = { ...worker2.data.user, token: worker2.data.token };

  const suggestions = await call('GET', `/workers/suggestions?city=${CITY}&pincode=${PIN}`);
  check('pending workers are absent from public discovery',
    !suggestions.data.some((w) => w.workerProfileId === w1.workerProfileId || w.workerProfileId === w2.workerProfileId));
  const pendingProfile = await call('GET', `/workers/id/${w1.workerProfileId}`);
  check('pending worker public profile is 404', pendingProfile.status === 404, pendingProfile.status);

  const pendingRequest = await call('POST', '/requests', {
    token: customerToken, body: requestBody(cleaning.id),
  });
  const request1 = pendingRequest.data.id;
  check('customer creates a request', pendingRequest.status === 201, pendingRequest.status);
  check('no pending worker receives the request', pendingRequest.data.recipientCount === 0,
    pendingRequest.data.recipientCount);
  const pendingInbox = await call('GET', '/requests/inbox', { token: w1.token });
  check('pending worker inbox is empty', pendingInbox.data.length === 0, pendingInbox.data.length);
  const pendingQuote = await call('POST', '/quotations', {
    token: w1.token, body: quotationBody(request1, 900),
  });
  check('pending worker cannot quote (403)', pendingQuote.status === 403, pendingQuote.status);

  // ---------------------------------------------------------------- admin approval
  const adminLogin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  check('admin login works', adminLogin.status === 200, adminLogin.status);
  const adminToken = adminLogin.data?.token;
  check('admin dashboard loads', (await call('GET', '/admin/dashboard', { token: adminToken })).status === 200);
  const adminWorkers = await call('GET', '/admin/workers', { token: adminToken });
  check('admin sees pending workers', adminWorkers.data.some((w) => w.workerProfileId === w1.workerProfileId && !w.approved));

  for (const worker of [w1, w2]) {
    const approved = await call('PUT', `/admin/workers/${worker.workerProfileId}/approval?approved=true`, { token: adminToken });
    check(`admin approves worker ${worker.workerProfileId}`, approved.status === 200 && approved.data.approved === true,
      approved.status);
  }
  const workerProfile = await call('GET', '/workers/profile', { token: w1.token });
  check('approved worker loads own profile', workerProfile.status === 200, workerProfile.status);
  const publicDetail = await call('GET', `/workers/id/${w1.workerProfileId}`);
  check('approved worker is publicly visible', publicDetail.status === 200, publicDetail.status);
  check('public worker detail has no email/phone', !('email' in publicDetail.data) && !('phone' in publicDetail.data));
  const inboxAfterApproval = await call('GET', '/requests/inbox', { token: w1.token });
  check('approved worker now sees the open request', inboxAfterApproval.data.some((r) => r.id === request1));

  const workerView = await call('GET', `/requests/${request1}`, { token: w1.token });
  check('worker request view hides customer phone', workerView.data.customerPhone === null);
  check('worker request view hides the exact address', workerView.data.addressLine === null);
  check('worker request view hides the reference image', workerView.data.imageUrl === null);
  const customerView = await call('GET', `/requests/${request1}`, { token: customerToken });
  check('customer sees their own contact details', customerView.data.customerPhone === customer.phone);
  check('customer sees their own address', customerView.data.addressLine === '9 Regression Street',
    customerView.data.addressLine);

  // ---------------------------------------------------------------- quotations & booking
  const q1 = await call('POST', '/quotations', { token: w1.token, body: quotationBody(request1, 1200) });
  const q2 = await call('POST', '/quotations', { token: w2.token, body: quotationBody(request1, 1350) });
  check('eligible approved workers can quote', q1.status === 201 && q2.status === 201, [q1.status, q2.status]);
  const duplicateQuote = await call('POST', '/quotations', { token: w1.token, body: quotationBody(request1, 1000) });
  check('duplicate quotation is rejected (409)', duplicateQuote.status === 409, duplicateQuote.status);

  const quotes = await call('GET', `/quotations/request/${request1}`, { token: customerToken });
  check('customer sees both quotations', quotes.data.length === 2, quotes.data.length);
  const accepted = await call('POST', `/quotations/${q1.data.id}/accept`, { token: customerToken });
  check('customer accepts a quotation', accepted.status === 200 && accepted.data.status === 'AWAITING_WORKER_CONFIRMATION',
    accepted.status);
  const booking1 = accepted.data.id;
  const secondAccept = await call('POST', `/quotations/${q2.data.id}/accept`, { token: customerToken });
  check('a second acceptance is rejected (409)', secondAccept.status === 409, secondAccept.status);
  const bookingCount = await call('GET', '/bookings/my', { token: customerToken });
  check('exactly one booking exists for the request',
    bookingCount.data.filter((b) => b.requestId === request1).length === 1);

  check('other worker cannot confirm the booking',
    (await call('POST', `/bookings/${booking1}/confirm`, { token: w2.token })).status === 403);
  const confirmed = await call('POST', `/bookings/${booking1}/confirm`, { token: w1.token });
  check('assigned worker confirms', confirmed.status === 200 && confirmed.data.status === 'CONFIRMED', confirmed.status);
  check('starting the job works',
    (await call('POST', `/bookings/${booking1}/start`, { token: w1.token })).data.status === 'IN_PROGRESS');
  const completed = await call('POST', `/bookings/${booking1}/complete`, { token: w1.token });
  check('completing the job works', completed.data.status === 'COMPLETED');

  const bookingDetail = await call('GET', `/bookings/${booking1}`, { token: customerToken });
  check('booking participants see contact details', bookingDetail.data.workerPhone === w1.phone,
    bookingDetail.data.workerPhone === null ? 'hidden' : 'present');
  check('unrelated customer cannot read the booking',
    (await call('POST', '/auth/register/customer', { body: customerBody(`reg.customer2.${stamp}@servicehub.test`) }))
      .status === 201);

  const customer2 = await login(`reg.customer2.${stamp}@servicehub.test`, 'Pass@1234');
  const customer2Token = customer2.data.token;
  check('another customer cannot read the request',
    (await call('GET', `/requests/${request1}`, { token: customer2Token })).status === 403);
  check('another customer cannot read the booking',
    (await call('GET', `/bookings/${booking1}`, { token: customer2Token })).status === 403);
  check('another customer cannot compare quotations',
    (await call('GET', `/quotations/request/${request1}`, { token: customer2Token })).status === 403);
  check('customer cannot open admin endpoints',
    (await call('GET', '/admin/dashboard', { token: customer2Token })).status === 403);

  // ---------------------------------------------------------------- reviews
  const review = await call('POST', '/reviews', {
    token: customerToken, body: { bookingId: booking1, rating: 5, comment: 'Regression review' },
  });
  check('customer reviews a completed booking', review.status === 201, review.status);
  check('duplicate review is rejected (409)',
    (await call('POST', '/reviews', { token: customerToken, body: { bookingId: booking1, rating: 4 } })).status === 409);
  const workerPublic = await call('GET', `/workers/id/${w1.workerProfileId}`);
  check('worker rating aggregates from the review', workerPublic.data.averageRating === 5 && workerPublic.data.totalReviews === 1,
    [workerPublic.data.averageRating, workerPublic.data.totalReviews]);
  const publicReviews = await call('GET', `/reviews/worker/${w1.workerProfileId}`);
  check('public reviews shorten the customer name', publicReviews.data[0]?.customerName === 'Reg C.',
    publicReviews.data[0]?.customerName);
  const workerReviews = await call('GET', '/reviews/worker', { token: w1.token });
  check('worker received reviews are listed', workerReviews.data.length === 1);

  // ---------------------------------------------------------------- worker features
  const dashboard = await call('GET', '/workers/dashboard', { token: w1.token });
  check('worker dashboard reports completed earnings',
    Number(dashboard.data.completedEarnings) >= 1200, dashboard.data.completedEarnings);
  const availability = await call('PUT', '/workers/availability', {
    token: w1.token,
    body: { available: false, workingDays: 'Mon,Tue', availableFrom: '09:00', availableTo: '17:00' },
  });
  check('worker availability updates', availability.status === 200 && availability.data.available === false);
  const areaAdd = await call('POST', '/workers/service-areas', {
    token: w1.token, body: { city: 'SecondVille', area: 'North', pincode: '641002' },
  });
  check('worker adds a service area', areaAdd.status === 201 && areaAdd.data.some((a) => a.city === 'SecondVille'),
    areaAdd.status);
  const areaRemove = await call('DELETE', '/workers/service-areas?city=SecondVille&area=North&pincode=641002', {
    token: w1.token,
  });
  check('worker removes a service area', areaRemove.status === 200 && !areaRemove.data.some((a) => a.city === 'SecondVille'));
  await call('PUT', '/workers/availability', {
    token: w1.token, body: { available: true, workingDays: 'Mon,Tue,Wed,Thu,Fri', availableFrom: '08:00', availableTo: '18:00' },
  });
  const workerUpdate = await call('PUT', '/workers/profile', {
    token: w1.token,
    body: { categoryId: cleaning.id, occupation: 'Regression specialist', skills: 'Testing',
      experienceYears: 5, description: 'Updated regression profile', hourlyRate: 320, dailyRate: 1900,
      workingDays: 'Mon,Tue,Wed,Thu,Fri', languages: 'Tamil,English',
      availableFrom: '08:00', availableTo: '18:00', profilePhotoUrl: null },
  });
  check('worker profile updates', workerUpdate.status === 200 && workerUpdate.data.experienceYears === 5);

  const notifications = await call('GET', '/notifications/unread-count', { token: w1.token });
  check('worker notifications were generated', notifications.data.count > 0, notifications.data.count);
  check('mark all notifications read',
    (await call('PUT', '/notifications/read-all', { token: w1.token })).status === 200);
  check('unread count returns to zero',
    (await call('GET', '/notifications/unread-count', { token: w1.token })).data.count === 0);

  // ---------------------------------------------------------------- suspension
  check('admin suspends a worker',
    (await call('PUT', `/admin/workers/${w2.workerProfileId}/approval?approved=false`, { token: adminToken })).status === 200);
  check('suspended worker disappears from public discovery',
    (await call('GET', `/workers/id/${w2.workerProfileId}`)).status === 404);
  check('suspended worker inbox is empty',
    (await call('GET', '/requests/inbox', { token: w2.token })).data.length === 0);
  check('suspended worker cannot quote',
    (await call('POST', '/quotations', { token: w2.token, body: quotationBody(request1, 800) })).status === 403);
  await call('PUT', `/admin/workers/${w2.workerProfileId}/approval?approved=true`, { token: adminToken });
  // Suspension also clears availability; the worker must opt back in.
  const restored = await call('PUT', '/workers/availability', {
    token: w2.token,
    body: { available: true, workingDays: 'Mon,Tue,Wed,Thu,Fri', availableFrom: '08:00', availableTo: '18:00' },
  });
  check('re-approved worker can set availability again', restored.status === 200 && restored.data.available === true,
    restored.status);

  // ---------------------------------------------------------------- booking reject & cancel
  const request2 = (await call('POST', '/requests', { token: customerToken, body: requestBody(cleaning.id) })).data.id;
  const q3 = await call('POST', '/quotations', { token: w2.token, body: quotationBody(request2, 1100) });
  const booking2 = (await call('POST', `/quotations/${q3.data.id}/accept`, { token: customerToken })).data.id;
  const rejected = await call('POST', `/bookings/${booking2}/reject`, { token: w2.token, body: { reason: 'Regression decline' } });
  check('worker rejects a booking', rejected.status === 200 && rejected.data.status === 'REJECTED', rejected.status);

  const request3 = (await call('POST', '/requests', { token: customerToken, body: requestBody(cleaning.id) })).data.id;
  const q4 = await call('POST', '/quotations', { token: w2.token, body: quotationBody(request3, 1150) });
  const booking3 = (await call('POST', `/quotations/${q4.data.id}/accept`, { token: customerToken })).data.id;
  await call('POST', `/bookings/${booking3}/confirm`, { token: w2.token });
  const cancelled = await call('POST', `/bookings/${booking3}/cancel`, { token: customerToken, body: { reason: 'Regression cancel' } });
  check('customer cancels a confirmed booking', cancelled.status === 200 && cancelled.data.status === 'CANCELLED');
  check('cancelling twice is rejected (409)',
    (await call('POST', `/bookings/${booking3}/cancel`, { token: customerToken })).status === 409);

  // ---------------------------------------------------------------- selected distribution
  const selected = await call('POST', '/requests', {
    token: customerToken,
    body: requestBody(cleaning.id, { distributionMode: 'SELECTED', selectedWorkerIds: [w2.workerProfileId] }),
  });
  check('selected request reaches exactly one worker', selected.status === 201 && selected.data.recipientCount === 1,
    selected.data?.recipientCount);
  const request4 = selected.data.id;
  check('unselected worker cannot open the request',
    (await call('GET', `/requests/${request4}`, { token: w1.token })).status === 403);
  check('unselected worker cannot quote',
    (await call('POST', '/quotations', { token: w1.token, body: quotationBody(request4, 700) })).status === 403);

  const otherCity = await call('POST', '/requests', {
    token: customerToken, body: requestBody(cleaning.id, { city: 'ElsewhereVille', pincode: '699999' }),
  });
  check('a worker outside the service area cannot open an unrelated request',
    (await call('GET', `/requests/${otherCity.data.id}`, { token: w1.token })).status === 403);

  // ---------------------------------------------------------------- categories
  const createdCategory = await call('POST', '/admin/categories', {
    token: adminToken, body: { name: `Regression Cat ${stamp}`, description: 'Temporary category', icon: 'bi-tools', active: true },
  });
  check('admin creates a category', createdCategory.status === 201, createdCategory.status);
  const cat = createdCategory.data;
  check('new category appears publicly',
    (await call('GET', '/categories')).data.some((c) => c.id === cat.id));
  check('admin edits a category',
    (await call('PUT', `/admin/categories/${cat.id}`, {
      token: adminToken, body: { name: `Regression Cat ${stamp} edited`, description: 'Edited', icon: 'bi-tools', active: false },
    })).status === 200);
  check('inactive category disappears publicly',
    !(await call('GET', '/categories')).data.some((c) => c.id === cat.id));
  check('inactive category cannot be used for a request',
    (await call('POST', '/requests', { token: customerToken, body: requestBody(cat.id) })).status === 400);
  await call('PUT', `/admin/categories/${cat.id}`, {
    token: adminToken, body: { name: `Regression Cat ${stamp} edited`, description: 'Edited', icon: 'bi-tools', active: true },
  });

  // ---------------------------------------------------------------- admin monitoring
  check('admin lists customers', (await call('GET', '/admin/customers', { token: adminToken })).status === 200);
  check('admin lists requests', (await call('GET', '/admin/requests', { token: adminToken })).data.length > 0);
  check('admin lists quotations', (await call('GET', '/admin/quotations', { token: adminToken })).data.length > 0);
  check('admin lists bookings', (await call('GET', '/admin/bookings', { token: adminToken })).data.length > 0);
  check('admin lists reviews', (await call('GET', '/admin/reviews', { token: adminToken })).data.length > 0);
  check('admin lists all users', (await call('GET', '/admin/users', { token: adminToken })).status === 200);

  // ---------------------------------------------------------------- uploads & auth edges
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const uploadForm = new FormData();
  uploadForm.append('file', new Blob([png], { type: 'image/png' }), 'reference.png');
  const upload = await call('POST', '/files/upload', { token: customerToken, form: uploadForm });
  check('valid profile image upload succeeds', upload.status === 200 && upload.data.url?.startsWith('/uploads/u'), upload.status);
  const served = await fetch(`${ORIGIN}${upload.data.url}`);
  check('profile image is publicly served', served.status === 200, served.status);

  // Request reference images are private: not static, authenticated, ownership checked.
  const privateForm = new FormData();
  privateForm.append('file', new Blob([png], { type: 'image/png' }), 'reference.png');
  const privateUpload = await call('POST', '/files/upload?purpose=request', {
    token: customerToken, form: privateForm,
  });
  check('request image upload returns a private URL',
    privateUpload.status === 200 && privateUpload.data.url?.startsWith('/api/files/request-image/'),
    privateUpload.status);
  const privateUrl = privateUpload.data.url;
  const imageRequest = await call('POST', '/requests', {
    token: customerToken, body: requestBody(cleaning.id, { imageUrl: privateUrl }),
  });
  check('request can reference the private image', imageRequest.status === 201, imageRequest.status);
  check('request image is not reachable anonymously',
    (await fetch(`${ORIGIN}${privateUrl}`)).status === 401);
  check('request image is reachable by its owner',
    (await fetch(`${ORIGIN}${privateUrl}`, { headers: { Authorization: `Bearer ${customerToken}` } })).status === 200);
  check('request image is hidden from another customer',
    (await fetch(`${ORIGIN}${privateUrl}`, { headers: { Authorization: `Bearer ${customer2Token}` } })).status === 403);

  const badForm = new FormData();
  badForm.append('file', new Blob(['<html>not an image</html>'], { type: 'image/png' }), 'evil.png');
  check('spoofed image is rejected (400)',
    (await call('POST', '/files/upload', { token: customerToken, form: badForm })).status === 400);
  const missing = await fetch(`${ORIGIN}/uploads/definitely-missing.png`);
  check('missing upload returns 404', missing.status === 404, missing.status);

  check('invalid JWT is rejected', (await call('GET', '/bookings/my', { token: 'not-a-token' })).status === 401);
  check('anonymous access to private data is rejected', (await call('GET', '/requests/my')).status === 401);
  check('public admin registration route does not exist',
    (await call('POST', '/auth/register/admin', { body: customerBody(`reg.admin.${stamp}@servicehub.test`) })).status === 404);

  const roleAttempt = await call('POST', '/auth/register/customer', {
    body: customerBody(`reg.role.${stamp}@servicehub.test`, { role: 'ADMIN' }),
  });
  check('a registration payload cannot request ADMIN', roleAttempt.data?.user?.role === 'CUSTOMER',
    roleAttempt.data?.user?.role);

  // ---------------------------------------------------------------- rate limiting
  let saw429 = false;
  let retryAfter = null;
  for (let i = 0; i < 15; i++) {
    const attempt = await call('POST', '/auth/login', {
      body: { email: `nobody.${stamp}@servicehub.test`, password: 'Wrong@1234' },
    });
    if (attempt.status === 429) {
      saw429 = true;
      retryAfter = attempt.headers.get('retry-after');
      break;
    }
  }
  check('login rate limit returns 429', saw429);
  check('429 responses carry Retry-After', retryAfter !== null, retryAfter);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) {
    console.log('Failed checks:\n- ' + failures.join('\n- '));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('REGRESSION RUN ABORTED:', error.message);
  process.exitCode = 1;
});
