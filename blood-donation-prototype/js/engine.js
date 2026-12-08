/*
 * BloodTrust — simulated permissioned-ledger engine
 * -------------------------------------------------
 * This module implements the business rules described in the Phase 02 design:
 *   - off-chain donor profiles with validation and status workflow
 *   - append-only, hash-linked ledger of verification / donation events
 *   - role-based access control (RBAC)
 *   - integrity checks that compare off-chain hashes with ledger anchors
 *   - an executable version of the 12 test cases (TC-01 … TC-12)
 *
 * Everything runs in the browser with synthetic data. No real blockchain,
 * database, hospital integration or personal data is involved.
 */
(function (global) {
  'use strict';

  var BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  var CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta'];
  var STATUS = { PENDING: 'PENDING', VERIFIED: 'VERIFIED', REJECTED: 'REJECTED' };
  var ZERO_HASH = '0'.repeat(64);

  var ORGS = [
    {
      id: 'HOSP-A',
      name: 'City General Hospital',
      short: 'Hospital A',
      type: 'hospital',
      node: 'Node A',
      active: true,
      keyFingerprint: 'a41f 9c20 77de 1b03'
    },
    {
      id: 'BLOODBANK-B',
      name: 'Punjab Blood Bank',
      short: 'Blood Bank B',
      type: 'bloodbank',
      node: 'Node B',
      active: true,
      keyFingerprint: '5d19 2be8 c4a0 90f7'
    },
    {
      id: 'HOSP-C',
      name: 'Services Hospital',
      short: 'Hospital C',
      type: 'hospital',
      node: 'Node C',
      active: true,
      keyFingerprint: 'be72 4c15 6f08 d3aa'
    },
    {
      id: 'NETADMIN',
      name: 'Consortium Operator',
      short: 'Network Admin',
      type: 'admin',
      node: 'Node D',
      active: true,
      keyFingerprint: '90cc 31e7 b58a 2f41'
    }
  ];

  var NETWORK_NODES = [
    { id: 'NODE-A', orgId: 'HOSP-A', name: 'City General Hospital', role: 'Validator · ledger copy' },
    { id: 'NODE-B', orgId: 'BLOODBANK-B', name: 'Punjab Blood Bank', role: 'Validator · ledger copy' },
    { id: 'NODE-C', orgId: 'HOSP-C', name: 'Services Hospital', role: 'Validator · ledger copy' },
    { id: 'NODE-D', orgId: 'NETADMIN', name: 'Consortium Operator', role: 'Governance · ledger copy' }
  ];

  function sha256(value) {
    return global.SHA256.hash(String(value));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function todayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function orgActor(orgId) {
    var org = ORGS.filter(function (o) { return o.id === orgId; })[0];
    if (!org) return null;
    var role = org.type === 'bloodbank' ? 'bloodbank' : org.type === 'hospital' ? 'hospital' : 'admin';
    return { orgId: org.id, role: role, label: org.name };
  }

  function donorActor(donorRef) {
    return { orgId: null, role: 'donor', donorRef: donorRef, label: 'Donor self-service' };
  }

  function canonicalDonor(donor) {
    // Field order is fixed so the same logical record always hashes the same.
    return JSON.stringify({
      ref: donor.ref,
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      city: donor.city,
      area: donor.area,
      phone: donor.phone,
      email: donor.email || ''
    });
  }

  function donorRecordHash(donor) {
    return sha256(canonicalDonor(donor));
  }

  function validateRegistration(input) {
    var errors = {};
    var name = String(input.name || '').trim();
    var city = String(input.city || '').trim();
    var area = String(input.area || '').trim();
    var phone = String(input.phone || '').trim();
    var email = String(input.email || '').trim();

    if (name.length < 3) {
      errors.name = 'Enter the donor name (at least 3 characters).';
    }
    if (BLOOD_GROUPS.indexOf(input.bloodGroup) === -1) {
      errors.bloodGroup = 'Select a valid blood group from the list.';
    }
    if (city.length < 2) {
      errors.city = 'Select the city.';
    }
    if (area.length < 2) {
      errors.area = 'Enter the general area (for example, Johar Town).';
    }
    if (!/^[+0-9][0-9\s\-()]{8,16}$/.test(phone)) {
      errors.phone = 'Enter a valid contact number (9–17 digits).';
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Enter a valid email address or leave it blank.';
    }
    if (input.consent !== true) {
      errors.consent = 'Donor consent is required before registration.';
    }

    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  function blankState() {
    return {
      schema: 1,
      donors: [],
      ledger: [],
      nextDonorNumber: 1001,
      nextDonationNumber: 5001,
      tamperBackup: {}
    };
  }

  function createEngine(state) {
    var engine = {
      state: state,

      findDonor: function (ref) {
        return state.donors.filter(function (d) { return d.ref === ref; })[0] || null;
      },

      latestHashFromLedger: function (ref) {
        for (var i = state.ledger.length - 1; i >= 0; i--) {
          var ev = state.ledger[i];
          if (ev.donorRef === ref && ev.payload && ev.payload.recordHash) {
            return ev.payload.recordHash;
          }
        }
        return null;
      },

      authorize: function (actor) {
        if (!actor) {
          return { ok: false, reason: 'No authenticated identity was provided.' };
        }
        if (actor.role === 'donor' || actor.role === 'patient') {
          return { ok: false, reason: 'Donor and patient accounts do not hold the hospital / blood-bank verification role.' };
        }
        var org = ORGS.filter(function (o) { return o.id === actor.orgId; })[0];
        if (!org) {
          return { ok: false, reason: 'Caller is not a registered network organisation.' };
        }
        if (!org.active) {
          return { ok: false, reason: org.id + ' membership is not active.' };
        }
        if (org.type !== 'hospital' && org.type !== 'bloodbank') {
          return { ok: false, reason: 'Only hospital or blood-bank accounts hold the verification role.' };
        }
        if (actor.role !== org.type) {
          return { ok: false, reason: 'Caller role does not match this organisation account.' };
        }
        return { ok: true, org: org };
      },

      appendEvent: function (type, payload, actor, donorRef) {
        var index = state.ledger.length;
        var prevHash = index ? state.ledger[index - 1].blockHash : ZERO_HASH;
        var timestamp = nowIso();
        var actorId = actor.orgId || (actor.role === 'donor' ? 'DONOR-SELF' : 'APP-SERVICE');
        var txId = '0x' + sha256(
          JSON.stringify({ type: type, payload: payload, actor: actorId, timestamp: timestamp, index: index })
        ).slice(0, 20);
        var signature = sha256(actorId + '|' + txId + '|' + 'CONSORTIUM-DEMO-KEY-2026').slice(0, 40);
        var validators = NETWORK_NODES
          .filter(function (n) { return n.orgId !== actor.orgId; })
          .slice(0, 3)
          .map(function (n) { return n.id; });
        var blockHash = sha256(
          index + '|' + prevHash + '|' + timestamp + '|' + type + '|' +
          JSON.stringify(payload) + '|' + txId + '|' + signature
        );

        var event = {
          index: index,
          txId: txId,
          type: type,
          payload: payload,
          actor: actorId,
          actorLabel: actor.label || actorId,
          donorRef: donorRef || payload.donorReference || null,
          timestamp: timestamp,
          prevHash: prevHash,
          blockHash: blockHash,
          signature: signature,
          validators: validators
        };
        state.ledger.push(event);
        return event;
      },

      registerDonor: function (input, actor) {
        var validation = validateRegistration(input || {});
        if (!validation.valid) {
          return {
            ok: false,
            code: 'VALIDATION',
            errors: validation.errors,
            message: 'Registration rejected: required fields are missing or invalid.'
          };
        }

        var ref;
        do {
          ref = 'DNR-' + state.nextDonorNumber++;
        } while (engine.findDonor(ref));

        var donor = {
          ref: ref,
          name: String(input.name).trim(),
          bloodGroup: input.bloodGroup,
          city: String(input.city).trim(),
          area: String(input.area).trim(),
          phone: String(input.phone).trim(),
          email: String(input.email || '').trim(),
          consent: true,
          discoverable: input.discoverable !== false,
          status: STATUS.PENDING,
          createdAt: nowIso(),
          updatedAt: nowIso(),
          verifiedBy: null,
          verifiedAt: null,
          rejectionReason: null,
          donations: [],
          registrationTx: null,
          lastEventTx: null
        };
        donor.onChainHash = donorRecordHash(donor);

        state.donors.push(donor);

        var event = engine.appendEvent(
          'DONOR_REGISTERED',
          {
            donorReference: ref,
            verificationStatus: STATUS.PENDING,
            bloodGroup: donor.bloodGroup,
            generalArea: donor.area + ', ' + donor.city,
            recordHash: donor.onChainHash
          },
          actor || donorActor(ref),
          ref
        );

        donor.registrationTx = event.txId;
        donor.lastEventTx = event.txId;

        return {
          ok: true,
          donor: donor,
          event: event,
          message: ref + ' created with status Pending Verification.'
        };
      },

      verifyDonor: function (actor, ref) {
        var auth = engine.authorize(actor);
        if (!auth.ok) {
          return {
            ok: false,
            code: 'ACCESS_DENIED',
            message: 'Transaction rejected — access denied. ' + auth.reason
          };
        }

        var donor = engine.findDonor(ref);
        if (!donor) {
          return { ok: false, code: 'NOT_FOUND', message: 'Donor reference ' + ref + ' does not exist.' };
        }
        if (donor.status !== STATUS.PENDING) {
          return {
            ok: false,
            code: 'INVALID_STATE',
            message: 'Donor ' + ref + ' is already ' + donor.status + '. A first verification event cannot be duplicated.'
          };
        }

        var hash = donorRecordHash(donor);
        donor.status = STATUS.VERIFIED;
        donor.verifiedBy = auth.org.id;
        donor.verifiedAt = nowIso();
        donor.updatedAt = nowIso();
        donor.onChainHash = hash;

        var event = engine.appendEvent(
          'DONOR_VERIFIED',
          {
            donorReference: ref,
            verificationStatus: STATUS.VERIFIED,
            organizationID: auth.org.id,
            recordHash: hash
          },
          actor,
          ref
        );

        donor.lastEventTx = event.txId;
        return {
          ok: true,
          donor: donor,
          event: event,
          message: ref + ' verified by ' + auth.org.id + ' and anchored to the ledger.'
        };
      },

      rejectVerification: function (actor, ref, reason) {
        var auth = engine.authorize(actor);
        if (!auth.ok) {
          return { ok: false, code: 'ACCESS_DENIED', message: 'Transaction rejected — access denied. ' + auth.reason };
        }

        var donor = engine.findDonor(ref);
        if (!donor) {
          return { ok: false, code: 'NOT_FOUND', message: 'Donor reference ' + ref + ' does not exist.' };
        }
        if (donor.status !== STATUS.PENDING) {
          return { ok: false, code: 'INVALID_STATE', message: 'Donor ' + ref + ' is already ' + donor.status + '.' };
        }
        if (!reason || String(reason).trim().length < 5) {
          return { ok: false, code: 'VALIDATION', message: 'A rejection reason (stored off-chain) is required.' };
        }

        var hash = donorRecordHash(donor);
        donor.status = STATUS.REJECTED;
        donor.rejectionReason = String(reason).trim();
        donor.verifiedBy = auth.org.id;
        donor.verifiedAt = nowIso();
        donor.updatedAt = nowIso();
        donor.onChainHash = hash;

        var event = engine.appendEvent(
          'VERIFICATION_REJECTED',
          {
            donorReference: ref,
            verificationStatus: STATUS.REJECTED,
            organizationID: auth.org.id,
            recordHash: hash
            // The private reason is deliberately kept off-chain.
          },
          actor,
          ref
        );

        donor.lastEventTx = event.txId;
        return {
          ok: true,
          donor: donor,
          event: event,
          message: ref + ' marked Rejected. The reason stays off-chain.'
        };
      },

      recordDonation: function (actor, ref, input) {
        var auth = engine.authorize(actor);
        if (!auth.ok) {
          return { ok: false, code: 'ACCESS_DENIED', message: 'Transaction rejected — access denied. ' + auth.reason };
        }

        var donor = engine.findDonor(ref);
        if (!donor) {
          return { ok: false, code: 'NOT_FOUND', message: 'Donor reference ' + ref + ' does not exist.' };
        }
        if (donor.status !== STATUS.VERIFIED) {
          return {
            ok: false,
            code: 'INVALID_STATE',
            message: 'Donations can only be recorded for verified donors. ' + ref + ' is ' + donor.status + '.'
          };
        }

        input = input || {};
        var eventRef = String(input.eventRef || '').trim();
        if (!eventRef) {
          eventRef = 'DON-' + state.nextDonationNumber;
        }
        if (!/^DON-\d{4,}$/.test(eventRef)) {
          return { ok: false, code: 'VALIDATION', message: 'Donation event reference must look like DON-5001.' };
        }

        var duplicate = state.ledger.some(function (ev) {
          return ev.type === 'DONATION_RECORDED' && ev.payload.eventReference === eventRef;
        });
        if (duplicate) {
          return {
            ok: false,
            code: 'DUPLICATE',
            message: 'Duplicate rejected: donation event ' + eventRef + ' is already on the ledger.'
          };
        }

        var date = String(input.date || todayIso());
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          return { ok: false, code: 'VALIDATION', message: 'Enter a valid donation date (YYYY-MM-DD).' };
        }
        if (date > todayIso()) {
          return { ok: false, code: 'VALIDATION', message: 'A donation cannot be recorded with a future date.' };
        }

        var event = engine.appendEvent(
          'DONATION_RECORDED',
          {
            donorReference: ref,
            eventReference: eventRef,
            donationDate: date,
            organizationID: auth.org.id
          },
          actor,
          ref
        );

        donor.donations.push({
          eventRef: eventRef,
          date: date,
          org: auth.org.id,
          txId: event.txId
        });
        donor.lastEventTx = event.txId;
        donor.updatedAt = nowIso();

        if (/^DON-\d+$/.test(eventRef)) {
          var n = parseInt(eventRef.split('-')[1], 10);
          if (!isNaN(n) && n >= state.nextDonationNumber) {
            state.nextDonationNumber = n + 1;
          }
        }

        return {
          ok: true,
          donor: donor,
          event: event,
          eventRef: eventRef,
          message: eventRef + ' recorded for ' + ref + ' by ' + auth.org.id + '.'
        };
      },

      updateDonorContact: function (actor, ref, changes) {
        if (!actor || actor.role !== 'donor' || actor.donorRef !== ref) {
          return {
            ok: false,
            code: 'ACCESS_DENIED',
            message: 'Access denied: only the donor account itself may change contact or discoverability settings.'
          };
        }

        var donor = engine.findDonor(ref);
        if (!donor) {
          return { ok: false, code: 'NOT_FOUND', message: 'Donor reference ' + ref + ' does not exist.' };
        }

        changes = changes || {};
        var changedFields = [];

        if (typeof changes.phone === 'string') {
          var phone = changes.phone.trim();
          if (!/^[+0-9][0-9\s\-()]{8,16}$/.test(phone)) {
            return { ok: false, code: 'VALIDATION', message: 'Enter a valid contact number.' };
          }
          donor.phone = phone;
          changedFields.push('phone');
        }

        if (typeof changes.email === 'string') {
          var email = changes.email.trim();
          if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return { ok: false, code: 'VALIDATION', message: 'Enter a valid email address or leave it blank.' };
          }
          donor.email = email;
          changedFields.push('email');
        }

        if (typeof changes.discoverable === 'boolean') {
          donor.discoverable = changes.discoverable;
          changedFields.push('discoverable');
        }

        if (!changedFields.length) {
          return { ok: false, code: 'VALIDATION', message: 'No permitted field was supplied.' };
        }

        donor.updatedAt = nowIso();
        var hash = donorRecordHash(donor);
        donor.onChainHash = hash;

        var event = engine.appendEvent(
          'DONOR_UPDATED',
          {
            donorReference: ref,
            recordHash: hash,
            changedFields: changedFields
          },
          actor,
          ref
        );

        donor.lastEventTx = event.txId;
        return {
          ok: true,
          donor: donor,
          event: event,
          message: 'Permitted fields updated. A new ledger event was appended; verification history is unchanged.'
        };
      },

      searchDonors: function (filters) {
        filters = filters || {};
        var group = filters.bloodGroup || '';
        var city = String(filters.city || '').trim().toLowerCase();
        var area = String(filters.area || '').trim().toLowerCase();

        return state.donors.filter(function (d) {
          if (d.status !== STATUS.VERIFIED) return false;
          if (!d.discoverable) return false;
          if (group && d.bloodGroup !== group) return false;
          if (city && d.city.toLowerCase() !== city) return false;
          if (area && (d.area + ' ' + d.city).toLowerCase().indexOf(area) === -1) return false;
          return true;
        });
      },

      integrityCheck: function () {
        return state.donors.map(function (d) {
          var stored = engine.latestHashFromLedger(d.ref);
          var computed = donorRecordHash(d);
          return {
            ref: d.ref,
            stored: stored,
            computed: computed,
            ok: !!stored && stored === computed,
            name: d.name,
            bloodGroup: d.bloodGroup
          };
        });
      },

      privacyAudit: function () {
        var ledgerText = JSON.stringify(state.ledger).toLowerCase();
        var violations = [];

        state.donors.forEach(function (d) {
          var checks = [
            { field: 'full name', value: d.name },
            { field: 'phone number', value: d.phone },
            { field: 'email address', value: d.email }
          ];
          checks.forEach(function (check) {
            var needle = String(check.value || '').toLowerCase();
            if (needle.length >= 4 && ledgerText.indexOf(needle) !== -1) {
              violations.push({ ref: d.ref, field: check.field });
            }
          });
        });

        return {
          ok: violations.length === 0,
          violations: violations,
          note: 'Scans every ledger event for donor names, phone numbers and email addresses.'
        };
      },

      verifyChain: function () {
        var prev = ZERO_HASH;
        for (var i = 0; i < state.ledger.length; i++) {
          var ev = state.ledger[i];
          if (ev.index !== i) {
            return { valid: false, brokenAt: i, reason: 'Block index is out of sequence.' };
          }
          if (ev.prevHash !== prev) {
            return { valid: false, brokenAt: i, reason: 'Previous-hash link does not match.' };
          }
          var expected = sha256(
            ev.index + '|' + ev.prevHash + '|' + ev.timestamp + '|' + ev.type + '|' +
            JSON.stringify(ev.payload) + '|' + ev.txId + '|' + ev.signature
          );
          if (ev.blockHash !== expected) {
            return { valid: false, brokenAt: i, reason: 'Block hash does not match the recomputed hash.' };
          }
          prev = ev.blockHash;
        }
        return { valid: true, blocks: state.ledger.length };
      },

      eventsFor: function (ref) {
        return state.ledger.filter(function (ev) { return ev.donorRef === ref; });
      },

      stats: function () {
        var donors = state.donors;
        var verified = donors.filter(function (d) { return d.status === STATUS.VERIFIED; });
        return {
          donors: donors.length,
          verified: verified.length,
          pending: donors.filter(function (d) { return d.status === STATUS.PENDING; }).length,
          rejected: donors.filter(function (d) { return d.status === STATUS.REJECTED; }).length,
          discoverable: verified.filter(function (d) { return d.discoverable; }).length,
          donations: state.ledger.filter(function (ev) { return ev.type === 'DONATION_RECORDED'; }).length,
          events: state.ledger.length,
          chain: engine.verifyChain(),
          privacy: engine.privacyAudit()
        };
      },

      /**
       * Simulates an attacker / careless administrator editing the off-chain
       * database directly, bypassing the application and the ledger.
       */
      simulateTamper: function (ref) {
        var donor = engine.findDonor(ref);
        if (!donor) return { ok: false, message: 'Donor not found.' };

        if (!state.tamperBackup[ref]) {
          state.tamperBackup[ref] = {
            phone: donor.phone,
            bloodGroup: donor.bloodGroup
          };
        }
        donor.phone = '+92 300 0000000';
        donor.bloodGroup = donor.bloodGroup === 'O+' ? 'A+' : 'O+';
        donor.updatedAt = nowIso();
        return {
          ok: true,
          donor: donor,
          message: 'Off-chain record for ' + ref + ' was edited directly (no transaction, no hash update).'
        };
      },

      restoreTampered: function (ref) {
        var donor = engine.findDonor(ref);
        var backup = state.tamperBackup[ref];
        if (!donor || !backup) {
          return { ok: false, message: 'No simulated tamper backup exists for this record.' };
        }
        donor.phone = backup.phone;
        donor.bloodGroup = backup.bloodGroup;
        donor.updatedAt = nowIso();
        delete state.tamperBackup[ref];
        return { ok: true, donor: donor, message: 'Off-chain record restored to the anchored version.' };
      }
    };

    return engine;
  }

  function seedState() {
    var state = blankState();
    var engine = createEngine(state);
    var records = [
      {
        name: 'Ayesha Khan',
        bloodGroup: 'A+',
        city: 'Lahore',
        area: 'Johar Town',
        phone: '+92 300 1234567',
        email: 'ayesha.k@example.test',
        discoverable: true
      },
      {
        name: 'Hassan Raza',
        bloodGroup: 'O-',
        city: 'Lahore',
        area: 'Model Town',
        phone: '+92 301 2345678',
        email: 'hassan.r@example.test',
        discoverable: false
      },
      {
        name: 'Sara Malik',
        bloodGroup: 'B+',
        city: 'Lahore',
        area: 'Gulberg III',
        phone: '+92 302 3456789',
        email: 'sara.m@example.test',
        discoverable: true
      },
      {
        name: 'Ali Tariq',
        bloodGroup: 'A+',
        city: 'Lahore',
        area: 'Wapda Town',
        phone: '+92 303 4567890',
        email: 'ali.t@example.test',
        discoverable: false
      }
    ];

    var refs = records.map(function (record) {
      record.consent = true;
      return engine.registerDonor(record).donor.ref;
    });

    engine.verifyDonor(orgActor('HOSP-A'), refs[0]);
    engine.verifyDonor(orgActor('HOSP-A'), refs[2]);
    engine.rejectVerification(
      orgActor('BLOODBANK-B'),
      refs[3],
      'Blood-group evidence could not be confirmed during review.'
    );

    engine.recordDonation(orgActor('HOSP-A'), refs[0], { eventRef: 'DON-5001', date: '2026-12-03' });
    engine.recordDonation(orgActor('BLOODBANK-B'), refs[2], { eventRef: 'DON-5002', date: '2026-12-05' });

    state.nextDonationNumber = 5003;
    return state;
  }

  /* ------------------------------------------------------------------ */
  /* Executable Phase 02 test plan (TC-01 … TC-12)                       */
  /* ------------------------------------------------------------------ */

  function validInput(overrides) {
    return Object.assign(
      {
        name: 'Test Donor',
        bloodGroup: 'A+',
        city: 'Lahore',
        area: 'Township',
        phone: '+92 300 5556677',
        email: 'test.donor@example.test',
        consent: true,
        discoverable: true
      },
      overrides || {}
    );
  }

  function freshEngine() {
    return createEngine(seedState());
  }

  var TEST_DEFS = [
    {
      id: 'TC-01',
      title: 'Valid registration accepted',
      scenario: 'Submit a registration form with all required fields.',
      expected: 'A donor reference is created and status is Pending.',
      run: function () {
        var e = freshEngine();
        var before = e.state.ledger.length;
        var r = e.registerDonor(validInput());
        var last = e.state.ledger[e.state.ledger.length - 1];
        var pass =
          r.ok &&
          r.donor.status === 'PENDING' &&
          e.state.ledger.length === before + 1 &&
          last.type === 'DONOR_REGISTERED';
        return {
          pass: pass,
          actual: r.ok
            ? r.donor.ref + ' created with status Pending; DONOR_REGISTERED event anchored.'
            : r.message
        };
      }
    },
    {
      id: 'TC-02',
      title: 'Missing required field rejected',
      scenario: 'Submit a form with the phone number missing.',
      expected: 'Validation message is displayed; incomplete request is not accepted.',
      run: function () {
        var e = freshEngine();
        var before = e.state.donors.length;
        var r = e.registerDonor(validInput({ phone: '' }));
        var pass = !r.ok && !!r.errors.phone && e.state.donors.length === before;
        return {
          pass: pass,
          actual: pass
            ? 'Rejected with a phone-field error; no donor record created.'
            : 'Unexpectedly accepted or missing the phone error.'
        };
      }
    },
    {
      id: 'TC-03',
      title: 'Invalid blood group rejected',
      scenario: 'Enter an unsupported blood-group value ("A++").',
      expected: 'System rejects the value and asks for a valid listed group.',
      run: function () {
        var e = freshEngine();
        var r = e.registerDonor(validInput({ bloodGroup: 'A++' }));
        var pass = !r.ok && !!r.errors.bloodGroup;
        return {
          pass: pass,
          actual: pass
            ? 'Rejected: "Select a valid blood group from the list."'
            : 'Invalid group was accepted.'
        };
      }
    },
    {
      id: 'TC-04',
      title: 'Authorized verification',
      scenario: 'Hospital A approves pending donor DNR-1002.',
      expected: 'Verification transaction accepted; status becomes Verified.',
      run: function () {
        var e = freshEngine();
        var r = e.verifyDonor(orgActor('HOSP-A'), 'DNR-1002');
        var donor = e.findDonor('DNR-1002');
        var last = e.state.ledger[e.state.ledger.length - 1];
        var pass =
          r.ok &&
          donor.status === 'VERIFIED' &&
          last.type === 'DONOR_VERIFIED' &&
          last.payload.organizationID === 'HOSP-A' &&
          last.payload.recordHash.length === 64;
        return {
          pass: pass,
          actual: pass
            ? 'DNR-1002 verified by HOSP-A; hash + timestamp committed in ' + last.txId + '.'
            : r.message
        };
      }
    },
    {
      id: 'TC-05',
      title: 'Donor cannot self-verify',
      scenario: 'A donor account attempts to approve its own profile.',
      expected: 'Access denied; no verification event committed.',
      run: function () {
        var e = freshEngine();
        var before = e.state.ledger.filter(function (x) { return x.type === 'DONOR_VERIFIED'; }).length;
        var r = e.verifyDonor(donorActor('DNR-1002'), 'DNR-1002');
        var after = e.state.ledger.filter(function (x) { return x.type === 'DONOR_VERIFIED'; }).length;
        var pass =
          !r.ok &&
          r.code === 'ACCESS_DENIED' &&
          e.findDonor('DNR-1002').status === 'PENDING' &&
          before === after;
        return {
          pass: pass,
          actual: pass
            ? 'Access denied by RBAC + contract rule; DNR-1002 remains Pending.'
            : 'Unauthorized verification was not blocked.'
        };
      }
    },
    {
      id: 'TC-06',
      title: 'Donation requires an authorized org',
      scenario: 'An ordinary donor account attempts to record a donation.',
      expected: 'Transaction rejected; no donation event added.',
      run: function () {
        var e = freshEngine();
        var before = e.state.ledger.filter(function (x) { return x.type === 'DONATION_RECORDED'; }).length;
        var r = e.recordDonation(donorActor('DNR-1001'), 'DNR-1001', { eventRef: 'DON-9001', date: '2026-12-06' });
        var after = e.state.ledger.filter(function (x) { return x.type === 'DONATION_RECORDED'; }).length;
        var pass = !r.ok && r.code === 'ACCESS_DENIED' && before === after;
        return {
          pass: pass,
          actual: pass
            ? 'Donation transaction rejected; donation count unchanged (' + after + ').'
            : 'Unauthorized donation attempt was not blocked.'
        };
      }
    },
    {
      id: 'TC-07',
      title: 'Verified search works',
      scenario: 'Search for A+ donors in Lahore.',
      expected: 'Only matching, verified, discoverable records are returned.',
      run: function () {
        var e = freshEngine();
        var results = e.searchDonors({ bloodGroup: 'A+', city: 'Lahore' });
        var pass =
          results.length > 0 &&
          results.every(function (d) {
            return d.status === 'VERIFIED' && d.discoverable && d.bloodGroup === 'A+';
          }) &&
          results.some(function (d) { return d.ref === 'DNR-1001'; });
        return {
          pass: pass,
          actual: pass
            ? results.length + ' matching donor(s): ' + results.map(function (d) { return d.ref; }).join(', ') + '.'
            : 'Search returned incorrect or empty results.'
        };
      }
    },
    {
      id: 'TC-08',
      title: 'No-match search shows empty state',
      scenario: 'Search for AB− donors in Lahore.',
      expected: 'System displays a no-results message.',
      run: function () {
        var e = freshEngine();
        var results = e.searchDonors({ bloodGroup: 'AB-', city: 'Lahore' });
        var pass = results.length === 0;
        return {
          pass: pass,
          actual: pass ? '0 matches — the interface shows a no-results state.' : 'Unexpected matches returned.'
        };
      }
    },
    {
      id: 'TC-09',
      title: 'Pending donor hidden from search',
      scenario: 'A newly registered A+ donor is searched before verification.',
      expected: 'Pending donor does not appear in verified search results.',
      run: function () {
        var e = freshEngine();
        var reg = e.registerDonor(validInput({ name: 'Pending Search Test', bloodGroup: 'A+', area: 'Johar Town' }));
        var results = e.searchDonors({ bloodGroup: 'A+', city: 'Lahore' });
        var found = results.some(function (d) { return d.ref === reg.donor.ref; });
        var pass = reg.ok && !found;
        return {
          pass: pass,
          actual: pass
            ? reg.donor.ref + ' is Pending and correctly excluded from search results.'
            : 'Pending donor leaked into verified search.'
        };
      }
    },
    {
      id: 'TC-10',
      title: 'Off-chain tampering detected',
      scenario: 'Change an off-chain record after its hash is stored.',
      expected: 'Recalculated hash differs; the integrity check flags a mismatch.',
      run: function () {
        var e = freshEngine();
        var clean = e.integrityCheck().every(function (row) { return row.ok; });
        var donor = e.findDonor('DNR-1001');
        donor.bloodGroup = donor.bloodGroup === 'A+' ? 'O-' : 'A+'; // direct DB edit, no event
        var row = e.integrityCheck().filter(function (x) { return x.ref === 'DNR-1001'; })[0];
        var chain = e.verifyChain();
        var pass = clean && row && !row.ok && chain.valid;
        return {
          pass: pass,
          actual: pass
            ? 'Mismatch flagged for DNR-1001 while the on-chain ledger still validates.'
            : 'Tampering was not detected correctly.'
        };
      }
    },
    {
      id: 'TC-11',
      title: 'Duplicate donation reference rejected',
      scenario: 'Submit the same donation event reference twice.',
      expected: 'Duplicate event is rejected or flagged.',
      run: function () {
        var e = freshEngine();
        var r = e.recordDonation(orgActor('HOSP-A'), 'DNR-1001', { eventRef: 'DON-5001', date: '2026-12-06' });
        var pass = !r.ok && r.code === 'DUPLICATE';
        return {
          pass: pass,
          actual: pass ? 'DON-5001 rejected as a duplicate reference.' : 'Duplicate reference was accepted.'
        };
      }
    },
    {
      id: 'TC-12',
      title: 'Contact update keeps history intact',
      scenario: 'A donor updates a permitted contact field.',
      expected: 'Off-chain record updated; blockchain verification history unchanged.',
      run: function () {
        var e = freshEngine();
        var beforeVerify = e.state.ledger.filter(function (x) { return x.type === 'DONOR_VERIFIED'; }).length;
        var r = e.updateDonorContact(donorActor('DNR-1001'), 'DNR-1001', {
          phone: '+92 311 9998887',
          email: 'ayesha.new@example.test'
        });
        var donor = e.findDonor('DNR-1001');
        var afterVerify = e.state.ledger.filter(function (x) { return x.type === 'DONOR_VERIFIED'; }).length;
        var row = e.integrityCheck().filter(function (x) { return x.ref === 'DNR-1001'; })[0];
        var pass =
          r.ok &&
          donor.phone === '+92 311 9998887' &&
          beforeVerify === afterVerify &&
          row &&
          row.ok;
        return {
          pass: pass,
          actual: pass
            ? 'Contact updated; DONOR_UPDATED appended; verification event count unchanged (' + afterVerify + ').'
            : r.message
        };
      }
    }
  ];

  function runTest(id) {
    var def = TEST_DEFS.filter(function (t) { return t.id === id; })[0];
    if (!def) return null;
    var started = performance.now();
    var result;
    try {
      result = def.run();
    } catch (err) {
      result = { pass: false, actual: 'Test crashed: ' + err.message };
    }
    return {
      id: def.id,
      title: def.title,
      scenario: def.scenario,
      expected: def.expected,
      pass: !!result.pass,
      actual: result.actual,
      ms: Math.max(1, Math.round(performance.now() - started))
    };
  }

  function runAllTests() {
    return TEST_DEFS.map(function (t) { return runTest(t.id); });
  }

  global.BloodChain = {
    BLOOD_GROUPS: BLOOD_GROUPS,
    CITIES: CITIES,
    STATUS: STATUS,
    ORGS: ORGS,
    NETWORK_NODES: NETWORK_NODES,
    createEngine: createEngine,
    seedState: seedState,
    donorActor: donorActor,
    orgActor: orgActor,
    validateRegistration: validateRegistration,
    donorRecordHash: donorRecordHash,
    TESTS: TEST_DEFS,
    runTest: runTest,
    runAllTests: runAllTests
  };
})(typeof window !== 'undefined' ? window : globalThis);
